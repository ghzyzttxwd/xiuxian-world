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

const opening={"panels": [[1750, 1400, 500, 1000, 1000], [1855, 1484, 530, 1040, 1020]], "startPower": 1042, "bossPower": 1543, "powers": [1085, 1111, 1135], "nextPower": 1193, "rules": "V2.00/effects-37", "Route": {"Stages": [{"Key": "1-4", "Name": "杜小满", "Deck": "145302", "Advice": "她先用落雷术试探。把破甲放在高伤招式前。", "Layer": 2, "Gear": 0, "Reward": 45}, {"Key": "1-5", "Name": "韩济", "Deck": "532104", "Advice": "他穿流云法衣。先破甲，再引雷、化虹。", "Layer": 2, "Gear": 2, "Reward": 45}, {"Key": "1-6", "Name": "宋砚", "Deck": "703514", "Advice": "第一式就是青霄引雷诀。把强招排进前三格，抢在第二轮前压低血线。", "Layer": 2, "Gear": 2, "Reward": 60}, {"Key": "1-7", "Name": "何双燕", "Deck": "381524", "Advice": "第二式剑气化虹很重。先用道身里攒的灵气突破。", "Layer": 3, "Gear": 2, "Reward": 120}, {"Key": "1-8", "Name": "铁师兄", "Deck": "671345", "Advice": "破甲后会接雷法。别把自己的强招留到最后。", "Layer": 3, "Gear": 2, "Reward": 120}, {"Key": "1-9", "Name": "封门铜偶", "Deck": "687543", "Advice": "铜偶四件法器齐备。穿齐法器，用踏风履争先手，再破甲。", "Layer": 3, "Gear": 15, "Reward": 160}, {"Key": "1-10", "Name": "陆承规", "Deck": "936785", "Advice": "陆承规先用凝气盾，随后破甲反攻。穿齐四件法器，先破甲，再引雷、化虹。", "Layer": 4, "Gear": 15, "Reward": 180}], "Items": ["青锋佩", "流云法衣", "踏风履", "镇山坠"], "Panels": [[{"Stats": [1855, 1484, 530, 1040, 1020], "Power": 1193}, {"Stats": [1855, 1484, 1566, 1040, 1020], "Power": 2307}, {"Stats": [1855, 1484, 530, 2535, 1020], "Power": 1641}, {"Stats": [1855, 1484, 1566, 2535, 1020], "Power": 2755}, {"Stats": [1855, 1484, 530, 1040, 1617], "Power": 1253}, {"Stats": [1855, 1484, 1566, 1040, 1617], "Power": 2366}, {"Stats": [1855, 1484, 530, 2535, 1617], "Power": 1701}, {"Stats": [1855, 1484, 1566, 2535, 1617], "Power": 2815}, {"Stats": [5479, 1484, 530, 1040, 1020], "Power": 1573}, {"Stats": [5479, 1484, 1566, 1040, 1020], "Power": 2687}, {"Stats": [5479, 1484, 530, 2535, 1020], "Power": 2022}, {"Stats": [5479, 1484, 1566, 2535, 1020], "Power": 3136}, {"Stats": [5479, 1484, 530, 1040, 1617], "Power": 1633}, {"Stats": [5479, 1484, 1566, 1040, 1617], "Power": 2747}, {"Stats": [5479, 1484, 530, 2535, 1617], "Power": 2082}, {"Stats": [5479, 1484, 1566, 2535, 1617], "Power": 3195}], [{"Stats": [2245, 1573, 642, 1206, 1040], "Power": 1407}, {"Stats": [2245, 1573, 1678, 1206, 1040], "Power": 2521}, {"Stats": [2245, 1573, 642, 2701, 1040], "Power": 1855}, {"Stats": [2245, 1573, 1678, 2701, 1040], "Power": 2969}, {"Stats": [2245, 1573, 642, 1206, 1637], "Power": 1467}, {"Stats": [2245, 1573, 1678, 1206, 1637], "Power": 2580}, {"Stats": [2245, 1573, 642, 2701, 1637], "Power": 1915}, {"Stats": [2245, 1573, 1678, 2701, 1637], "Power": 3029}, {"Stats": [5869, 1573, 642, 1206, 1040], "Power": 1787}, {"Stats": [5869, 1573, 1678, 1206, 1040], "Power": 2901}, {"Stats": [5869, 1573, 642, 2701, 1040], "Power": 2236}, {"Stats": [5869, 1573, 1678, 2701, 1040], "Power": 3350}, {"Stats": [5869, 1573, 642, 1206, 1637], "Power": 1847}, {"Stats": [5869, 1573, 1678, 1206, 1637], "Power": 2961}, {"Stats": [5869, 1573, 642, 2701, 1637], "Power": 2296}, {"Stats": [5869, 1573, 1678, 2701, 1637], "Power": 3409}], [{"Stats": [3030, 1762, 866, 1520, 1082], "Power": 1830}, {"Stats": [3030, 1762, 1902, 1520, 1082], "Power": 2944}, {"Stats": [3030, 1762, 866, 3015, 1082], "Power": 2279}, {"Stats": [3030, 1762, 1902, 3015, 1082], "Power": 3393}, {"Stats": [3030, 1762, 866, 1520, 1679], "Power": 1890}, {"Stats": [3030, 1762, 1902, 1520, 1679], "Power": 3004}, {"Stats": [3030, 1762, 866, 3015, 1679], "Power": 2339}, {"Stats": [3030, 1762, 1902, 3015, 1679], "Power": 3452}, {"Stats": [6654, 1762, 866, 1520, 1082], "Power": 2211}, {"Stats": [6654, 1762, 1902, 1520, 1082], "Power": 3325}, {"Stats": [6654, 1762, 866, 3015, 1082], "Power": 2659}, {"Stats": [6654, 1762, 1902, 3015, 1082], "Power": 3773}, {"Stats": [6654, 1762, 866, 1520, 1679], "Power": 2271}, {"Stats": [6654, 1762, 1902, 1520, 1679], "Power": 3384}, {"Stats": [6654, 1762, 866, 3015, 1679], "Power": 2719}, {"Stats": [6654, 1762, 1902, 3015, 1679], "Power": 3833}], [{"Stats": [3666, 1868, 1048, 1763, 1104], "Power": 2169}, {"Stats": [3666, 1868, 2084, 1763, 1104], "Power": 3283}, {"Stats": [3666, 1868, 1048, 3258, 1104], "Power": 2618}, {"Stats": [3666, 1868, 2084, 3258, 1104], "Power": 3731}, {"Stats": [3666, 1868, 1048, 1763, 1701], "Power": 2229}, {"Stats": [3666, 1868, 2084, 1763, 1701], "Power": 3342}, {"Stats": [3666, 1868, 1048, 3258, 1701], "Power": 2677}, {"Stats": [3666, 1868, 2084, 3258, 1701], "Power": 3791}, {"Stats": [7290, 1868, 1048, 1763, 1104], "Power": 2550}, {"Stats": [7290, 1868, 2084, 1763, 1104], "Power": 3663}, {"Stats": [7290, 1868, 1048, 3258, 1104], "Power": 2998}, {"Stats": [7290, 1868, 2084, 3258, 1104], "Power": 4112}, {"Stats": [7290, 1868, 1048, 1763, 1701], "Power": 2609}, {"Stats": [7290, 1868, 2084, 1763, 1701], "Power": 3723}, {"Stats": [7290, 1868, 1048, 3258, 1701], "Power": 3058}, {"Stats": [7290, 1868, 2084, 3258, 1701], "Power": 4171}], [{"Stats": [4436, 1980, 1268, 2045, 1126], "Power": 2574}, {"Stats": [4436, 1980, 2304, 2045, 1126], "Power": 3688}, {"Stats": [4436, 1980, 1268, 3540, 1126], "Power": 3023}, {"Stats": [4436, 1980, 2304, 3540, 1126], "Power": 4136}, {"Stats": [4436, 1980, 1268, 2045, 1723], "Power": 2634}, {"Stats": [4436, 1980, 2304, 2045, 1723], "Power": 3748}, {"Stats": [4436, 1980, 1268, 3540, 1723], "Power": 3082}, {"Stats": [4436, 1980, 2304, 3540, 1723], "Power": 4196}, {"Stats": [8060, 1980, 1268, 2045, 1126], "Power": 2955}, {"Stats": [8060, 1980, 2304, 2045, 1126], "Power": 4069}, {"Stats": [8060, 1980, 1268, 3540, 1126], "Power": 3403}, {"Stats": [8060, 1980, 2304, 3540, 1126], "Power": 4517}, {"Stats": [8060, 1980, 1268, 2045, 1723], "Power": 3015}, {"Stats": [8060, 1980, 2304, 2045, 1723], "Power": 4128}, {"Stats": [8060, 1980, 1268, 3540, 1723], "Power": 3463}, {"Stats": [8060, 1980, 2304, 3540, 1723], "Power": 4577}]], "EnemyPower": {"1-10": 3846, "1-4": 1095, "1-5": 1543, "1-6": 1569, "1-7": 1782, "1-8": 1822, "1-9": 3409}}, "need": [50, 150, 400, 600, 900, 1500], "hourly": 600};
const gateFiles=[["gate-0.js", "sha256-aiZ9gsDWj63qAzo8Tu29OkRFmoAByTOWfyza0AqE1ug="], ["gate-1.js", "sha256-Wksd9HH7YCTzqJmAIYofxnSUJmVqqTJ9qlXf9KmpxfM="]];
