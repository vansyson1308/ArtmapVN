package vn.artmap.app;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.content.res.AssetFileDescriptor;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import androidx.webkit.WebViewAssetLoader;
import org.json.JSONObject;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.regex.*;
import java.security.MessageDigest;

/** Secure local WebView; allowlisted archive ranges only. No remote JS or coordinate uploads. */
public final class MainActivity extends Activity {
    private static final String ORIGIN="https://appassets.androidplatform.net";
    private static final int LOCATION=10, EXPORT=11, IMPORT_MAP=12, IMPORT_ROUTE=13;
    private final ExecutorService tasks=Executors.newSingleThreadExecutor();
    private WebView web;
    private LocalGps gps;
    private RouteEngine router;
    private RemoteArchive remote;
    private volatile boolean online;
    private GeolocationPermissions.Callback geoCallback;
    private String geoOrigin;
    private byte[] exportData;
    private boolean routePack, nationalPack, detailedMap, nationalRoute;
    private JSONObject packManifest=new JSONObject();
    private boolean importing=false;
    private static final String FULL_MAP_SHA="1fbbd2ce7288b0ff0eba1c5e97132444b875bee46111c1f90e94c346fc9e734a";
    private static final long FULL_MAP_LIMIT=1100L*1024*1024;
    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        router=new RouteEngine(this);
        remote=new RemoteArchive(new File(getCacheDir(),"ranges-v020"));
        online=getPreferences(MODE_PRIVATE).getBoolean("online",true);
        gps=new LocalGps(this,(id,value)->{if(web!=null)web.evaluateJavascript("window.__artmapLocationResult?.("+JSONObject.quote(id)+","+JSONObject.quote(value.toString())+")",null);});
        routePack=hasAsset("packs/routes.tar")&&hasAsset("packs/valhalla.json");
        nationalPack=hasAsset("packs/vietnam.pmtiles");
        detailedMap=new File(getFilesDir(),"vietnam-full.pmtiles").isFile();
        try(InputStream in=getAssets().open("packs/manifest.json")){
            ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] b=new byte[4096];int n;while((n=in.read(b))!=-1)out.write(b,0,n);
            packManifest=new JSONObject(out.toString("UTF-8"));
        }catch(Exception ignored){}
        nationalRoute=new File(getFilesDir(),"routes-national.tar").isFile()&&packManifest.optString("routeSha256","").matches("[a-f0-9]{64}");
        FrameLayout frame=new FrameLayout(this); web=new WebView(this); frame.addView(web);
        setContentView(frame);
        frame.setOnApplyWindowInsetsListener((view,insets)->{
            if(android.os.Build.VERSION.SDK_INT>=30){
                android.graphics.Insets bars=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                view.setPadding(bars.left,bars.top,bars.right,bars.bottom);
            }
            return insets;
        });
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);settings.setDomStorageEnabled(true);settings.setGeolocationEnabled(true);
        settings.setAllowFileAccess(false);settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);settings.setJavaScriptCanOpenWindowsAutomatically(false);
        WebViewAssetLoader loader=new WebViewAssetLoader.Builder().addPathHandler("/",new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req){
                Uri uri=req.getUrl();
                if(!local(uri))return error(403,"Forbidden");
                String path=uri.getPath();
                if("/packs/hanoi.pmtiles".equals(path)||"/packs/vietnam.pmtiles".equals(path))return range(req,path.substring(1));
                if("/api/archive/vietnam-online".equals(path)){
                    if(!online||!"GET".equals(req.getMethod()))return error(404,"Offline mode");
                    try{long offset=Long.parseLong(uri.getQueryParameter("offset"));int length=Integer.parseInt(uri.getQueryParameter("length"));
                        byte[] bytes=remote.read(RemoteArchive.MAP,RemoteArchive.MAP_SIZE,offset,length);
                        return response("application/octet-stream",200,"OK",Collections.singletonMap("Content-Length",String.valueOf(bytes.length)),new ByteArrayInputStream(bytes));
                    }catch(Exception e){return error(503,"Network map unavailable");}
                }
                if("/api/archive/hanoi".equals(path)||"/api/archive/vietnam".equals(path)){
                    try{
                        long offset=Long.parseLong(uri.getQueryParameter("offset"));
                        int length=Integer.parseInt(uri.getQueryParameter("length"));
                        byte[] bytes=readArchive(path.endsWith("/hanoi")?"packs/hanoi.pmtiles":"packs/vietnam.pmtiles",offset,length);
                        return response("application/octet-stream",200,"OK",Collections.singletonMap("Content-Length",String.valueOf(bytes.length)),new ByteArrayInputStream(bytes));
                    }catch(FileNotFoundException e){return error(404,"Not found");}catch(Exception e){android.util.Log.w("ArtmapAsset","Archive read failed: "+e.getClass().getSimpleName());return error(400,"Invalid archive read");}
                }
                if("/api/capabilities".equals(path)){
                    try{
                        JSONObject tileSource=new JSONObject().put("mode",online&&!detailedMap?"hybrid":"offline").put("archives",new org.json.JSONArray().put(new JSONObject().put("name",detailedMap?"Việt Nam (vùng đất liền) · z15":online?"Việt Nam online · z15":nationalPack?"Việt Nam tổng quan (z12) · Hà Nội chi tiết":"Trung tâm Hà Nội").put("dataDate","2027-01-01")));
                        boolean available=routePack||nationalRoute||online&&packManifest.optLong("routeSize",0)>0;
                        return json(new JSONObject().put("route",available).put("routeModes",available?new org.json.JSONArray().put("motorcycle").put("car"):new org.json.JSONArray())
                            .put("tileSource",tileSource).put("coverage",nationalRoute?"Việt Nam offline (OSM)":online?"Việt Nam online (OSM)":routePack?"Trung tâm Hà Nội (gói thử nghiệm)":"").put("dataDate","").toString());
                    }catch(Exception e){return error(500,"Error");}
                }
                // AAPT strips .gz when it packages assets. The build preserves
                // the exact compressed bytes as .pack, served at the original web URL.
                if("/data/hanoi-addresses.json.gz".equals(path)||"/data/vietnam-addresses.json.gz".equals(path)||"/data/vietnam-gazetteer.json.gz".equals(path)){
                    try{
                        String asset=path.substring(1,path.length()-3)+".pack";
                        return response("application/octet-stream",200,"OK",Collections.emptyMap(),getAssets().open(asset));
                    }catch(IOException e){android.util.Log.w("ArtmapAsset","Address pack unavailable");return error(404,"Not found");}
                }
                if(path!=null&&path.startsWith("/packs/"))return error(404,"Not found");
                WebResourceResponse result=loader.shouldInterceptRequest(uri);
                // Chromium needs the WebAssembly MIME type for streaming compilation.
                if(result!=null&&path!=null){if(path.endsWith(".wasm"))result.setMimeType("application/wasm");else if(path.endsWith(".js"))result.setMimeType("application/javascript");}
                return result!=null?result:error(404,"Not found");
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest req){
                Uri url=req.getUrl();
                if(local(url)) return false;
                if(req.isForMainFrame()&&req.hasGesture()&&"https".equals(url.getScheme())){
                    try{startActivity(new Intent(Intent.ACTION_VIEW,url));}catch(ActivityNotFoundException ignored){}
                }
                return true;
            }
        });
        web.addJavascriptInterface(new NativeBridge(),"ArtmapAndroid");
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onConsoleMessage(ConsoleMessage message){
                if(message.messageLevel()==ConsoleMessage.MessageLevel.ERROR||message.messageLevel()==ConsoleMessage.MessageLevel.WARNING)android.util.Log.w("ArtmapWeb",message.message());
                return true;
            }
            @Override public void onGeolocationPermissionsShowPrompt(String origin,GeolocationPermissions.Callback callback){
                if(!local(Uri.parse(origin))){callback.invoke(origin,false,false);return;}
                if(checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED||checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)==PackageManager.PERMISSION_GRANTED){callback.invoke(origin,true,false);return;}
                geoCallback=callback;geoOrigin=origin;
                requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION},LOCATION);
            }
            @Override public void onGeolocationPermissionsHidePrompt(){geoCallback=null;geoOrigin=null;}
        });
        web.loadUrl(ORIGIN+"/index.html");
    }
    WebView testWebView(){return web;}
    long testMapBytes(){return remote.mapBytes.get();}
    long testRouteBytes(){return remote.routeBytes.get();}
    private static boolean local(Uri url){return "https".equals(url.getScheme())&&"appassets.androidplatform.net".equals(url.getHost())&&(url.getPort()==-1||url.getPort()==443);}
    private boolean hasAsset(String path){try(InputStream ignored=getAssets().open(path)){return true;}catch(IOException e){return false;}}
    private static WebResourceResponse response(String mime,int status,String reason,Map<String,String> headers,InputStream stream){return new WebResourceResponse(mime,null,status,reason,headers,stream);}
    private static WebResourceResponse error(int status,String reason){return response("text/plain",status,reason,Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(new byte[0]));}
    private static WebResourceResponse json(String value){return response("application/json",200,"OK",Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(value.getBytes(java.nio.charset.StandardCharsets.UTF_8)));}
    private static Map<String,String> rangeHeaders(long start,long end,long total,int count){
        Map<String,String> headers=new HashMap<>(); headers.put("Content-Range","bytes "+start+"-"+end+"/"+total);
        headers.put("Content-Length",String.valueOf(count));headers.put("Accept-Ranges","bytes");return headers;
    }
    private byte[] readArchive(String name,long start,int length)throws IOException{
        if(start<0||length<=0||length>16*1024*1024)throw new IOException("Invalid archive offset/length");
        File imported=new File(getFilesDir(),"vietnam-full.pmtiles");
        if(name.equals("packs/vietnam.pmtiles")&&detailedMap){
            try(RandomAccessFile file=new RandomAccessFile(imported,"r")){
                if(start>=file.length())throw new EOFException();
                byte[] bytes=new byte[(int)Math.min(length,file.length()-start)];file.seek(start);file.readFully(bytes);return bytes;
            }
        }
        try(AssetFileDescriptor afd=getAssets().openFd(name)){
            long total=afd.getLength();if(start>=total)throw new EOFException();
            byte[] bytes=new byte[(int)Math.min(length,total-start)];
            try(InputStream in=afd.createInputStream()){
                long skipped=0;while(skipped<start){long n=in.skip(start-skipped);if(n<=0)throw new EOFException();skipped+=n;}
                new DataInputStream(in).readFully(bytes);
            }
            return bytes;
        }
    }
    private WebResourceResponse range(WebResourceRequest req,String name){
        if(!"GET".equals(req.getMethod()))return error(405,"Method not allowed");
        String header=null;
        for(Map.Entry<String,String> h:req.getRequestHeaders().entrySet())if(h.getKey().equalsIgnoreCase("Range"))header=h.getValue();
        if(header==null)return error(400,"Range required");
        Matcher m=Pattern.compile("bytes=([0-9]+)-([0-9]+)").matcher(header);
        if(!m.matches())return error(416,"Invalid range");
        File imported=new File(getFilesDir(),"vietnam-full.pmtiles");
        if(name.equals("packs/vietnam.pmtiles")&&detailedMap){
            try(RandomAccessFile file=new RandomAccessFile(imported,"r")){
                long total=file.length(), start=Long.parseLong(m.group(1)), end=Math.min(Long.parseLong(m.group(2)),total-1);
                if(start<0||end<start||end-start+1>16L*1024*1024)return error(416,"Invalid range");
                int count=(int)(end-start+1);byte[] bytes=new byte[count];file.seek(start);file.readFully(bytes);
                return response("application/octet-stream",206,"Partial Content",rangeHeaders(start,end,total,count),new ByteArrayInputStream(bytes));
            }catch(Exception e){return error(500,"Read error");}
        }
        try(AssetFileDescriptor afd=getAssets().openFd(name)){
            long total=afd.getLength(),start=Long.parseLong(m.group(1)),end=Math.min(Long.parseLong(m.group(2)),total-1);
            if(start<0||end<start||end-start+1>16L*1024*1024)return error(416,"Invalid range");
            int count=(int)(end-start+1);byte[] bytes=new byte[count];
            try(InputStream in=afd.createInputStream()){
                long skipped=0;while(skipped<start){long n=in.skip(start-skipped);if(n<=0)throw new EOFException();skipped+=n;}
                new DataInputStream(in).readFully(bytes);
            }
            return response("application/octet-stream",206,"Partial Content",rangeHeaders(start,end,total,count),new ByteArrayInputStream(bytes));
        }catch(FileNotFoundException e){return error(404,"Not found");}catch(Exception e){return error(500,"Read error");}
    }
    private final class NativeBridge {
        @JavascriptInterface public void startLocation(String id,boolean watch,int timeout){runOnUiThread(()->gps.start(id,watch,timeout));}
        @JavascriptInterface public void stopLocation(String id){runOnUiThread(()->gps.stop(id));}
        @JavascriptInterface public String packs(){return detailedMap?"full":nationalPack?"overview":"hanoi";}
        @JavascriptInterface public String dataStatus(){
            try{return new JSONObject().put("online",online).put("map",detailedMap?"full":nationalPack?"overview":"hanoi").put("route",nationalRoute?"vietnam":routePack?"hanoi":"none").put("routeImport",packManifest.optString("routeSha256","").matches("[a-f0-9]{64}")).toString();}
            catch(Exception e){return "{}";}
        }
        @JavascriptInterface public void setOnline(boolean enabled){runOnUiThread(()->{online=enabled;getPreferences(MODE_PRIVATE).edit().putBoolean("online",enabled).apply();router.cancelOnline();web.reload();});}
        @JavascriptInterface public void cancelRoute(){router.cancelOnline();}
        @JavascriptInterface public void importPack(String kind){
            if(!kind.equals("map")&&!kind.equals("route"))return;
            if(kind.equals("route")&&!packManifest.optString("routeSha256","").matches("[a-f0-9]{64}"))return;
            runOnUiThread(()->{if(importing)return;Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("application/octet-stream").addCategory(Intent.CATEGORY_OPENABLE);startActivityForResult(intent,kind.equals("map")?IMPORT_MAP:IMPORT_ROUTE);});
        }
        @JavascriptInterface public void route(String key,String input){
            if(!key.matches("[0-9]{1,10}")||input.length()>8192)return;
            tasks.execute(()->{
                String result;
                try{
                    if(nationalRoute||!online)result=(routePack||nationalRoute)?router.route(input):"{\"code\":\"Disabled\"}";
                    else {
                        // A quick bundled Hanoi result needs no remote requests. Other routes stream the national graph.
                        JSONObject q=RouteEngine.request(input);org.json.JSONArray points=q.getJSONArray("locations");boolean hanoi=routePack;
                        for(int i=0;i<points.length();i++){JSONObject p=points.getJSONObject(i);double lat=p.getDouble("lat"),lon=p.getDouble("lon");hanoi&=lat>20.95&&lat<21.1&&lon>105.73&&lon<105.94;}
                        result=hanoi?router.route(input):"{\"code\":\"NoRoute\"}";
                        if(!"Ok".equals(new JSONObject(result).optString("code")))result=online?router.routeOnline(input,remote,packManifest.optLong("routeSize",0)):"{\"code\":\"Unavailable\"}";
                    }
                }catch(Exception|LinkageError e){android.util.Log.w("ArtmapRoute","Native route failed: "+e.getClass().getSimpleName());result="{\"code\":\"Unavailable\"}";}
                final String js="window.__artmapRouteResult("+JSONObject.quote(key)+","+JSONObject.quote(result)+")";
                runOnUiThread(()->{if(web!=null)web.evaluateJavascript(js,null);});
            });
        }
        @JavascriptInterface public boolean savePng(String data,String filename){
            if(data.length()>24*1024*1024||!filename.matches("ArtmapVN-[a-z0-9-]+\\.png"))return false;
            try{byte[] bytes=Base64.decode(data,Base64.DEFAULT);if(bytes.length<8||bytes[0]!=(byte)137||bytes[1]!=80||bytes[2]!=78||bytes[3]!=71)return false;
                runOnUiThread(()->{if(exportData!=null)return;exportData=bytes;Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("image/png").addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_TITLE,filename);startActivityForResult(intent,EXPORT);});
            }catch(IllegalArgumentException ignored){return false;}
            return true;
        }
    }
    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] values){
        super.onRequestPermissionsResult(code,permissions,values);
        if(code==LocalGps.PERMISSION){gps.permissionResult();return;}
        if(code==LOCATION&&geoCallback!=null){boolean allowed=false;for(int value:values)allowed|=value==PackageManager.PERMISSION_GRANTED;
            geoCallback.invoke(geoOrigin,allowed,false);geoCallback=null;geoOrigin=null;}
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if((code==IMPORT_MAP||code==IMPORT_ROUTE)&&result==RESULT_OK&&data!=null&&data.getData()!=null){importPackFile(code,data.getData());return;}
        if(code==EXPORT){byte[] bytes=exportData;exportData=null;
            if(result==RESULT_OK&&data!=null&&data.getData()!=null&&bytes!=null){
                Uri target=data.getData();tasks.execute(()->{try(OutputStream out=getContentResolver().openOutputStream(target)){
                    if(out==null)throw new IOException();out.write(bytes);runOnUiThread(()->Toast.makeText(this,"Đã lưu tranh",Toast.LENGTH_SHORT).show());
                }catch(IOException e){runOnUiThread(()->Toast.makeText(this,"Không lưu được tranh",Toast.LENGTH_LONG).show());}});
            }
        }
    }
    void testImportPack(boolean map,File file){importPackFile(map?IMPORT_MAP:IMPORT_ROUTE,Uri.fromFile(file));}
    private void importPackFile(int kind,Uri uri){
        if(importing)return;
        final boolean map=kind==IMPORT_MAP;
        final String hash=map?FULL_MAP_SHA:packManifest.optString("routeSha256","");
        final long limit=map?FULL_MAP_LIMIT:packManifest.optLong("routeSize",0);
        if(!hash.matches("[a-f0-9]{64}")||limit<=0)return;
        if(getFilesDir().getUsableSpace()<limit+64L*1024*1024){Toast.makeText(this,"Không đủ dung lượng trống",Toast.LENGTH_LONG).show();return;}
        importing=true;
        ProgressDialog dialog=new ProgressDialog(this);dialog.setMessage("Đang kiểm tra và cài dữ liệu offline…");dialog.setCancelable(false);dialog.show();
        tasks.execute(()->{
            File target=new File(getFilesDir(),map?"vietnam-full.pmtiles":"routes-national.tar"),tmp=new File(getFilesDir(),target.getName()+".tmp");
            String error=null;
            try(InputStream in=getContentResolver().openInputStream(uri);OutputStream out=new FileOutputStream(tmp)){
                if(in==null)throw new IOException("Không đọc được tệp");
                MessageDigest digest=MessageDigest.getInstance("SHA-256");byte[] buf=new byte[1024*1024];long size=0;int n;
                while((n=in.read(buf))!=-1){size+=n;if(size>limit)throw new IOException("Tệp quá lớn");digest.update(buf,0,n);out.write(buf,0,n);}
                StringBuilder actual=new StringBuilder();for(byte b:digest.digest())actual.append(String.format(Locale.ROOT,"%02x",b&255));
                if(!actual.toString().equals(hash))throw new IOException("Sai SHA-256: hãy tải đúng gói dữ liệu chính thức");
                out.flush();
                if(!tmp.renameTo(target))throw new IOException("Không lưu được dữ liệu");
                if(map)detailedMap=true;else{router.close();nationalRoute=true;}
            }catch(Exception e){tmp.delete();error=e.getMessage();}
            final String message=error;
            runOnUiThread(()->{importing=false;dialog.dismiss();if(message!=null)Toast.makeText(this,message,Toast.LENGTH_LONG).show();else {Toast.makeText(this,"Đã cài gói dữ liệu",Toast.LENGTH_LONG).show();web.reload();}});
        });
    }
    @Override public void onBackPressed(){
        if(web==null){super.onBackPressed();return;}
        web.evaluateJavascript("(()=>{const d=document.querySelector('dialog[open]');if(d){d.close();return true;}const m=document.getElementById('mobile-route');if(m&&!m.hidden){document.getElementById('mobile-edit').click();return true;}return false})()", result->{if(!"true".equals(result))super.onBackPressed();});
    }
    @Override protected void onPause(){super.onPause();if(web!=null){web.evaluateJavascript("document.getElementById('nav-exit')?.click()",null);web.onPause();}}
    @Override protected void onResume(){super.onResume();if(web!=null)web.onResume();}
    @Override protected void onStop(){if(gps!=null)gps.stopAll();super.onStop();}
    @Override protected void onDestroy(){if(gps!=null)gps.stopAll();if(web!=null){web.removeJavascriptInterface("ArtmapAndroid");web.destroy();web=null;}tasks.execute(()->router.close());tasks.shutdown();super.onDestroy();}
}
