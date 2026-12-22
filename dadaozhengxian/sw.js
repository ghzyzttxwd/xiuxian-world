// Replaced by tools/build_pwa.py. Never claim URLs or touch caches of sibling games.
const release = "b9c4fdef79a2cef3";
const files = {
  "OFL.txt": "sha256-VBB1OeQVzCHZd1K3sXOMPRUkUYY/ZeLE5RVW086rGrk=",
  "app.webmanifest": "sha256-B+ZqLM7wS4lAysaQECWzzWV7JrmzLpdw0QGZU1SpyK4=",
  "archive.webp": "sha256-hVu1edxdXNZ2zBhb+6ECPvy7hIzZFn8eIxBHHtPB3XY=",
  "arrival-light.webm": "sha256-eiUT1El716ukSE9gjvhup1u67W2Y1KYLK3Cjl7P3gkE=",
  "arts.webp": "sha256-FZRXTUkvcxCxFx8c/kjRvWLZmmk/EUd0W8Nrgnl+hWI=",
  "bai.webp": "sha256-/3EMhUZp+a8ydxaJHqlucGh/QtOWC5v27a8z+0OhGGE=",
  "brush.woff": "sha256-5n8kIQigxJnJKT2m6hkqk+jieAn6jqt+VaAkNhOoQuY=",
  "chi.webp": "sha256-zFVqKI1zMAiRFpeiyLhWL48B8iDN35Dsp6h6FW3+NH8=",
  "disciples.webp": "sha256-GfF7rbU1/pJ3MTEBmcx55f16Ke6+YY2MQN4aMznE2Ss=",
  "engine-21422851760b62d9.bin": "sha256-IUIoUXYLYtkepKmNQwJyWHr/OO+8AY69phGefKUFlxI=",
  "engine-b4c604e055ee9042.bin": "sha256-tMYE4FXukELlixAFo4GoxmqE6GUw5HJULmcwuSu2m6Q=",
  "engine-f39d3f6ca52ac136.bin": "sha256-850/bKUqwTYEHOuO/c1WdA5zmPiPiwmCyqGNXYBjsEk=",
  "fittings.webp": "sha256-xzg1u6lynFnd2jcMathLpdKGRdTRipNQfh5ZbnUEv4I=",
  "icon-192.png": "sha256-SRFjFwvUp78JxxcXV/xAGJVqy+46GD/KYqcdzMwsJDY=",
  "icon-512.png": "sha256-XKRM5CMecJHG4fqpPjT608y/mSIsQzYtsZmVtkgrbaM=",
  "jade.webp": "sha256-//es99HUIS6VQJ1Rxd+MFFjmSDdV2hXS4Hgtxn2+RfI=",
  "mist.webp": "sha256-0QEQESwze+Uo7KWMsfVC0WfCP3YYQgk6kJ1VcKko03I=",
  "panorama.webp": "sha256-ZdBMtKD4uNOr+uLSG6+CgF9Mn7hJ8eG/VvSgXd9B3gE=",
  "qing.webp": "sha256-Syg6ZIQ1c2BW/xCMErKf7nbiZcdVo0YgO5qTdOtJzI4=",
  "rivals.webp": "sha256-Hj9G9n0ScH/zNACKVhO9MVwKRM3QP1K3o1l4jkYsdbg=",
  "seasons.webp": "sha256-ZnC1sKCrXzcp6di8TcVhDz5bLhDtnFZTuNj++2vvvZU=",
  "six.webp": "sha256-TM5aJY7tnscCyc4MffSkhVopZtYyQdvQZ/alDGHEf78=",
  "spells.webp": "sha256-C4+JmTP+v8Wb27pZMH/B+LdRDj73eK7RdB8wEnHyH+8=",
  "summit.webp": "sha256-t16VmnzenOTFj+V6ChRolbQIGz5ulGg1Tu/nsjwrrVA=",
  "index.html": "sha256-2i97LbsQ3f2xGR0p/iXUj5tkvJMuyqn1u67E1TTM4VY=",
  "city.html": "sha256-ui/GydO2GK5drn0j/Lu0tNgKw020I1Zov+rcd/uqQMg="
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
