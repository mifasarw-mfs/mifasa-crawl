/* MIFASARW offline: telefone ibika kopi y'ibyo yafunguye, ikabyerekana iyo nta internet. */
const CACHE='mifasarw-v17';
const FILES=['hub.html','videos.html','games.html','lang.js','mifasa-feed.js','studio.html','music.html','quiz.html','files.html','app.html','music.js','crawl-news.json','videos.json'];
self.addEventListener('install',e=>{
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c=>Promise.allSettled(FILES.map(f=>c.add(f)))));
});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
/* Internet mbere (amakuru mashya), kopi yabitswe iyo internet yanze. */
self.addEventListener('fetch',e=>{
  const q=e.request;
  if(q.method!=='GET'||new URL(q.url).origin!==location.origin)return;
  e.respondWith(fetch(q).then(r=>{
    if(r.status===200){const copy=r.clone();e.waitUntil(caches.open(CACHE).then(c=>c.put(q,copy)))}
    return r;
  }).catch(async()=>(await caches.match(q,{ignoreSearch:true}))||Response.error()));
});
