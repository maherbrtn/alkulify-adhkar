// يفتح آخر نسخة إن وُجد اتصال، وإلا فالمحفوظة في الهاتف
const V='__V__',C='adhkari-'+V,FILES=__FILES__;
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('adhkari-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  if(r.mode!=='navigate')return e.respondWith(caches.match(r).then(m=>m||fetch(r)));
  const net=fetch('./',{cache:'no-cache'}).then(async s=>{if(!s.ok)throw 0;await(await caches.open(C)).put('./',s.clone());return s});
  e.waitUntil(net.catch(()=>{}));
  e.respondWith((async()=>{const old=await caches.match('./');if(!old)return net;
    return Promise.race([net.catch(()=>old),new Promise(d=>setTimeout(()=>d(old),2500))])})());
});
