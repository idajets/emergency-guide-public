#!/usr/bin/env python3
import hashlib,json,os,pathlib,re,subprocess,sys,zipfile
apk=pathlib.Path(sys.argv[1]);sdk=pathlib.Path(os.environ.get('ANDROID_SDK_ROOT') or os.environ['ANDROID_HOME']);bt=sdk/'build-tools'/os.environ.get('EMERGENCY_BUILD_TOOLS','35.0.0')
subprocess.run([str(bt/'apksigner'),'verify',str(apk)],check=True)
badging=subprocess.check_output([str(bt/'aapt'),'dump','badging',str(apk)],text=True)
permissions=subprocess.check_output([str(bt/'aapt'),'dump','permissions',str(apk)],text=True)
for forbidden in ['android.permission.INTERNET','android.permission.CALL_PHONE','android.permission.SEND_SMS','android.permission.READ_CONTACTS']:assert forbidden not in permissions,forbidden
assert "versionName='0.6.0'" in badging
assert "name='de.sara.emergencyguide.preview'" in badging
assert "targetSdkVersion:'35'" in badging
root=pathlib.Path(__file__).resolve().parents[1];excluded={'sw.js','native-test.html','design/preview.html'};matched=0
with zipfile.ZipFile(apk) as z:
 assert z.testzip() is None
 for p in (root/'app').rglob('*'):
  if not p.is_file() or p.relative_to(root/'app').as_posix() in excluded:continue
  assert z.read('assets/app/'+p.relative_to(root/'app').as_posix())==p.read_bytes(),str(p);matched+=1
 for name in ['bundle.js','index.json']:assert z.read('assets/content/'+name)==(root/'content'/name).read_bytes()
result={'filename':apk.name,'bytes':apk.stat().st_size,'sha256':hashlib.sha256(apk.read_bytes()).hexdigest(),'version':'0.6.0','versionCode':6,'package':'de.sara.emergencyguide.preview','matched_app_assets':matched,'guides':len(json.loads((root/'content/index.json').read_text())['pages']),'internet_permission':False,'automatic_call_sms_permissions':False}
result['source_sha']=subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip()
print(json.dumps(result,indent=2));(apk.parent/'apk-metadata.json').write_text(json.dumps(result,indent=2)+'\n')
