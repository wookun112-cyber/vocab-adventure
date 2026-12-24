const CACHE='vocab-adventure-v12-16-100';
const ASSETS=['/','/index.html','/app.css','/app.js','/lib/learning-model.js','/lib/ability-model.js','/lib/daily-practice.js','/lib/authored-policy.js','/lib/sentence-use-template.js','/lib/local-delivery.js','/lib/distractor-variety.js','/lib/study-history.js','/lib/study-rounds.js','/lib/reading-exposure.js','/lib/textbook-contract.js','/lib/textbook-practice.js','/manifest.webmanifest','/version.json','/icon.svg'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)))});
self.addEventListener('activate',e=>{e.waitUntil(Promise.all([caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))),self.clients.claim()]))});
async function networkFirst(request,fallback){
 try{const r=await fetch(request,{cache:'no-store'});if(r&&r.ok){const c=await caches.open(CACHE);c.put(request,r.clone())}return r}
 catch{return (await caches.match(request))||(fallback?await caches.match(fallback):Response.error())}
}
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;const u=new URL(e.request.url);if(u.origin!==location.origin)return;
 const core=ASSETS.includes(u.pathname)||e.request.mode==='navigate';
 if(core){e.respondWith(networkFirst(e.request,e.request.mode==='navigate'?'/index.html':undefined));return}
 e.respondWith(caches.match(e.request).then(cached=>cached||fetch(e.request).then(async r=>{if(r&&r.ok){const c=await caches.open(CACHE);c.put(e.request,r.clone())}return r})));
});
