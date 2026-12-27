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
// التذكير بالصلاة على النبي ﷺ: الإشعار يصل فارغًا، ونصه هنا
self.addEventListener('push',e=>e.waitUntil(self.registration.showNotification('اللهم صلِّ على محمد',{body:'تذكير بالصلاة على النبي ﷺ',icon:'icon2-192.png',tag:'salat',renotify:true,dir:'rtl',lang:'ar'})));
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil((async()=>{const u=new URL('./#salat',self.registration.scope).href,c=(await self.clients.matchAll({type:'window',includeUncontrolled:true})).find(c=>c.url.startsWith(self.registration.scope));
if(c)try{await c.focus();await c.navigate(u);return}catch{}await self.clients.openWindow(u)})())});
