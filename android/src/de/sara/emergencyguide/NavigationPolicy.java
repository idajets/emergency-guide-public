package de.sara.emergencyguide;
import java.net.URI;
/** Exact bundled pages only. Preserves the file origin so existing personal records remain accessible. */
final class NavigationPolicy {
 private NavigationPolicy() {}
 static boolean trustedPage(String value) {
  try {
   if(value==null||value.length()>8192)return false;URI u=new URI(value);
   if(u.getUserInfo()!=null||u.getPort()!=-1||u.getRawPath()==null||u.getRawPath().contains("%")||u.getRawPath().contains("\\"))return false;
   String p=u.getPath();boolean file="file".equals(u.getScheme())&&(u.getHost()==null||u.getHost().isEmpty());
   boolean asset="https".equals(u.getScheme())&&"ea.assets".equals(u.getHost());
   if(file){if(!p.startsWith("/android_asset/"))return false;p=p.substring("/android_asset/".length());}
   else if(asset){if(!p.startsWith("/"))return false;p=p.substring(1);}else return false;
   return p.equals("app/index.html")||p.equals("app/aid/index.html")||p.equals("app/tools/index.html");
  }catch(Exception e){return false;}
 }
 static boolean mediaOrigin(String origin){return "file://".equals(origin)||"file:///".equals(origin)||"https://ea.assets".equals(origin)||"https://ea.assets/".equals(origin);}
 static String phone(String number,boolean emptyAllowed){
  if(number==null)return emptyAllowed?"":"112";if(number.length()>60)return null;
  String n=number.replaceAll("[\\s()./\\-]","");return (emptyAllowed&&n.isEmpty())||n.matches("\\+?[0-9]{2,20}")?n:null;
 }
}
