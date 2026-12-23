/* Readiness is reported only after a complete versioned offline cache is verified. */
(function(){
 'use strict';var native=window.EANative&&EANative.isAndroid,reg=null;
 var state={ready:!!native,source:native?'apk':'browser',error:''};
 function publish(next){var changed=JSON.stringify(state)!==JSON.stringify(next);state=next;api.state=state;if(changed)window.dispatchEvent(new Event('ea-offline-state'));}
 function request(){if(navigator.serviceWorker.controller)navigator.serviceWorker.controller.postMessage({type:'STATUS'});}
 var api={state:state,refresh:function(){if(!reg)return Promise.reject(Error('Offline worker is not ready yet.'));return reg.update().then(request);}};window.EAOffline=api;
 if(native||location.protocol==='file:'||!('serviceWorker'in navigator))return;
 var src=document.currentScript.src,url=new URL('sw.js',src).href;
 navigator.serviceWorker.addEventListener('message',function(e){if(e.data&&e.data.type==='OFFLINE_STATUS')publish({ready:e.data.ready===true,source:'browser',error:e.data.error||''});});
 navigator.serviceWorker.addEventListener('controllerchange',request);
 navigator.serviceWorker.register(url).then(function(r){reg=r;return navigator.serviceWorker.ready;}).then(request).catch(function(){publish({ready:false,source:'browser',error:'Offline files could not be downloaded.'});});
 document.addEventListener('visibilitychange',function(){if(!document.hidden)request();});
})();
