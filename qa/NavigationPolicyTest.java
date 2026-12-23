package de.sara.emergencyguide;
public final class NavigationPolicyTest {
 private static int passed;
 private static void check(boolean ok){if(!ok)throw new AssertionError("Navigation policy assertion "+(passed+1));passed++;}
 public static void main(String[] args){
  for(String p:new String[]{"app/index.html","app/aid/index.html","app/tools/index.html"})check(NavigationPolicy.trustedPage("file:///android_asset/"+p+"#/test"));
  check(NavigationPolicy.trustedPage("https://ea.assets/app/index.html"));
  for(String url:new String[]{"https://example.com/app/index.html","file:///sdcard/evil.html","file:///data/data/de.sara.emergencyguide/files/private.html","file:///android_asset/app/native-test.html","file:///android_asset/app/../app/index.html","file:///android_asset/app/%69ndex.html","content://provider/private","javascript:alert(1)","https://ea.assets.attacker.test/app/index.html","https://user@ea.assets/app/index.html","https://ea.assets:8443/app/index.html"})check(!NavigationPolicy.trustedPage(url));
  check(NavigationPolicy.phone("+49 (30) 12345",false).equals("+493012345"));check(NavigationPolicy.phone("112",false).equals("112"));check(NavigationPolicy.phone("",true).equals(""));
  for(String phone:new String[]{"*123#","911;123","javascript:alert(1)","+1,911"})check(NavigationPolicy.phone(phone,false)==null);
  check(NavigationPolicy.mediaOrigin("file://"));check(!NavigationPolicy.mediaOrigin("https://example.com"));
  System.out.println("Navigation policy: "+passed+" assertions passed");
 }
}
