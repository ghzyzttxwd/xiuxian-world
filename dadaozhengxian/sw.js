// Replaced by tools/build_pwa.py. Never claim URLs or touch caches of sibling games.
const release = "9f13d76711fb8584";
const files = {
  "OFL.txt": "sha256-VBB1OeQVzCHZd1K3sXOMPRUkUYY/ZeLE5RVW086rGrk=",
  "app.webmanifest": "sha256-B+ZqLM7wS4lAysaQECWzzWV7JrmzLpdw0QGZU1SpyK4=",
  "archive.webp": "sha256-hVu1edxdXNZ2zBhb+6ECPvy7hIzZFn8eIxBHHtPB3XY=",
  "armor7.webp": "sha256-OeOpzvpEUKOBKVRxXo/LwkXTa9EMhiVMMEY2q9dGTGk=",
  "arrival-light.webm": "sha256-eiUT1El716ukSE9gjvhup1u67W2Y1KYLK3Cjl7P3gkE=",
  "atlas-m1.webp": "sha256-Q4mMBwimr88iN+jFAZkq+V/gb1gEZAjM98m3/H8qTZk=",
  "atlas-m2.webp": "sha256-nHGyfGUICYvEXU9EBh6O2zVsEiNNNbBPfygCwFzAXA4=",
  "atlas-m3.webp": "sha256-jc0rCBdAcgYq6o2rOjRjfefVLFcoarSd261gj9Z1XnQ=",
  "atlas-m4.webp": "sha256-z6j7HUMoYBc+KTsWKtuDGF/lo+QEXhd3rjKnXWKLMg0=",
  "atlas-m5.webp": "sha256-INSqFjfsX8CcrFaiRv/827SRt9XAzZMiurN6DnPdC3I=",
  "atlas-m6.webp": "sha256-or7en6E5XtbSo8V8JW38nWo3kfI+IKa2svzSnzJ4jHg=",
  "atlas-p1.webp": "sha256-afbLjJW8gEmYqdpy24M+V6Mj46j/rf5HbSBPwXAqkOg=",
  "atlas-p2.webp": "sha256-s78gL3MpQaw/9ugwXuoWfY1C9jlqGx8626YDUIAzP4c=",
  "atlas-p3.webp": "sha256-Ce9STcjB2cDAfW3XZ6PTAHGqoKL919S1LwYJlDihZ6w=",
  "atlas-p4.webp": "sha256-BtvfwWN2erm9GEFsdE9Gb2+eElZFfENW9TIPskqTaAk=",
  "atlas-p5.webp": "sha256-of8J/iGVF3ZZHqw0jwlsmI3zOzIx6FNu/WkGB767rHE=",
  "bai.webp": "sha256-/3EMhUZp+a8ydxaJHqlucGh/QtOWC5v27a8z+0OhGGE=",
  "bodies.webp": "sha256-Vt1v5XH0BwRzhJTdpqtlunyGc6f61g2QX2ZbfXNxjhM=",
  "book.html": "sha256-A2VTvTiTTomPttmz6QBTQg+UrvzO/fNmcIK3/YE2LDI=",
  "breath.webp": "sha256-TFbb5crlURGjoqs3nT3KD/MUxib1+MXOAHBLvG2m7kA=",
  "brush.woff": "sha256-5n8kIQigxJnJKT2m6hkqk+jieAn6jqt+VaAkNhOoQuY=",
  "city.html": "sha256-kvyXKyt1dTnVEbI43rl9Bgs7GzSLjvGmL+DLqUA6lEc=",
  "disciples.webp": "sha256-GfF7rbU1/pJ3MTEBmcx55f16Ke6+YY2MQN4aMznE2Ss=",
  "earth.webp": "sha256-58tVthYCP587iUBBwuKj6VloHSszq/JCO0MHAS0LtFk=",
  "figure-a.webp": "sha256-/65IclZx79FAPredR/RwIc/+Yy0Wz8wgn6+t7y8v2IA=",
  "figure-b.webp": "sha256-qJSnJeIeMD8ktVgahK0AzbgddPvwJw4GyoB2sDXwP9Q=",
  "figure-c.webp": "sha256-+x4gKBNevANws0DuGedMCSZ6z94fQVy7mF9oxOBKGa4=",
  "figure-d.webp": "sha256-yQbn3obxeg4CzDtdgcXk9bQqzHi8v0d2eescFx7xBoQ=",
  "figure-e.webp": "sha256-gCV6hLV7yjV9fCWZLV3CpAo9/bTIgeDLvp/l8H9to+I=",
  "figure-f.webp": "sha256-bXFCodjKH2Vl6LNC9ksZuUFr5ZcUjqCfOG10gEWikyI=",
  "figure-g.webp": "sha256-ckwHmvQkuJUCSxyZZnolGW2XDDCUPpThijp+9+Ijv8Y=",
  "figure-h.webp": "sha256-viE2KyqxLuwCiJr4CQgb/NVCVYLt5PczRbm41QB+2HI=",
  "figure-i.webp": "sha256-l5pS+lbXVwZVuG4A+FGpK59CQ/FXns/3sSnA+QTApkw=",
  "figure-j.webp": "sha256-EnnB/NZLHEdK+4RXOqSzyMAnjxpO0imRhlASixpr3Pc=",
  "figure-k.webp": "sha256-Gy9CNdLx48p5ZVGJHqeI9mBjMHxZWzib/tnbHRhNzys=",
  "figure-l.webp": "sha256-rU+BscQxDQpMOTNZj0lSHs3EUAhpoEjsuSx2bMGKids=",
  "figure-m.webp": "sha256-v28Ii6udcMGFT3ggrbWGlZn3Dyri7zcU/kyHPnHfmIc=",
  "figure-n.webp": "sha256-uyxE9Ni8hQm7EX4dr+RKQ1ajN9rcFsSE7pFnI1e0H8o=",
  "figure-o.webp": "sha256-PyYIPBuWzEF6pccSxOd6M4v3T8Yi0+Lai+sRVhuJCzI=",
  "figure-p.webp": "sha256-0yPY6BT8UqtIFEg5R+MJSHsf0EbN31TLU94uAqlYkhg=",
  "figure-q.webp": "sha256-hcbwjTCBIDFYtaAqSfmaLKVpHwMzYHElrEc0mnyVX40=",
  "figure-r.webp": "sha256-a9QlWFUkarVbHifF08Bt2knTwf7tQyZwOqFusRuKjW8=",
  "fittings.webp": "sha256-xzg1u6lynFnd2jcMathLpdKGRdTRipNQfh5ZbnUEv4I=",
  "foundation.webp": "sha256-9miF7AK/I9kRx+VR1J4z0hQdRCZXO+Zdah43fTGE+UQ=",
  "frames.webp": "sha256-DBIky78gEYP6b7k3oFs0rwXcOsk8t/Xp3RdnGBE+wtI=",
  "gate-0.js": "sha256-RH69iT+toTEJQt1wg0X65r+utbru9JTPUgak8kV8INk=",
  "gate-1.js": "sha256-1//jcL7mFM9j80xr0HTqOgweOiVc/dUXXBkE891reh4=",
  "gate-2.js": "sha256-SO7B7xcoZOIozrvyimLMRmS4i9ytQv5L5sWZkPx1lXw=",
  "gate.js": "sha256-qOs5W11xKjVRD5i1vhNpEFXvK3j2WlrJugs+ZHdD2do=",
  "great.webp": "sha256-blo3A3k/LbWNop9BW4DDRFu8t6CB6kRDowwc9n5ckx4=",
  "great0.webp": "sha256-FAUQMQfb8OBe3f8zLneDdSV+6vRdEN0M3u67j3ndWwo=",
  "great2.webp": "sha256-tjSa590C8+bKZqZPSP88CqIl7vimg+mkxmhKGVy9sto=",
  "guide.webp": "sha256-UksQWaETWx4OeYu02cMBH1tmJDtU8odWskGe0G4r2D8=",
  "heaven.webp": "sha256-HyMmgzDE+ZBzQ7eqdrIZOb0cNQabtUQhHElxzTuUYS0=",
  "heirlooms.webp": "sha256-YBXwU2PkGIXcEXm0L0Lx8VWwS+Oim4XtcEo6BnI60Lo=",
  "icon-192.png": "sha256-SRFjFwvUp78JxxcXV/xAGJVqy+46GD/KYqcdzMwsJDY=",
  "icon-512.png": "sha256-XKRM5CMecJHG4fqpPjT608y/mSIsQzYtsZmVtkgrbaM=",
  "immortal.webp": "sha256-lKKxgFNCJO4D1/c4eGdSeY+Wd78HUHaHADKVjJ2JDnI=",
  "ink.woff": "sha256-e+guKEYEbZ80Vf1ea6rg1ibKs0h5i58htURWEnCvT+A=",
  "jade.webp": "sha256-8ac8LCy/KhrPv9MGpUeaqghzvqe73QA++M5tHShpc3I=",
  "kaitian.webp": "sha256-7pQdqsVBPNy9ReN+liYl+6ieHRIkgs0fWz5B6fVs+ps=",
  "metal.webp": "sha256-+msOfC8A1XAGSTFM2EB0gjc67oaoo5tp8E2yGr/dtaA=",
  "mist.webp": "sha256-0QEQESwze+Uo7KWMsfVC0WfCP3YYQgk6kJ1VcKko03I=",
  "mysteries.webp": "sha256-IXb+XDQacgpO2MH/k3Zr3ir0zTsDepgDX7rhHseJxlo=",
  "panorama.webp": "sha256-ZdBMtKD4uNOr+uLSG6+CgF9Mn7hJ8eG/VvSgXd9B3gE=",
  "qing.webp": "sha256-Syg6ZIQ1c2BW/xCMErKf7nbiZcdVo0YgO5qTdOtJzI4=",
  "relics.webp": "sha256-1P5N3hzzYKDNCq6GYWdJCg0fg77O4PsLHo1jBI4KJKg=",
  "rivals.webp": "sha256-Hj9G9n0ScH/zNACKVhO9MVwKRM3QP1K3o1l4jkYsdbg=",
  "scriptures.webp": "sha256-++RL3gs/AgNnwsM+FS1OVO3cNzhA2W6fRBg+YPHS16g=",
  "seasons.webp": "sha256-ZnC1sKCrXzcp6di8TcVhDz5bLhDtnFZTuNj++2vvvZU=",
  "spells.webp": "sha256-C4+JmTP+v8Wb27pZMH/B+LdRDj73eK7RdB8wEnHyH+8=",
  "steps.webp": "sha256-H6BdzLgl5Dbx91Vgu/WuUUdUByVSgTYl1+myJPm811o=",
  "summit.webp": "sha256-t16VmnzenOTFj+V6ChRolbQIGz5ulGg1Tu/nsjwrrVA=",
  "upper.webp": "sha256-1Zr+1mS+CYLqEefh1mDsLzl+iHC+h6xBjO/lMrc7JWU=",
  "water.webp": "sha256-+98RAaLMcV+QkHs7Ruk+vY7BKaKW+gHzLGlNejWkFL4=",
  "zixiao.webp": "sha256-iSI5DoenRZViwtw7Rm5inSKuZ64WRtnOQsMzfjHFf6I=",
  "index.html": "sha256-wUfyVoV6ALubsDQsBu58orXbcDG6fF3dGO5XsEK/l3o="
};
const scopeURL = self.registration.scope;
const family = "dadao-offline:" + scopeURL + ":";
const cacheName = family + release;
const urlFor = name => new URL(name, scopeURL).href;
const known = new Set(Object.keys(files).map(urlFor));

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    // addAll commits the batch only when every file is complete and matches.
    await cache.addAll(Object.entries(files).map(([name, integrity]) =>
      new Request(urlFor(name), {cache:"reload", integrity})
    ));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    await self.clients.claim();
    const names = await caches.keys();
    await Promise.all(names.filter(n => n.startsWith(family) && n !== cacheName)
      .map(n => caches.delete(n)));
  })());
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  url.search = "";
  url.hash = "";
  const key = url.href === scopeURL ? urlFor("index.html") : url.href;
  if (!known.has(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const hit = await cache.match(key);
    if (hit) return hit;
    const response = await fetch(key, {cache:"reload", integrity:files[key.slice(scopeURL.length)]});
    if (response.ok) await cache.put(key, response.clone());
    return response;
  })());
});

self.addEventListener("message", event => {
  if (event.data === "version") event.source.postMessage({game:"dadao", release});
});
