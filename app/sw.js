/* Atomic, cache-first offline package. A failed install cannot claim the guides are downloaded. */
var VERSION='ea-offline-v7',MARKER='__ea_complete__';
var SHELL=['./','index.html','styles.css','md.js','app.js','native.js','ui.js','offline.js','readiness-core.js',
 'design/tokens.css','design/components.css','design/icons.js','design/fonts/Inter-Variable.ttf',
 'screens/log-store.js','screens/tools.js','screens/medid.js','screens/fall.js','screens/readiness.js',
 'i18n/i18n.js','i18n/en.js','i18n/de.js','i18n/readiness.js','data/countries.js','manifest.webmanifest',
 'icons/icon.svg','icons/icon-192.png','icons/icon-512.png','icons/maskable-512.png',
 'tools/index.html','tools/tools.css','tools/tools-data.js','tools/tools.js','tools/tools-v2.js','tools/tools-i18n.js','tools/i18n/de.js',
 'aid/index.html','aid/aid.css','aid/aid.js','aid/flows-medical.js','aid/flows-medical-2.js','aid/flows-survival.js','aid/flows-urgent.js',
 'aid/img/cpr-adult.svg','aid/img/cpr-child.svg','aid/img/cpr-baby.svg','aid/img/press-wound.svg','aid/img/tourniquet.svg','aid/img/back-blows.svg','aid/img/abdominal-thrusts.svg','aid/img/baby-back-blows.svg','aid/img/baby-chest-thrusts.svg','../content/index.json','../content/bundle.js'];
function absolute(u){return new URL(u,self.registration.scope).href;}
function status(){return caches.open(VERSION).then(function(c){return c.match(absolute(MARKER)).then(function(r){if(!r)return false;return r.json().then(function(m){return Promise.all(m.urls.map(function(u){return c.match(u);})).then(function(items){return items.every(Boolean);});});});});}
self.addEventListener('install',function(e){e.waitUntil((async function(){
 var index=await fetch(absolute('../content/index.json'),{cache:'no-store'});if(!index.ok)throw Error('Missing content index');var data=await index.json();
 var urls=SHELL.concat((data.pages||[]).map(function(p){return '../content/'+p.file;}),(data.assets||[]).map(function(p){return '../content/'+p;})).map(absolute);
 var responses=[];for(var i=0;i<urls.length;i++){var r=await fetch(urls[i],{cache:'no-store'});if(!r.ok)throw Error('Missing offline file');responses.push(r);}
 var cache=await caches.open(VERSION);for(var n=0;n<urls.length;n++)await cache.put(urls[n],responses[n]);
 await cache.put(absolute(MARKER),new Response(JSON.stringify({urls:urls,completed:new Date().toISOString()}),{headers:{'Content-Type':'application/json'}}));
 // No skipWaiting: updating must not interrupt a first-aid/CPR session.
})());});
self.addEventListener('activate',function(e){e.waitUntil(status().then(function(ok){if(!ok)throw Error('Incomplete offline package');return caches.keys();}).then(function(keys){return Promise.all(keys.filter(function(k){return /^ea-(offline-|v)/.test(k)&&k!==VERSION;}).map(function(k){return caches.delete(k);}));}).then(function(){return self.clients.claim();}));});
self.addEventListener('message',function(e){if(e.data&&e.data.type==='STATUS')e.waitUntil(status().then(function(ready){if(e.source)e.source.postMessage({type:'OFFLINE_STATUS',ready:ready,version:VERSION});}));});
self.addEventListener('fetch',function(e){if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;e.respondWith(caches.open(VERSION).then(function(c){return c.match(e.request,{ignoreSearch:true}).then(function(hit){return hit||fetch(e.request).catch(function(){return new Response('Offline file unavailable. Return to Emergency Guide or use your phone’s emergency dialer.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});});});}));});
