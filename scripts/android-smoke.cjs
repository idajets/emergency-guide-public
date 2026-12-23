'use strict';
const {AndroidPage}=require('./android-cdp.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),{execFileSync}=require('node:child_process');
const adb=(...args)=>execFileSync('adb',args,{encoding:'utf8',timeout:25000});
async function tapText(text){for(let i=0;i<8;i++){try{adb('shell','uiautomator','dump','/sdcard/emergency-ui.xml');const xml=adb('shell','cat','/sdcard/emergency-ui.xml');fs.writeFileSync('qa/artifacts/android-ui-latest.xml',xml);for(const node of xml.match(/<node\b[^>]*>/g)||[]){const t=(node.match(/\btext="([^"]*)"/)||[])[1],desc=(node.match(/content-desc="([^"]*)"/)||[])[1];if(t?.toLowerCase()===text.toLowerCase()||desc?.toLowerCase()===text.toLowerCase()){const v=node.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);if(v){adb('shell','input','tap',String(Math.round((+v[1]+ +v[3])/2)),String(Math.round((+v[2]+ +v[4])/2)));return;}}}}catch(_){}await new Promise(r=>setTimeout(r,700));}throw Error('Android document picker did not expose '+text);}
(async()=>{
 fs.mkdirSync('qa/artifacts',{recursive:true});const p=await AndroidPage.connect(),checks=[];
 const main='file:///android_asset/app/index.html';
 try{
 await p.waitForFunction(()=>document.readyState==='complete'&&window.EAApp&&window.EAReadiness);
 assert.equal(await p.url(),main);assert.equal(await p.evaluate(()=>EAOffline.state.source),'apk');assert.equal(await p.evaluate(()=>EAOffline.state.ready),true);assert.equal(await p.evaluate(()=>JSON.parse(AndroidBridge.info()).preview),true);checks.push('Bundled offline preview launches with honest capability state');
 await p.evaluate(()=>{localStorage.setItem('ea.country','"GB"');location.hash='#/plan';});await p.waitForSelector('#hub-plan');
 await p.evaluate(()=>{document.querySelector('[name=meeting]').value='Native test meeting';document.querySelector('[name=name0]').value='Test contact';document.querySelector('[name=phone0]').value='+49 30 12345';document.getElementById('hub-plan').requestSubmit();});
 assert.equal(await p.evaluate(()=>EAReadiness.load().plan.meeting),'Native test meeting');checks.push('Actual Android WebView persists a validated local plan');
 await p.evaluate(()=>{window.__backupExport=null;EANative.exportBackup(EAReadiness.exportBackup()).then(v=>window.__backupExport=v);return true;});
 await tapText('Save');await p.waitForFunction(()=>window.__backupExport!==null);assert.equal(await p.evaluate(()=>window.__backupExport),true);
 const backup=adb('shell','cat','/sdcard/Download/Emergency-Guide-backup.json');assert.equal(JSON.parse(backup).readiness.plan.meeting,'Native test meeting');checks.push('Native Android Save As writes an actual parseable private backup');
 await p.evaluate(()=>{const s=EAReadiness.load();s.plan.meeting='Changed';EAReadiness.save(s);});
 await p.click('#hub-import');
 await tapText('Emergency-Guide-backup.json');await p.waitForFunction(()=>!!document.querySelector('[role=dialog]')||!document.querySelector('[data-hub-error]').hidden);
 const importError=await p.evaluate(()=>document.querySelector('[data-hub-error]').hidden?'':document.querySelector('[data-hub-error]').textContent);assert.equal(importError,'');
 await p.evaluate(()=>{[...document.querySelectorAll('[role=dialog] button')].find(b=>b.textContent==='Restore').click();});
 await p.waitForFunction(()=>document.querySelector('[name=meeting]')?.value==='Native test meeting');checks.push('Native document picker reads and explicitly restores the saved backup');
 assert.equal(await p.evaluate(()=>AndroidBridge.dial('*123#')),false);checks.push('Native dial bridge rejects USSD/control strings without placing calls');
 await p.evaluate(()=>{location.hash='#/map';});await p.waitForSelector('#hub-gps');
 adb('shell','cmd','location','set-location-enabled','true');
 adb('shell','pm','grant','de.sara.emergencyguide.preview','android.permission.ACCESS_COARSE_LOCATION');adb('shell','pm','grant','de.sara.emergencyguide.preview','android.permission.ACCESS_FINE_LOCATION');
 await p.evaluate(()=>document.getElementById('hub-gps').click());
 for(let i=0;i<15;i++){adb('emu','geo','fix','13.405','52.52');await new Promise(r=>setTimeout(r,1000));if(await p.evaluate(()=>(()=>{const a=document.getElementById('hub-coordinates').textContent.split(',').map(Number);return a.length===2&&Math.abs(a[0]-52.52)<0.0001&&Math.abs(a[1]-13.405)<0.0001;})()))break;}
 fs.writeFileSync('qa/artifacts/android-location.json',JSON.stringify(await p.evaluate(()=>({status:EANative.locationStatus(),last:EANative.lastLocation(),now:Date.now(),coordinates:document.getElementById('hub-coordinates').textContent})),null,2));
 fs.writeFileSync('qa/artifacts/android-location-service.txt',adb('shell','dumpsys','location'));
 const displayed=await p.evaluate(()=>document.getElementById('hub-coordinates').textContent.split(',').map(Number));assert.equal(displayed.length,2);assert.ok(displayed.every(Number.isFinite));assert.ok(await p.evaluate(a=>EAReadiness.distance({lat:a[0],lon:a[1]},{lat:52.52,lon:13.405})<20,displayed),'Native displayed fix must be within 20 m of the emulator fixture');
 assert.match(await p.evaluate(()=>document.getElementById('hub-accuracy').textContent),/m|unknown/);checks.push('Android LocationManager presents a real emulator location fixture and accuracy');
 await p.goto('file:///android_asset/app/aid/index.html#/flow/bleeding/tourniquet');await p.waitForSelector('#record-tourniquet');
 await p.evaluate(()=>EALog.clear());await p.goto(main);await p.goto('file:///android_asset/app/aid/index.html#/flow/bleeding/tourniquet');
 assert.equal(await p.evaluate(()=>EALog.load().entries.length),0);assert.equal(await p.evaluate(()=>document.querySelector('.a-call').dataset.dial),'999');await p.evaluate(()=>document.getElementById('record-tourniquet').click());assert.equal(await p.evaluate(()=>EALog.load().entries.length),1);await p.goto(main);assert.equal(await p.evaluate(()=>EALog.load().entries.filter(e=>e.type==='tourniquet').length),1);checks.push('Country-correct first aid logs confirmed treatment in the same store used by Home');
 await p.goto('file:///android_asset/app/aid/index.html#/cpr/child');await p.waitForSelector('#cpr-ratio');assert.equal(await p.evaluate(()=>document.getElementById('cpr-ratio').textContent),'30:2');await p.evaluate(()=>document.getElementById('cpr-go').click());await p.waitForFunction(()=>document.getElementById('cpr-time').textContent.includes('0:01'));await p.evaluate(()=>document.getElementById('cpr-stop').click());checks.push('Paediatric CPR defaults and rhythm timer work in native WebView');
 await p.goto(main);await p.evaluate(()=>location.href='file:///sdcard/evil.html');await new Promise(r=>setTimeout(r,500));assert.equal(await p.url(),main);await p.evaluate(()=>location.href='https://example.com');await new Promise(r=>setTimeout(r,500));assert.equal(await p.url(),main);checks.push('External/private file navigation stays blocked');
 await p.screenshot('qa/artifacts/android-home.png');
 fs.writeFileSync('qa/artifacts/android-device.png',execFileSync('adb',['exec-out','screencap','-p']));
 fs.writeFileSync('qa/artifacts/android-smoke.json',JSON.stringify({passed:true,checks,location:'Emulator fixture only; no real calls/messages/health measurements'},null,2));console.log('Emergency Android smoke:',checks.length,'checks passed');
 }catch(e){fs.writeFileSync('qa/artifacts/android-failure.json',JSON.stringify({error:e.message,completed:checks},null,2));try{fs.writeFileSync('qa/artifacts/android-device.png',execFileSync('adb',['exec-out','screencap','-p']));fs.writeFileSync('qa/artifacts/android-activities.txt',adb('shell','dumpsys','activity','activities'));fs.writeFileSync('qa/artifacts/android-runtime-errors.txt',adb('logcat','-d','-s','AndroidRuntime:E'));}catch(_){}throw e;}finally{p.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
