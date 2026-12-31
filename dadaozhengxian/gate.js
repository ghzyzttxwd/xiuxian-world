/*
Copyright 2009 The Go Authors.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are
met:

   * Redistributions of source code must retain the above copyright
notice, this list of conditions and the following disclaimer.
   * Redistributions in binary form must reproduce the above
copyright notice, this list of conditions and the following disclaimer
in the documentation and/or other materials provided with the
distribution.
   * Neither the name of Google LLC nor the names of its
contributors may be used to endorse or promote products derived from
this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
*/
// Copyright 2018 The Go Authors. All rights reserved.
// Use of this source code is governed by a BSD-style
// license that can be found in the LICENSE file.

"use strict";

(() => {
	const enosys = () => {
		const err = new Error("not implemented");
		err.code = "ENOSYS";
		return err;
	};

	if (!globalThis.fs) {
		let outputBuf = "";
		globalThis.fs = {
			constants: { O_WRONLY: -1, O_RDWR: -1, O_CREAT: -1, O_TRUNC: -1, O_APPEND: -1, O_EXCL: -1, O_DIRECTORY: -1 }, // unused
			writeSync(fd, buf) {
				outputBuf += decoder.decode(buf);
				const nl = outputBuf.lastIndexOf("\n");
				if (nl != -1) {
					console.log(outputBuf.substring(0, nl));
					outputBuf = outputBuf.substring(nl + 1);
				}
				return buf.length;
			},
			write(fd, buf, offset, length, position, callback) {
				if (offset !== 0 || length !== buf.length || position !== null) {
					callback(enosys());
					return;
				}
				const n = this.writeSync(fd, buf);
				callback(null, n);
			},
			chmod(path, mode, callback) { callback(enosys()); },
			chown(path, uid, gid, callback) { callback(enosys()); },
			close(fd, callback) { callback(enosys()); },
			fchmod(fd, mode, callback) { callback(enosys()); },
			fchown(fd, uid, gid, callback) { callback(enosys()); },
			fstat(fd, callback) { callback(enosys()); },
			fsync(fd, callback) { callback(null); },
			ftruncate(fd, length, callback) { callback(enosys()); },
			lchown(path, uid, gid, callback) { callback(enosys()); },
			link(path, link, callback) { callback(enosys()); },
			lstat(path, callback) { callback(enosys()); },
			mkdir(path, perm, callback) { callback(enosys()); },
			open(path, flags, mode, callback) { callback(enosys()); },
			read(fd, buffer, offset, length, position, callback) { callback(enosys()); },
			readdir(path, callback) { callback(enosys()); },
			readlink(path, callback) { callback(enosys()); },
			rename(from, to, callback) { callback(enosys()); },
			rmdir(path, callback) { callback(enosys()); },
			stat(path, callback) { callback(enosys()); },
			symlink(path, link, callback) { callback(enosys()); },
			truncate(path, length, callback) { callback(enosys()); },
			unlink(path, callback) { callback(enosys()); },
			utimes(path, atime, mtime, callback) { callback(enosys()); },
		};
	}

	if (!globalThis.process) {
		globalThis.process = {
			getuid() { return -1; },
			getgid() { return -1; },
			geteuid() { return -1; },
			getegid() { return -1; },
			getgroups() { throw enosys(); },
			pid: -1,
			ppid: -1,
			umask() { throw enosys(); },
			cwd() { throw enosys(); },
			chdir() { throw enosys(); },
		}
	}

	if (!globalThis.path) {
		globalThis.path = {
			resolve(...pathSegments) {
				return pathSegments.join("/");
			}
		}
	}

	if (!globalThis.crypto) {
		throw new Error("globalThis.crypto is not available, polyfill required (crypto.getRandomValues only)");
	}

	if (!globalThis.performance) {
		throw new Error("globalThis.performance is not available, polyfill required (performance.now only)");
	}

	if (!globalThis.TextEncoder) {
		throw new Error("globalThis.TextEncoder is not available, polyfill required");
	}

	if (!globalThis.TextDecoder) {
		throw new Error("globalThis.TextDecoder is not available, polyfill required");
	}

	const encoder = new TextEncoder("utf-8");
	const decoder = new TextDecoder("utf-8");

	globalThis.Go = class {
		constructor() {
			this.argv = ["js"];
			this.env = {};
			this.exit = (code) => {
				if (code !== 0) {
					console.warn("exit code:", code);
				}
			};
			this._exitPromise = new Promise((resolve) => {
				this._resolveExitPromise = resolve;
			});
			this._pendingEvent = null;
			this._scheduledTimeouts = new Map();
			this._nextCallbackTimeoutID = 1;

			const setInt64 = (addr, v) => {
				this.mem.setUint32(addr + 0, v, true);
				this.mem.setUint32(addr + 4, Math.floor(v / 4294967296), true);
			}

			const setInt32 = (addr, v) => {
				this.mem.setUint32(addr + 0, v, true);
			}

			const getInt64 = (addr) => {
				const low = this.mem.getUint32(addr + 0, true);
				const high = this.mem.getInt32(addr + 4, true);
				return low + high * 4294967296;
			}

			const loadValue = (addr) => {
				const f = this.mem.getFloat64(addr, true);
				if (f === 0) {
					return undefined;
				}
				if (!isNaN(f)) {
					return f;
				}

				const id = this.mem.getUint32(addr, true);
				return this._values[id];
			}

			const storeValue = (addr, v) => {
				const nanHead = 0x7FF80000;

				if (typeof v === "number" && v !== 0) {
					if (isNaN(v)) {
						this.mem.setUint32(addr + 4, nanHead, true);
						this.mem.setUint32(addr, 0, true);
						return;
					}
					this.mem.setFloat64(addr, v, true);
					return;
				}

				if (v === undefined) {
					this.mem.setFloat64(addr, 0, true);
					return;
				}

				let id = this._ids.get(v);
				if (id === undefined) {
					id = this._idPool.pop();
					if (id === undefined) {
						id = this._values.length;
					}
					this._values[id] = v;
					this._goRefCounts[id] = 0;
					this._ids.set(v, id);
				}
				this._goRefCounts[id]++;
				let typeFlag = 0;
				switch (typeof v) {
					case "object":
						if (v !== null) {
							typeFlag = 1;
						}
						break;
					case "string":
						typeFlag = 2;
						break;
					case "symbol":
						typeFlag = 3;
						break;
					case "function":
						typeFlag = 4;
						break;
				}
				this.mem.setUint32(addr + 4, nanHead | typeFlag, true);
				this.mem.setUint32(addr, id, true);
			}

			const loadSlice = (addr) => {
				const array = getInt64(addr + 0);
				const len = getInt64(addr + 8);
				return new Uint8Array(this._inst.exports.mem.buffer, array, len);
			}

			const loadSliceOfValues = (addr) => {
				const array = getInt64(addr + 0);
				const len = getInt64(addr + 8);
				const a = new Array(len);
				for (let i = 0; i < len; i++) {
					a[i] = loadValue(array + i * 8);
				}
				return a;
			}

			const loadString = (addr) => {
				const saddr = getInt64(addr + 0);
				const len = getInt64(addr + 8);
				return decoder.decode(new DataView(this._inst.exports.mem.buffer, saddr, len));
			}

			const testCallExport = (a, b) => {
				this._inst.exports.testExport0();
				return this._inst.exports.testExport(a, b);
			}

			const timeOrigin = Date.now() - performance.now();
			this.importObject = {
				_gotest: {
					add: (a, b) => a + b,
					callExport: testCallExport,
				},
				gojs: {
					// Go's SP does not change as long as no Go code is running. Some operations (e.g. calls, getters and setters)
					// may synchronously trigger a Go event handler. This makes Go code get executed in the middle of the imported
					// function. A goroutine can switch to a new stack if the current stack is too small (see morestack function).
					// This changes the SP, thus we have to update the SP used by the imported function.

					// func wasmExit(code int32)
					"runtime.wasmExit": (sp) => {
						sp >>>= 0;
						const code = this.mem.getInt32(sp + 8, true);
						this.exited = true;
						delete this._inst;
						delete this._values;
						delete this._goRefCounts;
						delete this._ids;
						delete this._idPool;
						this.exit(code);
					},

					// func wasmWrite(fd uintptr, p unsafe.Pointer, n int32)
					"runtime.wasmWrite": (sp) => {
						sp >>>= 0;
						const fd = getInt64(sp + 8);
						const p = getInt64(sp + 16);
						const n = this.mem.getInt32(sp + 24, true);
						fs.writeSync(fd, new Uint8Array(this._inst.exports.mem.buffer, p, n));
					},

					// func resetMemoryDataView()
					"runtime.resetMemoryDataView": (sp) => {
						sp >>>= 0;
						this.mem = new DataView(this._inst.exports.mem.buffer);
					},

					// func nanotime1() int64
					"runtime.nanotime1": (sp) => {
						sp >>>= 0;
						setInt64(sp + 8, (timeOrigin + performance.now()) * 1000000);
					},

					// func walltime() (sec int64, nsec int32)
					"runtime.walltime": (sp) => {
						sp >>>= 0;
						const msec = (new Date).getTime();
						setInt64(sp + 8, msec / 1000);
						this.mem.setInt32(sp + 16, (msec % 1000) * 1000000, true);
					},

					// func scheduleTimeoutEvent(delay int64) int32
					"runtime.scheduleTimeoutEvent": (sp) => {
						sp >>>= 0;
						const id = this._nextCallbackTimeoutID;
						this._nextCallbackTimeoutID++;
						this._scheduledTimeouts.set(id, setTimeout(
							() => {
								this._resume();
								while (this._scheduledTimeouts.has(id)) {
									// for some reason Go failed to register the timeout event, log and try again
									// (temporary workaround for https://github.com/golang/go/issues/28975)
									console.warn("scheduleTimeoutEvent: missed timeout event");
									this._resume();
								}
							},
							getInt64(sp + 8),
						));
						this.mem.setInt32(sp + 16, id, true);
					},

					// func clearTimeoutEvent(id int32)
					"runtime.clearTimeoutEvent": (sp) => {
						sp >>>= 0;
						const id = this.mem.getInt32(sp + 8, true);
						clearTimeout(this._scheduledTimeouts.get(id));
						this._scheduledTimeouts.delete(id);
					},

					// func getRandomData(r []byte)
					"runtime.getRandomData": (sp) => {
						sp >>>= 0;
						crypto.getRandomValues(loadSlice(sp + 8));
					},

					// func finalizeRef(v ref)
					"syscall/js.finalizeRef": (sp) => {
						sp >>>= 0;
						const id = this.mem.getUint32(sp + 8, true);
						this._goRefCounts[id]--;
						if (this._goRefCounts[id] === 0) {
							const v = this._values[id];
							this._values[id] = null;
							this._ids.delete(v);
							this._idPool.push(id);
						}
					},

					// func stringVal(value string) ref
					"syscall/js.stringVal": (sp) => {
						sp >>>= 0;
						storeValue(sp + 24, loadString(sp + 8));
					},

					// func valueGet(v ref, p string) ref
					"syscall/js.valueGet": (sp) => {
						sp >>>= 0;
						const result = Reflect.get(loadValue(sp + 8), loadString(sp + 16));
						sp = this._inst.exports.getsp() >>> 0; // see comment above
						storeValue(sp + 32, result);
					},

					// func valueSet(v ref, p string, x ref)
					"syscall/js.valueSet": (sp) => {
						sp >>>= 0;
						Reflect.set(loadValue(sp + 8), loadString(sp + 16), loadValue(sp + 32));
					},

					// func valueDelete(v ref, p string)
					"syscall/js.valueDelete": (sp) => {
						sp >>>= 0;
						Reflect.deleteProperty(loadValue(sp + 8), loadString(sp + 16));
					},

					// func valueIndex(v ref, i int) ref
					"syscall/js.valueIndex": (sp) => {
						sp >>>= 0;
						storeValue(sp + 24, Reflect.get(loadValue(sp + 8), getInt64(sp + 16)));
					},

					// valueSetIndex(v ref, i int, x ref)
					"syscall/js.valueSetIndex": (sp) => {
						sp >>>= 0;
						Reflect.set(loadValue(sp + 8), getInt64(sp + 16), loadValue(sp + 24));
					},

					// func valueCall(v ref, m string, args []ref) (ref, bool)
					"syscall/js.valueCall": (sp) => {
						sp >>>= 0;
						try {
							const v = loadValue(sp + 8);
							const m = Reflect.get(v, loadString(sp + 16));
							const args = loadSliceOfValues(sp + 32);
							const result = Reflect.apply(m, v, args);
							sp = this._inst.exports.getsp() >>> 0; // see comment above
							storeValue(sp + 56, result);
							this.mem.setUint8(sp + 64, 1);
						} catch (err) {
							sp = this._inst.exports.getsp() >>> 0; // see comment above
							storeValue(sp + 56, err);
							this.mem.setUint8(sp + 64, 0);
						}
					},

					// func valueInvoke(v ref, args []ref) (ref, bool)
					"syscall/js.valueInvoke": (sp) => {
						sp >>>= 0;
						try {
							const v = loadValue(sp + 8);
							const args = loadSliceOfValues(sp + 16);
							const result = Reflect.apply(v, undefined, args);
							sp = this._inst.exports.getsp() >>> 0; // see comment above
							storeValue(sp + 40, result);
							this.mem.setUint8(sp + 48, 1);
						} catch (err) {
							sp = this._inst.exports.getsp() >>> 0; // see comment above
							storeValue(sp + 40, err);
							this.mem.setUint8(sp + 48, 0);
						}
					},

					// func valueNew(v ref, args []ref) (ref, bool)
					"syscall/js.valueNew": (sp) => {
						sp >>>= 0;
						try {
							const v = loadValue(sp + 8);
							const args = loadSliceOfValues(sp + 16);
							const result = Reflect.construct(v, args);
							sp = this._inst.exports.getsp() >>> 0; // see comment above
							storeValue(sp + 40, result);
							this.mem.setUint8(sp + 48, 1);
						} catch (err) {
							sp = this._inst.exports.getsp() >>> 0; // see comment above
							storeValue(sp + 40, err);
							this.mem.setUint8(sp + 48, 0);
						}
					},

					// func valueLength(v ref) int
					"syscall/js.valueLength": (sp) => {
						sp >>>= 0;
						setInt64(sp + 16, parseInt(loadValue(sp + 8).length));
					},

					// valuePrepareString(v ref) (ref, int)
					"syscall/js.valuePrepareString": (sp) => {
						sp >>>= 0;
						const str = encoder.encode(String(loadValue(sp + 8)));
						storeValue(sp + 16, str);
						setInt64(sp + 24, str.length);
					},

					// valueLoadString(v ref, b []byte)
					"syscall/js.valueLoadString": (sp) => {
						sp >>>= 0;
						const str = loadValue(sp + 8);
						loadSlice(sp + 16).set(str);
					},

					// func valueInstanceOf(v ref, t ref) bool
					"syscall/js.valueInstanceOf": (sp) => {
						sp >>>= 0;
						this.mem.setUint8(sp + 24, (loadValue(sp + 8) instanceof loadValue(sp + 16)) ? 1 : 0);
					},

					// func copyBytesToGo(dst []byte, src ref) (int, bool)
					"syscall/js.copyBytesToGo": (sp) => {
						sp >>>= 0;
						const dst = loadSlice(sp + 8);
						const src = loadValue(sp + 32);
						if (!(src instanceof Uint8Array || src instanceof Uint8ClampedArray)) {
							this.mem.setUint8(sp + 48, 0);
							return;
						}
						const toCopy = src.subarray(0, dst.length);
						dst.set(toCopy);
						setInt64(sp + 40, toCopy.length);
						this.mem.setUint8(sp + 48, 1);
					},

					// func copyBytesToJS(dst ref, src []byte) (int, bool)
					"syscall/js.copyBytesToJS": (sp) => {
						sp >>>= 0;
						const dst = loadValue(sp + 8);
						const src = loadSlice(sp + 16);
						if (!(dst instanceof Uint8Array || dst instanceof Uint8ClampedArray)) {
							this.mem.setUint8(sp + 48, 0);
							return;
						}
						const toCopy = src.subarray(0, dst.length);
						dst.set(toCopy);
						setInt64(sp + 40, toCopy.length);
						this.mem.setUint8(sp + 48, 1);
					},

					"debug": (value) => {
						console.log(value);
					},
				}
			};
		}

		async run(instance) {
			if (!(instance instanceof WebAssembly.Instance)) {
				throw new Error("Go.run: WebAssembly.Instance expected");
			}
			this._inst = instance;
			this.mem = new DataView(this._inst.exports.mem.buffer);
			this._values = [ // JS values that Go currently has references to, indexed by reference id
				NaN,
				0,
				null,
				true,
				false,
				globalThis,
				this,
			];
			this._goRefCounts = new Array(this._values.length).fill(Infinity); // number of references that Go has to a JS value, indexed by reference id
			this._ids = new Map([ // mapping from JS values to reference ids
				[0, 1],
				[null, 2],
				[true, 3],
				[false, 4],
				[globalThis, 5],
				[this, 6],
			]);
			this._idPool = [];   // unused ids that have been garbage collected
			this.exited = false; // whether the Go program has exited

			// Pass command line arguments and environment variables to WebAssembly by writing them to the linear memory.
			let offset = 4096;

			const strPtr = (str) => {
				const ptr = offset;
				const bytes = encoder.encode(str + "\0");
				new Uint8Array(this.mem.buffer, offset, bytes.length).set(bytes);
				offset += bytes.length;
				if (offset % 8 !== 0) {
					offset += 8 - (offset % 8);
				}
				return ptr;
			};

			const argc = this.argv.length;

			const argvPtrs = [];
			this.argv.forEach((arg) => {
				argvPtrs.push(strPtr(arg));
			});
			argvPtrs.push(0);

			const keys = Object.keys(this.env).sort();
			keys.forEach((key) => {
				argvPtrs.push(strPtr(`${key}=${this.env[key]}`));
			});
			argvPtrs.push(0);

			const argv = offset;
			argvPtrs.forEach((ptr) => {
				this.mem.setUint32(offset, ptr, true);
				this.mem.setUint32(offset + 4, 0, true);
				offset += 8;
			});

			// The linker guarantees global data starts from at least wasmMinDataAddr.
			// Keep in sync with cmd/link/internal/ld/data.go:wasmMinDataAddr.
			const wasmMinDataAddr = 4096 + 8192;
			if (offset >= wasmMinDataAddr) {
				throw new Error("total length of command line and environment variables exceeds limit");
			}

			this._inst.exports.run(argc, argv);
			if (this.exited) {
				this._resolveExitPromise();
			}
			await this._exitPromise;
		}

		_resume() {
			if (this.exited) {
				throw new Error("Go program has already exited");
			}
			this._inst.exports.resume();
			if (this.exited) {
				this._resolveExitPromise();
			}
		}

		_makeFuncWrapper(id) {
			const go = this;
			return function () {
				const event = { id: id, this: this, args: arguments };
				go._pendingEvent = event;
				go._resume();
				return event.result;
			};
		}
	}
})();

const opening={"panels": [[1750, 1400, 500, 1000, 1000], [1855, 1484, 530, 1040, 1020]], "startPower": 1042, "bossPower": 1543, "powers": [1085, 1111, 1135], "nextPower": 1193, "rules": "V2.00/effects-37", "Route": {"Stages": [{"Key": "1-4", "Name": "杜小满", "Deck": "145302", "Advice": "她先用落雷术试探。把破甲放在高伤招式前。", "Layer": 2, "Gear": 0, "Reward": 45}, {"Key": "1-5", "Name": "韩济", "Deck": "532104", "Advice": "他穿流云法衣。先破甲，再引雷、化虹。", "Layer": 2, "Gear": 2, "Reward": 45}, {"Key": "1-6", "Name": "宋砚", "Deck": "703514", "Advice": "第一式就是青霄引雷诀。把强招排进前三格，抢在第二轮前压低血线。", "Layer": 2, "Gear": 2, "Reward": 60}, {"Key": "1-7", "Name": "何双燕", "Deck": "381524", "Advice": "第二式剑气化虹很重。先用道身里攒的灵气突破。", "Layer": 3, "Gear": 2, "Reward": 120}, {"Key": "1-8", "Name": "铁师兄", "Deck": "671345", "Advice": "破甲后会接雷法。别把自己的强招留到最后。", "Layer": 3, "Gear": 2, "Reward": 120}, {"Key": "1-9", "Name": "封门铜偶", "Deck": "687543", "Advice": "铜偶四件法器齐备。穿齐法器，用踏风履争先手，再破甲。", "Layer": 3, "Gear": 15, "Reward": 160}, {"Key": "1-10", "Name": "陆承规", "Deck": "936785", "Advice": "陆承规先用凝气盾，随后破甲反攻。穿齐四件法器，先破甲，再引雷、化虹。", "Layer": 4, "Gear": 15, "Reward": 180}, {"Key": "2-1", "Name": "柳青萝", "Deck": "904321", "Advice": "她以凝气盾起手。穿齐法器，先破甲再引雷。", "Layer": 4, "Gear": 15, "Reward": 180}, {"Key": "2-2", "Name": "逐火狐", "Deck": "452713", "Advice": "逐火狐第四式引雷。先用强招压低它的气血。", "Layer": 4, "Gear": 15, "Reward": 240}, {"Key": "2-3", "Name": "杜小满", "Deck": "976305", "Advice": "她这次带了法器和引雷诀。用前两战的灵气突破到五层。", "Layer": 5, "Gear": 15, "Reward": 80}, {"Key": "2-4", "Name": "守林客", "Deck": "013675", "Advice": "第四式破甲接雷法，别把强招留在后半轮。", "Layer": 5, "Gear": 15, "Reward": 80}, {"Key": "2-5", "Name": "听泉鹤", "Deck": "928734", "Advice": "第三式化虹接引雷。试着把自己的两门强招提前。", "Layer": 5, "Gear": 15, "Reward": 80}, {"Key": "2-6", "Name": "山魈", "Deck": "541760", "Advice": "先回道身突破六层，再用庚金破甲诀起手。", "Layer": 6, "Gear": 15, "Reward": 130}, {"Key": "2-7", "Name": "巡山弟子", "Deck": "386107", "Advice": "第二式化虹，第三式破甲。用引雷和化虹抢攻。", "Layer": 6, "Gear": 15, "Reward": 130}, {"Key": "2-8", "Name": "潭中影", "Deck": "678345", "Advice": "影子也学会了你的前三式。先用破甲，紧接引雷和化虹。", "Layer": 6, "Gear": 15, "Reward": 130}, {"Key": "2-9", "Name": "石祠卫", "Deck": "902678", "Advice": "先突破到七层。石祠卫第四式破甲，再接两门强招。", "Layer": 7, "Gear": 15, "Reward": 680}, {"Key": "2-10", "Name": "衔灯鹿", "Deck": "093678", "Advice": "衔灯鹿的聚气更快。穿上踏风履，把引雷、化虹移到破甲后面。", "Layer": 7, "Gear": 15, "Reward": 680}, {"Key": "3-1", "Name": "邓开", "Deck": "947581", "Advice": "凝气盾挡不住接连强攻。先破甲，再接引雷和化虹。", "Layer": 7, "Gear": 15, "Reward": 680}, {"Key": "3-2", "Name": "周砚秋", "Deck": "380671", "Advice": "第二式剑气化虹。先用鸣锣坪攒够的灵气突破八层。", "Layer": 8, "Gear": 15, "Reward": 1340}, {"Key": "3-3", "Name": "何双燕", "Deck": "936785", "Advice": "对手第三式破甲。把两门强招放在她出剑前。", "Layer": 8, "Gear": 15, "Reward": 1340}, {"Key": "3-4", "Name": "祝青枫", "Deck": "518670", "Advice": "第三式起连出重招。把自己的强招调到前三格。", "Layer": 8, "Gear": 15, "Reward": 1340}, {"Key": "3-5", "Name": "温行之", "Deck": "076381", "Advice": "他第二式就用引雷诀。先突破至九层，穿齐四件法器。", "Layer": 9, "Gear": 15, "Reward": 2090}, {"Key": "3-6", "Name": "白玉傀", "Deck": "9A7458", "Advice": "百川归海为下一招蓄势。别等它接上引雷诀才出重招。", "Layer": 9, "Gear": 15, "Reward": 2090}, {"Key": "3-7", "Name": "柳青萝", "Deck": "967853", "Advice": "凝气盾后紧跟破甲、引雷、化虹。试着比她早一手。", "Layer": 9, "Gear": 15, "Reward": 2090}, {"Key": "3-8", "Name": "秦烈", "Deck": "476813", "Advice": "他第二式起连攻。先到道身突破至炼气大圆满。", "Layer": 10, "Gear": 15, "Reward": 2500}, {"Key": "3-9", "Name": "大师兄顾远", "Deck": "6A8359", "Advice": "破甲、蓄势后第三式出剑。提前打出引雷和化虹。", "Layer": 10, "Gear": 15, "Reward": 2500}, {"Key": "3-10", "Name": "谢照雪", "Deck": "6A8739", "Advice": "破甲后蓄势，第三式剑气化虹。穿齐法器，破甲起手，紧接引雷、化虹。", "Layer": 10, "Gear": 15, "Reward": 2500}, {"Key": "4-1", "Name": "黄巾哨", "Deck": "954216", "Advice": "他先立凝气盾。用庚金破甲诀起手，紧接引雷和化虹。", "Layer": 11, "Gear": 6, "Reward": 1470}, {"Key": "4-2", "Name": "崖眼金雕", "Deck": "578361", "Advice": "第二式引雷，第三式化虹。穿上踏风履，赶在它之前出手。", "Layer": 11, "Gear": 7, "Reward": 1470}, {"Key": "4-3", "Name": "探风郎", "Deck": "6A7358", "Advice": "他先破甲、再蓄势，第三式引雷。把引雷和化虹都移到前三格。", "Layer": 11, "Gear": 15, "Reward": 1470}, {"Key": "4-4", "Name": "黑风力士", "Deck": "9687A5", "Advice": "他先护身再破甲。抢在第三式化虹前破甲接引雷。", "Layer": 11, "Gear": 15, "Reward": 1470}, {"Key": "4-5", "Name": "黑鬃狼", "Deck": "587643", "Advice": "第二式化虹，第三式引雷。升至筑基二层，穿好鞋履抢先手。", "Layer": 12, "Gear": 15, "Reward": 2086}, {"Key": "4-6", "Name": "霍六娘", "Deck": "6A8759", "Advice": "她先破甲蓄势，再连出化虹、引雷。把两门强招排在破甲之后，别等她出剑。", "Layer": 12, "Gear": 15, "Reward": 2086}, {"Key": "4-7", "Name": "驿丞的影子", "Deck": "9A8635", "Advice": "他起手护身蓄势，第三式化虹。把破甲与引雷放在前两格。", "Layer": 12, "Gear": 15, "Reward": 2088}, {"Key": "4-8", "Name": "守隘客", "Deck": "6749A8", "Advice": "他先破甲再引雷，后段有盾。穿上鞋履，在第四式前打出强招。", "Layer": 13, "Gear": 15, "Reward": 2133}, {"Key": "4-9", "Name": "护寨山猫", "Deck": "856A73", "Advice": "它起手就是化虹。以踏风履抢先，破甲后紧接引雷。", "Layer": 13, "Gear": 15, "Reward": 2133}, {"Key": "4-10", "Name": "骆九岭", "Deck": "6879A5", "Advice": "他先破甲，紧接化虹和引雷。穿好法衣，让强招赶在第四式护盾之前。", "Layer": 13, "Gear": 15, "Reward": 2134}, {"Key": "5-1", "Name": "阿芷", "Deck": "941A76", "Advice": "她以凝气盾护身，第四式才蓄势。用庚金破甲诀起手，抢在她引雷前出剑。", "Layer": 14, "Gear": 14, "Reward": 1625}, {"Key": "5-2", "Name": "赤尾灵狐", "Deck": "458673", "Advice": "它连发火弹、赤焰后转剑气化虹。用踏风履抢先，把强招放到前面。", "Layer": 14, "Gear": 15, "Reward": 1625}, {"Key": "5-3", "Name": "纪百草", "Deck": "9C6578", "Advice": "他先凝盾，第二式赤潮回元诀会疗伤。先破甲，接引雷、化虹。", "Layer": 14, "Gear": 15, "Reward": 1625}, {"Key": "5-4", "Name": "守井青虺", "Deck": "B96A78", "Advice": "青虺起手施毒，接着凝盾。让引雷紧跟破甲，别让它撑到第二轮施毒。", "Layer": 14, "Gear": 15, "Reward": 1625}, {"Key": "5-5", "Name": "挑药客", "Deck": "6318A7", "Advice": "第一式破甲，第五式才蓄势。穿齐法器，在他最后引雷前抢攻。", "Layer": 15, "Gear": 15, "Reward": 2200}, {"Key": "5-6", "Name": "花间魅", "Deck": "9BD547", "Advice": "她先凝盾，再施毒、续毒。穿上踏风履，争取在减速前打出前三式。", "Layer": 15, "Gear": 15, "Reward": 2200}, {"Key": "5-7", "Name": "红衣药使", "Deck": "56CA87", "Advice": "她第三式疗伤，蓄势后再出剑。先破甲，赶在她蓄势前引雷、化虹。", "Layer": 15, "Gear": 15, "Reward": 2200}, {"Key": "5-8", "Name": "验方人", "Deck": "17A869", "Advice": "他连放两式雷法，第四式化虹。穿好法衣，把破甲放在引雷前。", "Layer": 16, "Gear": 15, "Reward": 2216}, {"Key": "5-9", "Name": "乔小霞", "Deck": "698A75", "Advice": "她先破甲，随后护身出剑。穿上踏风履，把引雷移到第二格。", "Layer": 16, "Gear": 15, "Reward": 2216}, {"Key": "5-10", "Name": "乔丹霞", "Deck": "BCDA71", "Advice": "她先施毒，第二式疗伤，第三式续毒并减速。穿好鞋履，以破甲、引雷、化虹抢攻，不必等净化。", "Layer": 16, "Gear": 15, "Reward": 2218}], "Items": ["青锋佩", "流云法衣", "踏风履", "镇山坠"], "Panels": [[{"Stats": [1855, 1484, 530, 1040, 1020], "Power": 1193, "CritDamage": 15000, "CombatHP": 1855, "CombatAttack": 530}, {"Stats": [1855, 1484, 1566, 1040, 1020], "Power": 2307, "CritDamage": 15000, "CombatHP": 1855, "CombatAttack": 1566}, {"Stats": [1855, 1484, 530, 2535, 1020], "Power": 1641, "CritDamage": 15000, "CombatHP": 1855, "CombatAttack": 530}, {"Stats": [1855, 1484, 1566, 2535, 1020], "Power": 2755, "CritDamage": 15000, "CombatHP": 1855, "CombatAttack": 1566}, {"Stats": [1855, 1484, 530, 1040, 1617], "Power": 1253, "CritDamage": 15000, "CombatHP": 1855, "CombatAttack": 530}, {"Stats": [1855, 1484, 1566, 1040, 1617], "Power": 2366, "CritDamage": 15000, "CombatHP": 1855, "CombatAttack": 1566}, {"Stats": [1855, 1484, 530, 2535, 1617], "Power": 1701, "CritDamage": 15000, "CombatHP": 1855, "CombatAttack": 530}, {"Stats": [1855, 1484, 1566, 2535, 1617], "Power": 2815, "CritDamage": 15000, "CombatHP": 1855, "CombatAttack": 1566}, {"Stats": [5479, 1484, 530, 1040, 1020], "Power": 1573, "CritDamage": 15000, "CombatHP": 5479, "CombatAttack": 530}, {"Stats": [5479, 1484, 1566, 1040, 1020], "Power": 2687, "CritDamage": 15000, "CombatHP": 5479, "CombatAttack": 1566}, {"Stats": [5479, 1484, 530, 2535, 1020], "Power": 2022, "CritDamage": 15000, "CombatHP": 5479, "CombatAttack": 530}, {"Stats": [5479, 1484, 1566, 2535, 1020], "Power": 3136, "CritDamage": 15000, "CombatHP": 5479, "CombatAttack": 1566}, {"Stats": [5479, 1484, 530, 1040, 1617], "Power": 1633, "CritDamage": 15000, "CombatHP": 5479, "CombatAttack": 530}, {"Stats": [5479, 1484, 1566, 1040, 1617], "Power": 2747, "CritDamage": 15000, "CombatHP": 5479, "CombatAttack": 1566}, {"Stats": [5479, 1484, 530, 2535, 1617], "Power": 2082, "CritDamage": 15000, "CombatHP": 5479, "CombatAttack": 530}, {"Stats": [5479, 1484, 1566, 2535, 1617], "Power": 3195, "CritDamage": 15000, "CombatHP": 5479, "CombatAttack": 1566}], [{"Stats": [2245, 1573, 642, 1206, 1040], "Power": 1407, "CritDamage": 15000, "CombatHP": 2245, "CombatAttack": 642}, {"Stats": [2245, 1573, 1678, 1206, 1040], "Power": 2521, "CritDamage": 15000, "CombatHP": 2245, "CombatAttack": 1678}, {"Stats": [2245, 1573, 642, 2701, 1040], "Power": 1855, "CritDamage": 15000, "CombatHP": 2245, "CombatAttack": 642}, {"Stats": [2245, 1573, 1678, 2701, 1040], "Power": 2969, "CritDamage": 15000, "CombatHP": 2245, "CombatAttack": 1678}, {"Stats": [2245, 1573, 642, 1206, 1637], "Power": 1467, "CritDamage": 15000, "CombatHP": 2245, "CombatAttack": 642}, {"Stats": [2245, 1573, 1678, 1206, 1637], "Power": 2580, "CritDamage": 15000, "CombatHP": 2245, "CombatAttack": 1678}, {"Stats": [2245, 1573, 642, 2701, 1637], "Power": 1915, "CritDamage": 15000, "CombatHP": 2245, "CombatAttack": 642}, {"Stats": [2245, 1573, 1678, 2701, 1637], "Power": 3029, "CritDamage": 15000, "CombatHP": 2245, "CombatAttack": 1678}, {"Stats": [5869, 1573, 642, 1206, 1040], "Power": 1787, "CritDamage": 15000, "CombatHP": 5869, "CombatAttack": 642}, {"Stats": [5869, 1573, 1678, 1206, 1040], "Power": 2901, "CritDamage": 15000, "CombatHP": 5869, "CombatAttack": 1678}, {"Stats": [5869, 1573, 642, 2701, 1040], "Power": 2236, "CritDamage": 15000, "CombatHP": 5869, "CombatAttack": 642}, {"Stats": [5869, 1573, 1678, 2701, 1040], "Power": 3350, "CritDamage": 15000, "CombatHP": 5869, "CombatAttack": 1678}, {"Stats": [5869, 1573, 642, 1206, 1637], "Power": 1847, "CritDamage": 15000, "CombatHP": 5869, "CombatAttack": 642}, {"Stats": [5869, 1573, 1678, 1206, 1637], "Power": 2961, "CritDamage": 15000, "CombatHP": 5869, "CombatAttack": 1678}, {"Stats": [5869, 1573, 642, 2701, 1637], "Power": 2296, "CritDamage": 15000, "CombatHP": 5869, "CombatAttack": 642}, {"Stats": [5869, 1573, 1678, 2701, 1637], "Power": 3409, "CritDamage": 15000, "CombatHP": 5869, "CombatAttack": 1678}], [{"Stats": [3030, 1762, 866, 1520, 1082], "Power": 1830, "CritDamage": 15000, "CombatHP": 3030, "CombatAttack": 866}, {"Stats": [3030, 1762, 1902, 1520, 1082], "Power": 2944, "CritDamage": 15000, "CombatHP": 3030, "CombatAttack": 1902}, {"Stats": [3030, 1762, 866, 3015, 1082], "Power": 2279, "CritDamage": 15000, "CombatHP": 3030, "CombatAttack": 866}, {"Stats": [3030, 1762, 1902, 3015, 1082], "Power": 3393, "CritDamage": 15000, "CombatHP": 3030, "CombatAttack": 1902}, {"Stats": [3030, 1762, 866, 1520, 1679], "Power": 1890, "CritDamage": 15000, "CombatHP": 3030, "CombatAttack": 866}, {"Stats": [3030, 1762, 1902, 1520, 1679], "Power": 3004, "CritDamage": 15000, "CombatHP": 3030, "CombatAttack": 1902}, {"Stats": [3030, 1762, 866, 3015, 1679], "Power": 2339, "CritDamage": 15000, "CombatHP": 3030, "CombatAttack": 866}, {"Stats": [3030, 1762, 1902, 3015, 1679], "Power": 3452, "CritDamage": 15000, "CombatHP": 3030, "CombatAttack": 1902}, {"Stats": [6654, 1762, 866, 1520, 1082], "Power": 2211, "CritDamage": 15000, "CombatHP": 6654, "CombatAttack": 866}, {"Stats": [6654, 1762, 1902, 1520, 1082], "Power": 3325, "CritDamage": 15000, "CombatHP": 6654, "CombatAttack": 1902}, {"Stats": [6654, 1762, 866, 3015, 1082], "Power": 2659, "CritDamage": 15000, "CombatHP": 6654, "CombatAttack": 866}, {"Stats": [6654, 1762, 1902, 3015, 1082], "Power": 3773, "CritDamage": 15000, "CombatHP": 6654, "CombatAttack": 1902}, {"Stats": [6654, 1762, 866, 1520, 1679], "Power": 2271, "CritDamage": 15000, "CombatHP": 6654, "CombatAttack": 866}, {"Stats": [6654, 1762, 1902, 1520, 1679], "Power": 3384, "CritDamage": 15000, "CombatHP": 6654, "CombatAttack": 1902}, {"Stats": [6654, 1762, 866, 3015, 1679], "Power": 2719, "CritDamage": 15000, "CombatHP": 6654, "CombatAttack": 866}, {"Stats": [6654, 1762, 1902, 3015, 1679], "Power": 3833, "CritDamage": 15000, "CombatHP": 6654, "CombatAttack": 1902}], [{"Stats": [3666, 1868, 1048, 1763, 1104], "Power": 2169, "CritDamage": 15000, "CombatHP": 3666, "CombatAttack": 1048}, {"Stats": [3666, 1868, 2084, 1763, 1104], "Power": 3283, "CritDamage": 15000, "CombatHP": 3666, "CombatAttack": 2084}, {"Stats": [3666, 1868, 1048, 3258, 1104], "Power": 2618, "CritDamage": 15000, "CombatHP": 3666, "CombatAttack": 1048}, {"Stats": [3666, 1868, 2084, 3258, 1104], "Power": 3731, "CritDamage": 15000, "CombatHP": 3666, "CombatAttack": 2084}, {"Stats": [3666, 1868, 1048, 1763, 1701], "Power": 2229, "CritDamage": 15000, "CombatHP": 3666, "CombatAttack": 1048}, {"Stats": [3666, 1868, 2084, 1763, 1701], "Power": 3342, "CritDamage": 15000, "CombatHP": 3666, "CombatAttack": 2084}, {"Stats": [3666, 1868, 1048, 3258, 1701], "Power": 2677, "CritDamage": 15000, "CombatHP": 3666, "CombatAttack": 1048}, {"Stats": [3666, 1868, 2084, 3258, 1701], "Power": 3791, "CritDamage": 15000, "CombatHP": 3666, "CombatAttack": 2084}, {"Stats": [7290, 1868, 1048, 1763, 1104], "Power": 2550, "CritDamage": 15000, "CombatHP": 7290, "CombatAttack": 1048}, {"Stats": [7290, 1868, 2084, 1763, 1104], "Power": 3663, "CritDamage": 15000, "CombatHP": 7290, "CombatAttack": 2084}, {"Stats": [7290, 1868, 1048, 3258, 1104], "Power": 2998, "CritDamage": 15000, "CombatHP": 7290, "CombatAttack": 1048}, {"Stats": [7290, 1868, 2084, 3258, 1104], "Power": 4112, "CritDamage": 15000, "CombatHP": 7290, "CombatAttack": 2084}, {"Stats": [7290, 1868, 1048, 1763, 1701], "Power": 2609, "CritDamage": 15000, "CombatHP": 7290, "CombatAttack": 1048}, {"Stats": [7290, 1868, 2084, 1763, 1701], "Power": 3723, "CritDamage": 15000, "CombatHP": 7290, "CombatAttack": 2084}, {"Stats": [7290, 1868, 1048, 3258, 1701], "Power": 3058, "CritDamage": 15000, "CombatHP": 7290, "CombatAttack": 1048}, {"Stats": [7290, 1868, 2084, 3258, 1701], "Power": 4171, "CritDamage": 15000, "CombatHP": 7290, "CombatAttack": 2084}], [{"Stats": [4436, 1980, 1268, 2045, 1126], "Power": 2574, "CritDamage": 15000, "CombatHP": 4436, "CombatAttack": 1268}, {"Stats": [4436, 1980, 2304, 2045, 1126], "Power": 3688, "CritDamage": 15000, "CombatHP": 4436, "CombatAttack": 2304}, {"Stats": [4436, 1980, 1268, 3540, 1126], "Power": 3023, "CritDamage": 15000, "CombatHP": 4436, "CombatAttack": 1268}, {"Stats": [4436, 1980, 2304, 3540, 1126], "Power": 4136, "CritDamage": 15000, "CombatHP": 4436, "CombatAttack": 2304}, {"Stats": [4436, 1980, 1268, 2045, 1723], "Power": 2634, "CritDamage": 15000, "CombatHP": 4436, "CombatAttack": 1268}, {"Stats": [4436, 1980, 2304, 2045, 1723], "Power": 3748, "CritDamage": 15000, "CombatHP": 4436, "CombatAttack": 2304}, {"Stats": [4436, 1980, 1268, 3540, 1723], "Power": 3082, "CritDamage": 15000, "CombatHP": 4436, "CombatAttack": 1268}, {"Stats": [4436, 1980, 2304, 3540, 1723], "Power": 4196, "CritDamage": 15000, "CombatHP": 4436, "CombatAttack": 2304}, {"Stats": [8060, 1980, 1268, 2045, 1126], "Power": 2955, "CritDamage": 15000, "CombatHP": 8060, "CombatAttack": 1268}, {"Stats": [8060, 1980, 2304, 2045, 1126], "Power": 4069, "CritDamage": 15000, "CombatHP": 8060, "CombatAttack": 2304}, {"Stats": [8060, 1980, 1268, 3540, 1126], "Power": 3403, "CritDamage": 15000, "CombatHP": 8060, "CombatAttack": 1268}, {"Stats": [8060, 1980, 2304, 3540, 1126], "Power": 4517, "CritDamage": 15000, "CombatHP": 8060, "CombatAttack": 2304}, {"Stats": [8060, 1980, 1268, 2045, 1723], "Power": 3015, "CritDamage": 15000, "CombatHP": 8060, "CombatAttack": 1268}, {"Stats": [8060, 1980, 2304, 2045, 1723], "Power": 4128, "CritDamage": 15000, "CombatHP": 8060, "CombatAttack": 2304}, {"Stats": [8060, 1980, 1268, 3540, 1723], "Power": 3463, "CritDamage": 15000, "CombatHP": 8060, "CombatAttack": 1268}, {"Stats": [8060, 1980, 2304, 3540, 1723], "Power": 4577, "CritDamage": 15000, "CombatHP": 8060, "CombatAttack": 2304}], [{"Stats": [5989, 2217, 1711, 2577, 1171], "Power": 3380, "CritDamage": 15000, "CombatHP": 5989, "CombatAttack": 1711}, {"Stats": [5989, 2217, 2747, 2577, 1171], "Power": 4494, "CritDamage": 15000, "CombatHP": 5989, "CombatAttack": 2747}, {"Stats": [5989, 2217, 1711, 4072, 1171], "Power": 3829, "CritDamage": 15000, "CombatHP": 5989, "CombatAttack": 1711}, {"Stats": [5989, 2217, 2747, 4072, 1171], "Power": 4942, "CritDamage": 15000, "CombatHP": 5989, "CombatAttack": 2747}, {"Stats": [5989, 2217, 1711, 2577, 1768], "Power": 3440, "CritDamage": 15000, "CombatHP": 5989, "CombatAttack": 1711}, {"Stats": [5989, 2217, 2747, 2577, 1768], "Power": 4553, "CritDamage": 15000, "CombatHP": 5989, "CombatAttack": 2747}, {"Stats": [5989, 2217, 1711, 4072, 1768], "Power": 3888, "CritDamage": 15000, "CombatHP": 5989, "CombatAttack": 1711}, {"Stats": [5989, 2217, 2747, 4072, 1768], "Power": 5002, "CritDamage": 15000, "CombatHP": 5989, "CombatAttack": 2747}, {"Stats": [9613, 2217, 1711, 2577, 1171], "Power": 3761, "CritDamage": 15000, "CombatHP": 9613, "CombatAttack": 1711}, {"Stats": [9613, 2217, 2747, 2577, 1171], "Power": 4874, "CritDamage": 15000, "CombatHP": 9613, "CombatAttack": 2747}, {"Stats": [9613, 2217, 1711, 4072, 1171], "Power": 4209, "CritDamage": 15000, "CombatHP": 9613, "CombatAttack": 1711}, {"Stats": [9613, 2217, 2747, 4072, 1171], "Power": 5323, "CritDamage": 15000, "CombatHP": 9613, "CombatAttack": 2747}, {"Stats": [9613, 2217, 1711, 2577, 1768], "Power": 3820, "CritDamage": 15000, "CombatHP": 9613, "CombatAttack": 1711}, {"Stats": [9613, 2217, 2747, 2577, 1768], "Power": 4934, "CritDamage": 15000, "CombatHP": 9613, "CombatAttack": 2747}, {"Stats": [9613, 2217, 1711, 4072, 1768], "Power": 4269, "CritDamage": 15000, "CombatHP": 9613, "CombatAttack": 1711}, {"Stats": [9613, 2217, 2747, 4072, 1768], "Power": 5382, "CritDamage": 15000, "CombatHP": 9613, "CombatAttack": 2747}], [{"Stats": [7247, 2350, 2071, 2990, 1194], "Power": 4027, "CritDamage": 15000, "CombatHP": 7247, "CombatAttack": 2071}, {"Stats": [7247, 2350, 3107, 2990, 1194], "Power": 5140, "CritDamage": 15000, "CombatHP": 7247, "CombatAttack": 3107}, {"Stats": [7247, 2350, 2071, 4485, 1194], "Power": 4475, "CritDamage": 15000, "CombatHP": 7247, "CombatAttack": 2071}, {"Stats": [7247, 2350, 3107, 4485, 1194], "Power": 5589, "CritDamage": 15000, "CombatHP": 7247, "CombatAttack": 3107}, {"Stats": [7247, 2350, 2071, 2990, 1791], "Power": 4086, "CritDamage": 15000, "CombatHP": 7247, "CombatAttack": 2071}, {"Stats": [7247, 2350, 3107, 2990, 1791], "Power": 5200, "CritDamage": 15000, "CombatHP": 7247, "CombatAttack": 3107}, {"Stats": [7247, 2350, 2071, 4485, 1791], "Power": 4535, "CritDamage": 15000, "CombatHP": 7247, "CombatAttack": 2071}, {"Stats": [7247, 2350, 3107, 4485, 1791], "Power": 5649, "CritDamage": 15000, "CombatHP": 7247, "CombatAttack": 3107}, {"Stats": [10871, 2350, 2071, 2990, 1194], "Power": 4407, "CritDamage": 15000, "CombatHP": 10871, "CombatAttack": 2071}, {"Stats": [10871, 2350, 3107, 2990, 1194], "Power": 5521, "CritDamage": 15000, "CombatHP": 10871, "CombatAttack": 3107}, {"Stats": [10871, 2350, 2071, 4485, 1194], "Power": 4856, "CritDamage": 15000, "CombatHP": 10871, "CombatAttack": 2071}, {"Stats": [10871, 2350, 3107, 4485, 1194], "Power": 5969, "CritDamage": 15000, "CombatHP": 10871, "CombatAttack": 3107}, {"Stats": [10871, 2350, 2071, 2990, 1791], "Power": 4467, "CritDamage": 15000, "CombatHP": 10871, "CombatAttack": 2071}, {"Stats": [10871, 2350, 3107, 2990, 1791], "Power": 5581, "CritDamage": 15000, "CombatHP": 10871, "CombatAttack": 3107}, {"Stats": [10871, 2350, 2071, 4485, 1791], "Power": 4915, "CritDamage": 15000, "CombatHP": 10871, "CombatAttack": 2071}, {"Stats": [10871, 2350, 3107, 4485, 1791], "Power": 6029, "CritDamage": 15000, "CombatHP": 10871, "CombatAttack": 3107}], [{"Stats": [8769, 2491, 2506, 3468, 1218], "Power": 4801, "CritDamage": 15000, "CombatHP": 8769, "CombatAttack": 2506}, {"Stats": [8769, 2491, 3542, 3468, 1218], "Power": 5915, "CritDamage": 15000, "CombatHP": 8769, "CombatAttack": 3542}, {"Stats": [8769, 2491, 2506, 4963, 1218], "Power": 5250, "CritDamage": 15000, "CombatHP": 8769, "CombatAttack": 2506}, {"Stats": [8769, 2491, 3542, 4963, 1218], "Power": 6364, "CritDamage": 15000, "CombatHP": 8769, "CombatAttack": 3542}, {"Stats": [8769, 2491, 2506, 3468, 1815], "Power": 4861, "CritDamage": 15000, "CombatHP": 8769, "CombatAttack": 2506}, {"Stats": [8769, 2491, 3542, 3468, 1815], "Power": 5975, "CritDamage": 15000, "CombatHP": 8769, "CombatAttack": 3542}, {"Stats": [8769, 2491, 2506, 4963, 1815], "Power": 5310, "CritDamage": 15000, "CombatHP": 8769, "CombatAttack": 2506}, {"Stats": [8769, 2491, 3542, 4963, 1815], "Power": 6423, "CritDamage": 15000, "CombatHP": 8769, "CombatAttack": 3542}, {"Stats": [12393, 2491, 2506, 3468, 1218], "Power": 5182, "CritDamage": 15000, "CombatHP": 12393, "CombatAttack": 2506}, {"Stats": [12393, 2491, 3542, 3468, 1218], "Power": 6296, "CritDamage": 15000, "CombatHP": 12393, "CombatAttack": 3542}, {"Stats": [12393, 2491, 2506, 4963, 1218], "Power": 5630, "CritDamage": 15000, "CombatHP": 12393, "CombatAttack": 2506}, {"Stats": [12393, 2491, 3542, 4963, 1218], "Power": 6744, "CritDamage": 15000, "CombatHP": 12393, "CombatAttack": 3542}, {"Stats": [12393, 2491, 2506, 3468, 1815], "Power": 5242, "CritDamage": 15000, "CombatHP": 12393, "CombatAttack": 2506}, {"Stats": [12393, 2491, 3542, 3468, 1815], "Power": 6355, "CritDamage": 15000, "CombatHP": 12393, "CombatAttack": 3542}, {"Stats": [12393, 2491, 2506, 4963, 1815], "Power": 5690, "CritDamage": 15000, "CombatHP": 12393, "CombatAttack": 2506}, {"Stats": [12393, 2491, 3542, 4963, 1815], "Power": 6804, "CritDamage": 15000, "CombatHP": 12393, "CombatAttack": 3542}], [{"Stats": [12715, 2890, 3633, 4647, 1291], "Power": 6792, "CritDamage": 15000, "CombatHP": 12715, "CombatAttack": 3633}, {"Stats": [12715, 2890, 4669, 4647, 1291], "Power": 7906, "CritDamage": 15000, "CombatHP": 12715, "CombatAttack": 4669}, {"Stats": [12715, 2890, 3633, 6142, 1291], "Power": 7241, "CritDamage": 15000, "CombatHP": 12715, "CombatAttack": 3633}, {"Stats": [12715, 2890, 4669, 6142, 1291], "Power": 8354, "CritDamage": 15000, "CombatHP": 12715, "CombatAttack": 4669}, {"Stats": [12715, 2890, 3633, 4647, 1888], "Power": 6852, "CritDamage": 15000, "CombatHP": 12715, "CombatAttack": 3633}, {"Stats": [12715, 2890, 4669, 4647, 1888], "Power": 7966, "CritDamage": 15000, "CombatHP": 12715, "CombatAttack": 4669}, {"Stats": [12715, 2890, 3633, 6142, 1888], "Power": 7300, "CritDamage": 15000, "CombatHP": 12715, "CombatAttack": 3633}, {"Stats": [12715, 2890, 4669, 6142, 1888], "Power": 8414, "CritDamage": 15000, "CombatHP": 12715, "CombatAttack": 4669}, {"Stats": [16339, 2890, 3633, 4647, 1291], "Power": 7173, "CritDamage": 15000, "CombatHP": 16339, "CombatAttack": 3633}, {"Stats": [16339, 2890, 4669, 4647, 1291], "Power": 8286, "CritDamage": 15000, "CombatHP": 16339, "CombatAttack": 4669}, {"Stats": [16339, 2890, 3633, 6142, 1291], "Power": 7621, "CritDamage": 15000, "CombatHP": 16339, "CombatAttack": 3633}, {"Stats": [16339, 2890, 4669, 6142, 1291], "Power": 8735, "CritDamage": 15000, "CombatHP": 16339, "CombatAttack": 4669}, {"Stats": [16339, 2890, 3633, 4647, 1888], "Power": 7232, "CritDamage": 15000, "CombatHP": 16339, "CombatAttack": 3633}, {"Stats": [16339, 2890, 4669, 4647, 1888], "Power": 8346, "CritDamage": 15000, "CombatHP": 16339, "CombatAttack": 4669}, {"Stats": [16339, 2890, 3633, 6142, 1888], "Power": 7681, "CritDamage": 15000, "CombatHP": 16339, "CombatAttack": 3633}, {"Stats": [16339, 2890, 4669, 6142, 1888], "Power": 8795, "CritDamage": 15000, "CombatHP": 16339, "CombatAttack": 4669}], [{"Stats": [22886, 5202, 6539, 6878, 1549], "Power": 11964, "CritDamage": 15000, "CombatHP": 24717, "CombatAttack": 6604}, {"Stats": [22886, 5202, 7575, 6878, 1549], "Power": 13090, "CritDamage": 15000, "CombatHP": 24717, "CombatAttack": 7651}, {"Stats": [22886, 5202, 6539, 8373, 1549], "Power": 12413, "CritDamage": 15000, "CombatHP": 24717, "CombatAttack": 6604}, {"Stats": [22886, 5202, 7575, 8373, 1549], "Power": 13538, "CritDamage": 15000, "CombatHP": 24717, "CombatAttack": 7651}, {"Stats": [22886, 5202, 6539, 6878, 2146], "Power": 12024, "CritDamage": 15000, "CombatHP": 24717, "CombatAttack": 6604}, {"Stats": [22886, 5202, 7575, 6878, 2146], "Power": 13150, "CritDamage": 15000, "CombatHP": 24717, "CombatAttack": 7651}, {"Stats": [22886, 5202, 6539, 8373, 2146], "Power": 12473, "CritDamage": 15000, "CombatHP": 24717, "CombatAttack": 6604}, {"Stats": [22886, 5202, 7575, 8373, 2146], "Power": 13598, "CritDamage": 15000, "CombatHP": 24717, "CombatAttack": 7651}, {"Stats": [26510, 5202, 6539, 6878, 1549], "Power": 12375, "CritDamage": 15000, "CombatHP": 28631, "CombatAttack": 6604}, {"Stats": [26510, 5202, 7575, 6878, 1549], "Power": 13501, "CritDamage": 15000, "CombatHP": 28631, "CombatAttack": 7651}, {"Stats": [26510, 5202, 6539, 8373, 1549], "Power": 12824, "CritDamage": 15000, "CombatHP": 28631, "CombatAttack": 6604}, {"Stats": [26510, 5202, 7575, 8373, 1549], "Power": 13949, "CritDamage": 15000, "CombatHP": 28631, "CombatAttack": 7651}, {"Stats": [26510, 5202, 6539, 6878, 2146], "Power": 12435, "CritDamage": 15000, "CombatHP": 28631, "CombatAttack": 6604}, {"Stats": [26510, 5202, 7575, 6878, 2146], "Power": 13561, "CritDamage": 15000, "CombatHP": 28631, "CombatAttack": 7651}, {"Stats": [26510, 5202, 6539, 8373, 2146], "Power": 12884, "CritDamage": 15000, "CombatHP": 28631, "CombatAttack": 6604}, {"Stats": [26510, 5202, 7575, 8373, 2146], "Power": 14009, "CritDamage": 15000, "CombatHP": 28631, "CombatAttack": 7651}], [{"Stats": [27693, 5514, 7912, 7978, 1580], "Power": 14654, "CritDamage": 15000, "CombatHP": 32124, "CombatAttack": 8070}, {"Stats": [27693, 5514, 8948, 7978, 1580], "Power": 15791, "CritDamage": 15000, "CombatHP": 32124, "CombatAttack": 9127}, {"Stats": [27693, 5514, 7912, 9473, 1580], "Power": 15103, "CritDamage": 15000, "CombatHP": 32124, "CombatAttack": 8070}, {"Stats": [27693, 5514, 8948, 9473, 1580], "Power": 16239, "CritDamage": 15000, "CombatHP": 32124, "CombatAttack": 9127}, {"Stats": [27693, 5514, 7912, 7978, 2177], "Power": 14714, "CritDamage": 15000, "CombatHP": 32124, "CombatAttack": 8070}, {"Stats": [27693, 5514, 8948, 7978, 2177], "Power": 15850, "CritDamage": 15000, "CombatHP": 32124, "CombatAttack": 9127}, {"Stats": [27693, 5514, 7912, 9473, 2177], "Power": 15163, "CritDamage": 15000, "CombatHP": 32124, "CombatAttack": 8070}, {"Stats": [27693, 5514, 8948, 9473, 2177], "Power": 16299, "CritDamage": 15000, "CombatHP": 32124, "CombatAttack": 9127}, {"Stats": [31317, 5514, 7912, 7978, 1580], "Power": 15096, "CritDamage": 15000, "CombatHP": 36328, "CombatAttack": 8070}, {"Stats": [31317, 5514, 8948, 7978, 1580], "Power": 16232, "CritDamage": 15000, "CombatHP": 36328, "CombatAttack": 9127}, {"Stats": [31317, 5514, 7912, 9473, 1580], "Power": 15544, "CritDamage": 15000, "CombatHP": 36328, "CombatAttack": 8070}, {"Stats": [31317, 5514, 8948, 9473, 1580], "Power": 16681, "CritDamage": 15000, "CombatHP": 36328, "CombatAttack": 9127}, {"Stats": [31317, 5514, 7912, 7978, 2177], "Power": 15155, "CritDamage": 15000, "CombatHP": 36328, "CombatAttack": 8070}, {"Stats": [31317, 5514, 8948, 7978, 2177], "Power": 16292, "CritDamage": 15000, "CombatHP": 36328, "CombatAttack": 9127}, {"Stats": [31317, 5514, 7912, 9473, 2177], "Power": 15604, "CritDamage": 15000, "CombatHP": 36328, "CombatAttack": 8070}, {"Stats": [31317, 5514, 8948, 9473, 2177], "Power": 16740, "CritDamage": 15000, "CombatHP": 36328, "CombatAttack": 9127}], [{"Stats": [33508, 5844, 9574, 9254, 1612], "Power": 17959, "CritDamage": 15000, "CombatHP": 41550, "CombatAttack": 9861}, {"Stats": [33508, 5844, 10610, 9254, 1612], "Power": 19106, "CritDamage": 15000, "CombatHP": 41550, "CombatAttack": 10928}, {"Stats": [33508, 5844, 9574, 10749, 1612], "Power": 18407, "CritDamage": 15000, "CombatHP": 41550, "CombatAttack": 9861}, {"Stats": [33508, 5844, 10610, 10749, 1612], "Power": 19554, "CritDamage": 15000, "CombatHP": 41550, "CombatAttack": 10928}, {"Stats": [33508, 5844, 9574, 9254, 2209], "Power": 18018, "CritDamage": 15000, "CombatHP": 41550, "CombatAttack": 9861}, {"Stats": [33508, 5844, 10610, 9254, 2209], "Power": 19165, "CritDamage": 15000, "CombatHP": 41550, "CombatAttack": 10928}, {"Stats": [33508, 5844, 9574, 10749, 2209], "Power": 18467, "CritDamage": 15000, "CombatHP": 41550, "CombatAttack": 9861}, {"Stats": [33508, 5844, 10610, 10749, 2209], "Power": 19614, "CritDamage": 15000, "CombatHP": 41550, "CombatAttack": 10928}, {"Stats": [37132, 5844, 9574, 9254, 1612], "Power": 18431, "CritDamage": 15000, "CombatHP": 46044, "CombatAttack": 9861}, {"Stats": [37132, 5844, 10610, 9254, 1612], "Power": 19578, "CritDamage": 15000, "CombatHP": 46044, "CombatAttack": 10928}, {"Stats": [37132, 5844, 9574, 10749, 1612], "Power": 18879, "CritDamage": 15000, "CombatHP": 46044, "CombatAttack": 9861}, {"Stats": [37132, 5844, 10610, 10749, 1612], "Power": 20026, "CritDamage": 15000, "CombatHP": 46044, "CombatAttack": 10928}, {"Stats": [37132, 5844, 9574, 9254, 2209], "Power": 18490, "CritDamage": 15000, "CombatHP": 46044, "CombatAttack": 9861}, {"Stats": [37132, 5844, 10610, 9254, 2209], "Power": 19637, "CritDamage": 15000, "CombatHP": 46044, "CombatAttack": 10928}, {"Stats": [37132, 5844, 9574, 10749, 2209], "Power": 18939, "CritDamage": 15000, "CombatHP": 46044, "CombatAttack": 9861}, {"Stats": [37132, 5844, 10610, 10749, 2209], "Power": 20086, "CritDamage": 15000, "CombatHP": 46044, "CombatAttack": 10928}], [{"Stats": [45236, 6546, 12925, 11661, 1676], "Power": 24451, "CritDamage": 15000, "CombatHP": 59712, "CombatAttack": 13442}, {"Stats": [45236, 6546, 13961, 11661, 1676], "Power": 25609, "CritDamage": 15000, "CombatHP": 59712, "CombatAttack": 14519}, {"Stats": [45236, 6546, 12925, 13156, 1676], "Power": 24899, "CritDamage": 15000, "CombatHP": 59712, "CombatAttack": 13442}, {"Stats": [45236, 6546, 13961, 13156, 1676], "Power": 26057, "CritDamage": 15000, "CombatHP": 59712, "CombatAttack": 14519}, {"Stats": [45236, 6546, 12925, 11661, 2273], "Power": 24510, "CritDamage": 15000, "CombatHP": 59712, "CombatAttack": 13442}, {"Stats": [45236, 6546, 13961, 11661, 2273], "Power": 25668, "CritDamage": 15000, "CombatHP": 59712, "CombatAttack": 14519}, {"Stats": [45236, 6546, 12925, 13156, 2273], "Power": 24959, "CritDamage": 15000, "CombatHP": 59712, "CombatAttack": 13442}, {"Stats": [45236, 6546, 13961, 13156, 2273], "Power": 26117, "CritDamage": 15000, "CombatHP": 59712, "CombatAttack": 14519}, {"Stats": [48860, 6546, 12925, 11661, 1676], "Power": 24953, "CritDamage": 15000, "CombatHP": 64495, "CombatAttack": 13442}, {"Stats": [48860, 6546, 13961, 11661, 1676], "Power": 26111, "CritDamage": 15000, "CombatHP": 64495, "CombatAttack": 14519}, {"Stats": [48860, 6546, 12925, 13156, 1676], "Power": 25401, "CritDamage": 15000, "CombatHP": 64495, "CombatAttack": 13442}, {"Stats": [48860, 6546, 13961, 13156, 1676], "Power": 26559, "CritDamage": 15000, "CombatHP": 64495, "CombatAttack": 14519}, {"Stats": [48860, 6546, 12925, 11661, 2273], "Power": 25013, "CritDamage": 15000, "CombatHP": 64495, "CombatAttack": 13442}, {"Stats": [48860, 6546, 13961, 11661, 2273], "Power": 26170, "CritDamage": 15000, "CombatHP": 64495, "CombatAttack": 14519}, {"Stats": [48860, 6546, 12925, 13156, 2273], "Power": 25461, "CritDamage": 15000, "CombatHP": 64495, "CombatAttack": 13442}, {"Stats": [48860, 6546, 13961, 13156, 2273], "Power": 26619, "CritDamage": 15000, "CombatHP": 64495, "CombatAttack": 14519}], [{"Stats": [54735, 6938, 15639, 13526, 1710], "Power": 29996, "CritDamage": 15000, "CombatHP": 76629, "CombatAttack": 16421}, {"Stats": [54735, 6938, 16675, 13526, 1710], "Power": 31166, "CritDamage": 15000, "CombatHP": 76629, "CombatAttack": 17509}, {"Stats": [54735, 6938, 15639, 15021, 1710], "Power": 30445, "CritDamage": 15000, "CombatHP": 76629, "CombatAttack": 16421}, {"Stats": [54735, 6938, 16675, 15021, 1710], "Power": 31614, "CritDamage": 15000, "CombatHP": 76629, "CombatAttack": 17509}, {"Stats": [54735, 6938, 15639, 13526, 2307], "Power": 30056, "CritDamage": 15000, "CombatHP": 76629, "CombatAttack": 16421}, {"Stats": [54735, 6938, 16675, 13526, 2307], "Power": 31226, "CritDamage": 15000, "CombatHP": 76629, "CombatAttack": 17509}, {"Stats": [54735, 6938, 15639, 15021, 2307], "Power": 30505, "CritDamage": 15000, "CombatHP": 76629, "CombatAttack": 16421}, {"Stats": [54735, 6938, 16675, 15021, 2307], "Power": 31674, "CritDamage": 15000, "CombatHP": 76629, "CombatAttack": 17509}, {"Stats": [58359, 6938, 15639, 13526, 1710], "Power": 30529, "CritDamage": 15000, "CombatHP": 81703, "CombatAttack": 16421}, {"Stats": [58359, 6938, 16675, 13526, 1710], "Power": 31699, "CritDamage": 15000, "CombatHP": 81703, "CombatAttack": 17509}, {"Stats": [58359, 6938, 15639, 15021, 1710], "Power": 30978, "CritDamage": 15000, "CombatHP": 81703, "CombatAttack": 16421}, {"Stats": [58359, 6938, 16675, 15021, 1710], "Power": 32147, "CritDamage": 15000, "CombatHP": 81703, "CombatAttack": 17509}, {"Stats": [58359, 6938, 15639, 13526, 2307], "Power": 30589, "CritDamage": 15000, "CombatHP": 81703, "CombatAttack": 16421}, {"Stats": [58359, 6938, 16675, 13526, 2307], "Power": 31758, "CritDamage": 15000, "CombatHP": 81703, "CombatAttack": 17509}, {"Stats": [58359, 6938, 15639, 15021, 2307], "Power": 31037, "CritDamage": 15000, "CombatHP": 81703, "CombatAttack": 16421}, {"Stats": [58359, 6938, 16675, 15021, 2307], "Power": 32207, "CritDamage": 15000, "CombatHP": 81703, "CombatAttack": 17509}], [{"Stats": [66230, 7355, 18923, 15690, 1744], "Power": 36809, "CritDamage": 15000, "CombatHP": 98020, "CombatAttack": 20058}, {"Stats": [66230, 7355, 19959, 15690, 1744], "Power": 37990, "CritDamage": 15000, "CombatHP": 98020, "CombatAttack": 21157}, {"Stats": [66230, 7355, 18923, 17185, 1744], "Power": 37257, "CritDamage": 15000, "CombatHP": 98020, "CombatAttack": 20058}, {"Stats": [66230, 7355, 19959, 17185, 1744], "Power": 38439, "CritDamage": 15000, "CombatHP": 98020, "CombatAttack": 21157}, {"Stats": [66230, 7355, 18923, 15690, 2341], "Power": 36869, "CritDamage": 15000, "CombatHP": 98020, "CombatAttack": 20058}, {"Stats": [66230, 7355, 19959, 15690, 2341], "Power": 38050, "CritDamage": 15000, "CombatHP": 98020, "CombatAttack": 21157}, {"Stats": [66230, 7355, 18923, 17185, 2341], "Power": 37317, "CritDamage": 15000, "CombatHP": 98020, "CombatAttack": 20058}, {"Stats": [66230, 7355, 19959, 17185, 2341], "Power": 38499, "CritDamage": 15000, "CombatHP": 98020, "CombatAttack": 21157}, {"Stats": [69854, 7355, 18923, 15690, 1744], "Power": 37372, "CritDamage": 15000, "CombatHP": 103384, "CombatAttack": 20058}, {"Stats": [69854, 7355, 19959, 15690, 1744], "Power": 38554, "CritDamage": 15000, "CombatHP": 103384, "CombatAttack": 21157}, {"Stats": [69854, 7355, 18923, 17185, 1744], "Power": 37821, "CritDamage": 15000, "CombatHP": 103384, "CombatAttack": 20058}, {"Stats": [69854, 7355, 19959, 17185, 1744], "Power": 39002, "CritDamage": 15000, "CombatHP": 103384, "CombatAttack": 21157}, {"Stats": [69854, 7355, 18923, 15690, 2341], "Power": 37432, "CritDamage": 15000, "CombatHP": 103384, "CombatAttack": 20058}, {"Stats": [69854, 7355, 19959, 15690, 2341], "Power": 38613, "CritDamage": 15000, "CombatHP": 103384, "CombatAttack": 21157}, {"Stats": [69854, 7355, 18923, 17185, 2341], "Power": 37880, "CritDamage": 15000, "CombatHP": 103384, "CombatAttack": 20058}, {"Stats": [69854, 7355, 19959, 17185, 2341], "Power": 39062, "CritDamage": 15000, "CombatHP": 103384, "CombatAttack": 21157}]], "EnemyPower": {"1-10": 3846, "1-4": 1095, "1-5": 1543, "1-6": 1569, "1-7": 1782, "1-8": 1822, "1-9": 3409, "2-1": 3484, "2-10": 5371, "2-2": 3614, "2-3": 4040, "2-4": 4042, "2-5": 4044, "2-6": 4434, "2-7": 4561, "2-8": 4577, "2-9": 5393, "3-1": 5217, "3-10": 9153, "3-2": 6007, "3-3": 6050, "3-4": 6023, "3-5": 6779, "3-6": 6827, "3-7": 6827, "3-8": 8809, "3-9": 8896, "4-1": 11857, "4-10": 20980, "4-2": 13659, "4-3": 14583, "4-4": 14635, "4-5": 16740, "4-6": 17487, "4-7": 16939, "4-8": 20925, "4-9": 20905, "5-1": 25797, "5-10": 41478, "5-2": 26619, "5-3": 27024, "5-4": 28824, "5-5": 33573, "5-6": 32591, "5-7": 33889, "5-8": 40860, "5-9": 40796}}, "need": [50, 150, 400, 600, 800, 1300, 6800, 13400, 20900, 25000, 29400, 31300, 32000, 32500, 33000, 33250], "roots": [[0, 0, 0.0, 0.0, 0.0, 0.0, 0.0], [6000, 6000, 0.2, 0.2, 0.12, 0.2, 0.3], [6000, 12000, 0.4, 0.4, 0.24, 0.4, 0.6], [6000, 18000, 0.6, 0.6, 0.36, 0.6, 0.9], [6000, 24000, 0.8, 0.8, 0.48, 0.8, 1.2], [6000, 30000, 1.0, 1.0, 0.6, 1.0, 1.5], [6000, 36000, 1.2, 1.2, 0.72, 1.2, 1.8], [6000, 42000, 1.4, 1.4, 0.84, 1.4, 2.1], [6000, 48000, 1.6, 1.6, 0.96, 1.6, 2.4], [6000, 54000, 1.8, 1.8, 1.08, 1.8, 2.7], [6000, 60000, 2.0, 2.0, 1.2, 2.0, 3.0], [54000, 114000, 2.3, 2.3, 1.38, 2.3, 3.45], [54000, 168000, 2.6, 2.6, 1.56, 2.6, 3.9], [54000, 222000, 2.9, 2.9, 1.74, 2.9, 4.35], [54000, 276000, 3.2, 3.2, 1.92, 3.2, 4.8], [54000, 330000, 3.5, 3.5, 2.1, 3.5, 5.25], [54000, 384000, 3.8, 3.8, 2.28, 3.8, 5.7], [54000, 438000, 4.1, 4.1, 2.46, 4.1, 6.15], [54000, 492000, 4.4, 4.4, 2.64, 4.4, 6.6], [54000, 546000, 4.7, 4.7, 2.82, 4.7, 7.05], [54000, 600000, 5.0, 5.0, 3.0, 5.0, 7.5], [240000, 840000, 5.3, 5.3, 3.18, 5.3, 7.95], [240000, 1080000, 5.6, 5.6, 3.36, 5.6, 8.4], [240000, 1320000, 5.9, 5.9, 3.54, 5.9, 8.85], [240000, 1560000, 6.2, 6.2, 3.72, 6.2, 9.3], [240000, 1800000, 6.5, 6.5, 3.9, 6.5, 9.75], [240000, 2040000, 6.8, 6.8, 4.08, 6.8, 10.2], [240000, 2280000, 7.1, 7.1, 4.26, 7.1, 10.65], [240000, 2520000, 7.4, 7.4, 4.44, 7.4, 11.1], [240000, 2760000, 7.7, 7.7, 4.62, 7.7, 11.55], [240000, 3000000, 8.0, 8.0, 4.8, 8.0, 12.0], [900000, 3900000, 8.4, 8.4, 5.04, 8.4, 12.6], [900000, 4800000, 8.8, 8.8, 5.28, 8.8, 13.2], [900000, 5700000, 9.2, 9.2, 5.52, 9.2, 13.8], [900000, 6600000, 9.6, 9.6, 5.76, 9.6, 14.4], [900000, 7500000, 10.0, 10.0, 6.0, 10.0, 15.0], [900000, 8400000, 10.4, 10.4, 6.24, 10.4, 15.6], [900000, 9300000, 10.8, 10.8, 6.48, 10.8, 16.2], [900000, 10200000, 11.2, 11.2, 6.72, 11.2, 16.8], [900000, 11100000, 11.6, 11.6, 6.96, 11.6, 17.4], [900000, 12000000, 12.0, 12.0, 7.2, 12.0, 18.0], [2100000, 14100000, 12.4, 12.4, 7.44, 12.4, 18.6], [2100000, 16200000, 12.8, 12.8, 7.68, 12.8, 19.2], [2100000, 18300000, 13.2, 13.2, 7.92, 13.2, 19.8], [2100000, 20400000, 13.6, 13.6, 8.16, 13.6, 20.4], [2100000, 22500000, 14.0, 14.0, 8.4, 14.0, 21.0], [2100000, 24600000, 14.4, 14.4, 8.64, 14.4, 21.6], [2100000, 26700000, 14.8, 14.8, 8.88, 14.8, 22.2], [2100000, 28800000, 15.2, 15.2, 9.12, 15.2, 22.8], [2100000, 30900000, 15.6, 15.6, 9.36, 15.6, 23.4], [2100000, 33000000, 16.0, 16.0, 9.6, 16.0, 24.0], [3600000, 36600000, 16.5, 16.5, 9.9, 16.5, 24.75], [3600000, 40200000, 17.0, 17.0, 10.2, 17.0, 25.5], [3600000, 43800000, 17.5, 17.5, 10.5, 17.5, 26.25], [3600000, 47400000, 18.0, 18.0, 10.8, 18.0, 27.0], [3600000, 51000000, 18.5, 18.5, 11.1, 18.5, 27.75], [3600000, 54600000, 19.0, 19.0, 11.4, 19.0, 28.5], [3600000, 58200000, 19.5, 19.5, 11.7, 19.5, 29.25], [3600000, 61800000, 20.0, 20.0, 12.0, 20.0, 30.0], [3600000, 65400000, 20.5, 20.5, 12.3, 20.5, 30.75], [3600000, 69000000, 21.0, 21.0, 12.6, 21.0, 31.5], [5400000, 74400000, 21.6, 21.6, 12.96, 21.6, 32.4], [5400000, 79800000, 22.2, 22.2, 13.32, 22.2, 33.3], [5400000, 85200000, 22.8, 22.8, 13.68, 22.8, 34.2], [5400000, 90600000, 23.4, 23.4, 14.04, 23.4, 35.1], [5400000, 96000000, 24.0, 24.0, 14.4, 24.0, 36.0], [5400000, 101400000, 24.6, 24.6, 14.76, 24.6, 36.9], [5400000, 106800000, 25.2, 25.2, 15.12, 25.2, 37.8], [5400000, 112200000, 25.8, 25.8, 15.48, 25.8, 38.7], [5400000, 117600000, 26.4, 26.4, 15.84, 26.4, 39.6], [5400000, 123000000, 27.0, 27.0, 16.2, 27.0, 40.5], [7800000, 130800000, 27.7, 27.7, 16.62, 27.7, 41.55], [7800000, 138600000, 28.4, 28.4, 17.04, 28.4, 42.6], [7800000, 146400000, 29.1, 29.1, 17.46, 29.1, 43.65], [7800000, 154200000, 29.8, 29.8, 17.88, 29.8, 44.7], [7800000, 162000000, 30.5, 30.5, 18.3, 30.5, 45.75], [7800000, 169800000, 31.2, 31.2, 18.72, 31.2, 46.8], [7800000, 177600000, 31.9, 31.9, 19.14, 31.9, 47.85], [7800000, 185400000, 32.6, 32.6, 19.56, 32.6, 48.9], [7800000, 193200000, 33.3, 33.3, 19.98, 33.3, 49.95], [7800000, 201000000, 34.0, 34.0, 20.4, 34.0, 51.0], [11100000, 212100000, 34.8, 34.8, 20.88, 34.8, 52.2], [11100000, 223200000, 35.6, 35.6, 21.36, 35.6, 53.4], [11100000, 234300000, 36.4, 36.4, 21.84, 36.4, 54.6], [11100000, 245400000, 37.2, 37.2, 22.32, 37.2, 55.8], [11100000, 256500000, 38.0, 38.0, 22.8, 38.0, 57.0], [11100000, 267600000, 38.8, 38.8, 23.28, 38.8, 58.2], [11100000, 278700000, 39.6, 39.6, 23.76, 39.6, 59.4], [11100000, 289800000, 40.4, 40.4, 24.24, 40.4, 60.6], [11100000, 300900000, 41.2, 41.2, 24.72, 41.2, 61.8], [11100000, 312000000, 42.0, 42.0, 25.2, 42.0, 63.0], [16200000, 328200000, 42.8, 42.8, 25.68, 42.8, 64.2], [16200000, 344400000, 43.6, 43.6, 26.16, 43.6, 65.4], [16200000, 360600000, 44.4, 44.4, 26.64, 44.4, 66.6], [16200000, 376800000, 45.2, 45.2, 27.12, 45.2, 67.8], [16200000, 393000000, 46.0, 46.0, 27.6, 46.0, 69.0], [16200000, 409200000, 46.8, 46.8, 28.08, 46.8, 70.2], [16200000, 425400000, 47.6, 47.6, 28.56, 47.6, 71.4], [16200000, 441600000, 48.4, 48.4, 29.04, 48.4, 72.6], [16200000, 457800000, 49.2, 49.2, 29.52, 49.2, 73.8], [16200000, 474000000, 50.0, 50.0, 30.0, 50.0, 75.0]], "arrays": [[100, 0, 0], [200, 100, 100], [300, 200, 300], [400, 300, 600], [500, 400, 1000], [600, 500, 1500], [700, 600, 2100], [800, 700, 2800], [900, 800, 3600], [1000, 900, 4500]], "hourly": [480, 510, 540, 570, 600, 630, 660, 810, 1050, 1290, 1440, 1500, 1800, 2100, 2400, 2600], "foundation": {"rate": 90, "pill": "筑基丹", "cost": 100, "limit": 2, "loss": 2500}, "vipLimits": [2, 3, 3, 4, 4, 5, 5, 5, 6, 6, 7, 7, 8], "boosts": [[100, 2], [200, 2], [200, 2], [200, 2], [400, 2], [400, 2], [400, 2], [800, 2]], "benefits": {"base": 2400, "permanent": 3, "weekly": 10, "jade": [1800, 1300, 1200, 1100, 900, 900, 900, 900, 850, 800, 800, 750, 700, 600, 600, 500, 450, 400, 350, 250, 150, 0, 0, 0, 0, 0, 0, 0], "posts": [10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 8, 8, 8, 8, 8, 8, 8, 6, 6, 6, 6, 6, 6, 6, 4, 4, 4, 4, 4, 4, 4, 2, 2, 2, 2, 2, 2, 2], "seals": [3, 7, 14], "essence": 10, "until": 49}, "introQi": [15, 15, 20], "tickets": 3, "vault": {"追风履": {"title": "逐风履", "rank": "灵器", "part": "鞋子", "sheet": "relics", "cell": 0, "w": 5, "h": 3, "id": "R00", "stats": [["聚气速度", "%", [5, 5.4, 5.8, 6.2, 6.6, 7, 7.4, 7.8, 8.2, 8.6, 9, 9.6, 10.2, 10.8, 11.4, 12, 12.75, 13.5, 14.25, 15], "+"]], "effect": ""}, "藏锋剑匣": {"title": "藏锋剑匣", "rank": "灵器", "part": "攻击", "sheet": "relics", "cell": 1, "w": 5, "h": 3, "id": "R01", "stats": [["破甲加成", "%", [2, 2.2, 2.4, 2.6, 2.8, 3, 3.2, 3.4, 3.6, 3.8, 4, 4.2, 4.4, 4.6, 4.8, 5, 5.25, 5.5, 5.75, 6]]], "effect": ""}, "离火罩": {"title": "离火琉璃罩", "rank": "灵器", "part": "辅助", "sheet": "relics", "cell": 2, "w": 5, "h": 3, "id": "R02", "stats": [["追加伤害占攻击力", "%", [8, 10, 13, 15, 18, 20, 25, 30, 35, 40, 45, 52, 59, 66, 73, 80, 94, 108, 121, 135]]], "effect": ""}, "青瘴葫": {"title": "碧瘴葫芦", "rank": "灵器", "part": "攻击", "sheet": "relics", "cell": 3, "w": 5, "h": 3, "id": "R03", "stats": [["追加伤害占攻击力", "%", [15, 19, 23, 27, 31, 35, 42, 49, 56, 63, 70, 81, 92, 103, 114, 125, 144, 163, 181, 200]]], "effect": ""}, "聚灵壶": {"title": "甘霖壶", "rank": "灵器", "part": "辅助", "sheet": "relics", "cell": 4, "w": 5, "h": 3, "id": "R04", "stats": [["治疗转盾", "%", [12, 12.4, 12.8, 13.2, 13.6, 14, 14.4, 14.8, 15.2, 15.6, 16, 16.4, 16.8, 17.2, 17.6, 18, 18.5, 19, 19.5, 20]]], "effect": ""}, "玄水珠": {"title": "玄水珠", "rank": "灵器", "part": "防御", "sheet": "relics", "cell": 5, "w": 5, "h": 3, "id": "R05", "stats": [["盾量", "%", [8, 8.6, 9.2, 9.8, 10.4, 11, 11.6, 12.2, 12.8, 13.4, 14, 14.6, 15.2, 15.8, 16.4, 17, 17.75, 18.5, 19.25, 20], "+"]], "effect": ""}, "流光梭": {"title": "太白流光梭", "rank": "法宝", "part": "攻击", "sheet": "relics", "cell": 6, "w": 5, "h": 3, "id": "R06", "stats": [["多段神通伤害", "%", [20, 21.6, 23.2, 24.8, 26.4, 28, 30, 32, 34, 36, 38, 40, 42, 44, 46, 48, 51, 54, 57, 60], "+"]], "effect": ""}, "焚天扇": {"title": "丹凤焚天扇", "rank": "法宝", "part": "攻击", "sheet": "relics", "cell": 7, "w": 5, "h": 3, "id": "R07", "stats": [["额外灼烧倍率", "%", [65, 69, 73, 77, 81, 85, 90, 95, 100, 105, 110, 117, 124, 131, 138, 145, 155, 165, 175, 185]]], "effect": ""}, "万毒葫芦": {"title": "九幽万毒葫", "rank": "法宝", "part": "辅助", "sheet": "relics", "cell": 8, "w": 5, "h": 3, "id": "R08", "stats": [["自然毒伤", "%", [15, 16.4, 17.8, 19.2, 20.6, 22, 23.6, 25.2, 26.8, 28.4, 30, 32.4, 34.8, 37.2, 39.6, 42, 45.25, 48.5, 51.75, 55], "+"]], "effect": ""}, "碎罡梭": {"title": "破罡银梭", "rank": "法宝", "part": "攻击", "sheet": "relics", "cell": 9, "w": 5, "h": 3, "id": "R09", "stats": [["对护盾伤害", "%", [20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36.25, 37.5, 38.75, 40], "+"], ["暴击率", "%", [3, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 4, 4.2, 4.4, 4.6, 4.8, 5, 5.25, 5.5, 5.75, 6], "+"]], "effect": ""}, "归墟瓶": {"title": "沧溟归墟瓶", "rank": "法宝", "part": "防御", "sheet": "relics", "cell": 10, "w": 5, "h": 3, "id": "R10", "stats": [["护盾转治疗", "%", [30, 32, 34, 36, 38, 40, 42, 44, 46, 48, 50, 53, 56, 59, 62, 65, 68.75, 72.5, 76.25, 80]]], "effect": ""}, "踏霜履": {"title": "凝霜履", "rank": "法宝", "part": "鞋子", "sheet": "relics", "cell": 11, "w": 5, "h": 3, "id": "R11", "stats": [["伤害", "%", [12, 12.6, 13.2, 13.8, 14.4, 15, 15.6, 16.2, 16.8, 17.4, 18, 18.6, 19.2, 19.8, 20.4, 21, 21.75, 22.5, 23.25, 24], "+"]], "effect": ""}, "定神履": {"title": "定心履", "rank": "灵器", "part": "鞋子", "sheet": "relics", "cell": 12, "w": 5, "h": 3, "id": "R25", "stats": [["定身抵抗", "%", [5, 5.4, 5.8, 6.2, 6.6, 7, 7.4, 7.8, 8.2, 8.6, 9, 9.6, 10.2, 10.8, 11.4, 12, 12.75, 13.5, 14.25, 15], "+"]], "effect": "降低被定海凝虚、沧海倒悬、万古冰封定身的概率。在对方定身率封顶后扣除，可与镇心守一相加。不能解除已有定身或抵挡封天绝脉钉。"}, "御潮履": {"title": "沧浪踏潮履", "rank": "法宝", "part": "鞋子", "sheet": "relics", "cell": 13, "w": 5, "h": 3, "id": "R26", "stats": [["聚气速度", "%", [8, 8.4, 8.8, 9.2, 9.6, 10, 10.4, 10.8, 11.2, 11.6, 12, 12.4, 12.8, 13.2, 13.6, 14, 14.5, 15, 15.5, 16], "+"]], "effect": ""}, "青锋佩": {"title": "青锋佩", "rank": "普通法器", "part": "攻击", "sheet": "relics", "cell": 14, "w": 5, "h": 3, "id": "R28", "stats": [], "effect": "仅增加固定灵力。通关1-8免费获得，无附加效果。"}, "流云法衣": {"title": "流云法衣", "rank": "普通法器", "part": "防御", "sheet": "foundation", "cell": 0, "w": 4, "h": 3, "id": "R29", "stats": [], "effect": "仅增加固定体魄。通关1-8免费获得，无附加效果。"}, "踏风履": {"title": "踏风履", "rank": "普通法器", "part": "鞋子", "sheet": "foundation", "cell": 1, "w": 4, "h": 3, "id": "R30", "stats": [], "effect": "仅增加固定面板聚气。通关1-8免费获得，无附加效果。"}, "镇山坠": {"title": "镇山坠", "rank": "普通法器", "part": "辅助", "sheet": "foundation", "cell": 2, "w": 4, "h": 3, "id": "R31", "stats": [], "effect": "仅增加固定气血上限。通关1-8免费获得，无附加效果。"}}, "duties": {"tasks": [{"metric": "sign", "period": "day", "title": "签到一次", "goal": 1, "stones": 20}, {"metric": "arena", "period": "day", "title": "斗法台出战", "goal": 1, "stones": 30}, {"metric": "tower", "period": "day", "title": "试剑塔挑战", "goal": 1, "stones": 30}, {"metric": "active", "period": "day", "title": "活跃宝箱 · 完成两项日课", "goal": 2, "stones": 50}, {"metric": "sign", "period": "week", "title": "本周签到", "goal": 3, "stones": 100}, {"metric": "fight", "period": "week", "title": "本周斗法或试剑", "goal": 5, "stones": 150}, {"metric": "sign", "period": "life", "title": "累计签到", "goal": 7, "stones": 200}, {"metric": "realm", "period": "life", "title": "突破炼气五层", "goal": 5, "stones": 100}, {"metric": "book", "period": "life", "title": "习得引气诀", "goal": 1, "stones": 100}, {"metric": "arena", "period": "life", "title": "斗法初试", "goal": 1, "stones": 100}, {"metric": "arena", "period": "life", "title": "斗法十战", "goal": 10, "stones": 200}, {"metric": "fairFight", "period": "week", "title": "灵会 · 斗法或试剑三场", "goal": 3, "stones": 100}, {"metric": "fairSpend", "period": "week", "title": "灵会 · 仙市消费 500 仙玉", "goal": 500, "stones": 100}, {"metric": "fairSpend", "period": "week", "title": "灵会 · 仙市消费 1500 仙玉", "goal": 1500, "stones": 200}, {"metric": "return", "period": "life", "title": "重返山门 · 回归礼", "goal": 1, "stones": 700}, {"metric": "fairPick", "period": "week", "title": "灵会 · 本期丹药两颗", "goal": 2, "stones": 80}], "days": ["境界", "试剑塔最高层", "斗法台席位", "灵舟单趟额外货物", "仙盟共斗或资源秘境", "斗法台或试剑塔挑战", "综合战力"], "fairs": [{"name": "上元灯会", "item": "下品聚灵丹"}, {"name": "瑶池丹会", "item": "中品聚灵丹"}], "absent": 7}, "shop": [{"name": "下品聚灵丹", "limit": 20, "hours": 2, "price": 100}, {"name": "中品聚灵丹", "limit": 10, "hours": 8, "price": 350}, {"name": "上品聚灵丹", "limit": 5, "hours": 24, "price": 900}, {"name": "极品聚灵丹", "limit": 2, "hours": 72, "price": 2400}, {"name": "仙品聚灵丹", "limit": 1, "hours": 168, "price": 5000}]};
const gateFiles=[["gate-0.js", "sha256-ufcL/oZ434lLMaDSSbzJtBXhu8hrBg0viZJX5HT8sms="], ["gate-1.js", "sha256-0ku6vmESPDU3e+HFOMsZVIErlVDV7n6XGnKQBUNbHw0="], ["gate-2.js", "sha256-fAFkj+qF9iyIzVT42E2vmhoRvWn059f2ydkLZM3LWnM="]];
function relicText(id,d,n){
 const x=i=>d.stats[i][2][n-1], a=d.stats.length?x(0):0;
 const tier=(...values)=>values[n===20?4:Math.floor((n-1)/5)];
 switch(id){
 case 'R00':return `每6回合首次正常施放剑术后，下次聚气速度提高${a}%。`;
 case 'R01':return `每6回合内，首次施加的破甲效果提高${a}%，持续时间延长1回合。`;
 case 'R02':return `每6回合首次施加灼烧时，多加1层，最多5层，并额外造成攻击力${a}%的伤害。`;
 case 'R03':return `每6回合首次施加中毒时，所有毒层的持续时间延长1回合，最多剩余5回合，并额外造成攻击力${a}%的伤害。`;
 case 'R04':return `每回合首次用神通立即回复气血时，获得相当于回复量${a}%的护盾，最多为自身最大气血的${tier(2.5,2.5,3,3,3.5)}%。`;
 case 'R05':return `每回合用神通获得的第一面护盾提高${a}%。`;
 case 'R06':return `每次正常施放时，多段神通伤害提高${a}%。连击和重新施法不享受加成。`;
 case 'R07':return `每回合结束时，若敌人仍有灼烧，额外造成1层灼烧伤害的${a}%，不消耗灼烧层数。`;
 case 'R08':return `每回合结束时，敌人受到的毒伤提高${a}%。每6回合首次触发时，另回复自身最大气血的${tier(1.5,2,2.5,3,3.5)}%。`;
 case 'R09':return `每回合首次用神通命中有护盾的敌人时，对护盾的伤害提高${a}%。`;
 case 'R10':return `每回合首次用神通消耗自身护盾时，按消耗量的${a}%回复气血，最多回复自身最大气血的6%。每6回合首次有护盾被伤害击破时，回复该盾累计吸收伤害的${a}%，最多回复自身最大气血的5%。禁疗时无法回复。`;
 case 'R11':return `每回合首次用神通命中处于衰灵、流血或减疗状态的敌人时，本次伤害和下次聚气速度提高${a}%。`;
 case 'R12':return `神通原有的定身概率提高${a}%。每6回合首次定身成功时，下一门攻击神通伤害提高${tier(30,35,40,45,50)}%。封天绝脉钉不触发。`;
 case 'R13':return `命中后先削减敌人护盾，最多削减敌人开战气血的${a}%。若因此清空护盾，本次攻击额外无视敌人15%的防御。每6回合最多触发${n>=11?2:1}次。`;
 case 'R14':return `每6回合内，第2次正常施法后获得相当于最大气血${a}%的护盾。同时获得护心，在接下来${n>=6?3:2}次自身主行动内可抵挡1次神通定身。无法抵挡封天绝脉钉。`;
 case 'R15':return `护盾被敌人削减、清除或夺取后，在敌人行动结束时获得相当于最大气血${a}%的护盾。若敌人以伤害打光护盾，获得上述盾量的75%。每6回合最多触发${n>=16?2:1}次。同时满足两项时，盾量相加。`;
 case 'R16':return `解除自身负面状态后立即反击。每解除1项，造成攻击力${a}%的伤害，最多计算2项。每次反击获得相当于最大气血${n>=16?5:2.5}%的护盾。\n每6回合最多反击${n>=11?2:1}次。首次反击前，若自身回合开始时有灼烧、中毒、流血、破甲、衰灵、抑连、禁疗、减疗或禁盾，也会反击，按1项计算，保留原状态。`;
 case 'R17':return `每回合结束时，若敌人有至少2种持续伤害，将各自单次基础伤害相加，额外造成总和的${a}%。${n>=6?'每6回合首次触发只需1种持续伤害。':''}每6回合${n>=11?'前2次':'首次'}触发时，另造成攻击力${tier(50,120,225,350,550)}%的伤害，这部分伤害不触发汲生。`;
 case 'R18':return `阵亡后自动复活，回复当前气血上限的${x(1)}%。${x(2)?'同时获得相当于最大气血'+x(2)+'%的护盾。':''}每场最多${a}次，每回合最多1次。复活后不再承受本次行动的剩余伤害。禁法时无法复活。`;
 case 'R19':return `若敌方神通即将使你损失气血，本次敌方行动中该段及后续神通攻击伤害降低${tier(40,50,60,70,80)}%。每6回合最多触发${n>=11?2:1}次。\n若仍会阵亡，则挡下致命伤害和本次攻击的后续伤害，回复最大气血的${x(1)}%。每场最多免死${a}次。`;
 case 'R20':return `正常施放神通后，有${a}%概率触发重新施法，免费再用一次同一门神通。攻击威力为原来的${x(1)}%。\n治疗和护盾也能再次生效，新获得的护盾与原有护盾相加。重新施法不再获得主修对本次施法的额外加成。不会触发连击、定身，也不会再次触发沧海重光环。`;
 case 'R21':return `每场最多自动净化${a}次，此后${x(1)}次自身主行动内免疫下列状态。${n>=6?'仅在第1回合，可消耗1次净化抵挡封天绝脉钉的禁法与定身。':'无法抵挡封天绝脉钉。'}
可净化和免疫的状态包括神通定身、封连、聚气减速、灼烧、中毒、流血、破甲、衰灵、攻击降低、抑连、禁疗、减疗、禁盾和剑痕。
护盾吸收伤害后，转移剩余神通攻击伤害的${x(3)}%，单次行动最多转移开战气血的${x(4)}%。敌人攻击及重新施法结束后，若自身仍存活，则将伤害返还给敌人。${x(5)===1?'每回合最多触发1次。':'触发后下个回合无法再次转移。'}`;
 case 'R22':return `释放攻击神通后，削减敌人气血上限，单次为敌人开战气血的${a}%，累计最多${x(1)}%。只击中护盾也能触发。后续治疗、复活和新护盾按新上限计算。`;
 case 'R23':return `偶数回合自身行动结束时，召唤${a}道雷，每道造成攻击力${Math.round(x(1)*100/a)/100}%的伤害，合计${x(1)}%。${x(2)?'无视敌人'+x(2)+'%的防御。':''}定身时仍可触发，禁法时失效。`;
 case 'R24':return `在第${[1,7,13,19].slice(0,a).join('、')}回合开始时，使敌人禁法并定身1回合，无法施法、触发法宝或普攻。对禁法目标的神通攻击伤害提高${x(1)}%。双方均装备时同时生效。6星及以上太虚返照镜只能在首回合抵挡。`;
 case 'R26':return `用神通获得护盾时，下次聚气速度提高${a}%。每6回合首次触发时，另获得相当于最大气血${tier(2,2.5,3,3.5,4)}%的护盾。受击时转化的护盾不触发。`;
 case 'R27':return `施放不造成伤害的神通后，下一门攻击神通伤害提高${a}%。无法叠加。`;
 default:return d.effect;
 }
}

