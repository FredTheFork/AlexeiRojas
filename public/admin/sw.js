const CACHE='rojas-shell-v11';
const SHELL=['/admin/','/admin/index.html','/admin/style.css','/admin/app.js','/admin/assets/body.ttf','/admin/assets/body-semibold.ttf','/admin/assets/body-bold.ttf','/admin/assets/display.ttf','/admin/assets/number.ttf','/admin/assets/icon-192.png','/admin/assets/icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL))));
self.addEventListener('message',e=>{if(e.data?.type==='ACTIVATE_UPDATE')self.skipWaiting();});
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('rojas-shell-')&&k!==CACHE)await caches.delete(k);await self.clients.claim();})()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);if(u.origin!==self.location.origin||!u.pathname.startsWith('/admin/')||e.request.method!=='GET')return;
 if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.match('/admin/')));return;}
 if(SHELL.includes(u.pathname))e.respondWith(caches.match(e.request).then(c=>c||fetch(e.request)));
 // API responses, names, messages, notes and credentials are never cached.
});
const adminWindows=()=>clients.matchAll({type:'window',includeUncontrolled:true}).then(ws=>ws.filter(w=>new URL(w.url).pathname.startsWith('/admin/')));
self.addEventListener('push',e=>e.waitUntil((async()=>{
 let data={};try{data=e.data?.json()||{};}catch{}
 const url=typeof data.url==='string'&&data.url.startsWith('/admin/')?data.url:'/admin/';
 const match=url.match(/[?&]enquiry=([^&#]+)/),enquiryId=match?decodeURIComponent(match[1]):null;
 const title=data.title||'Rojas Admin',body=data.body||'Open your private office for an update.';
 try{await self.registration.showNotification(title,{body,icon:'/admin/assets/icon-192.png',badge:'/admin/assets/icon-192.png',tag:data.tag||data.id||'rojas-update',renotify:false,data:{url,enquiryId}});}catch{}
 for(const w of await adminWindows())w.postMessage({type:'PUSH',title,body,enquiryId,url});
 try{const r=await fetch('/api/admin/badge',{cache:'no-store'});if(r.ok){const {unread}=await r.json();if(self.navigator.setAppBadge)await self.navigator.setAppBadge(unread);}}catch{}
})()));
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil((async()=>{
 const data=e.notification.data||{},url=new URL(data.url||'/admin/',self.location.origin);
 if(url.origin!==self.location.origin||!url.pathname.startsWith('/admin/'))return;
 const windows=await adminWindows();
 if(windows.length){const w=windows[0];w.postMessage({type:'OPEN_ENQUIRY',enquiryId:data.enquiryId||null,url:url.pathname+url.search});await w.focus().catch(()=>{});return;}
 await clients.openWindow(url.href);
})());});
