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

/** Local secure-origin WebView; no INTERNET permission, no remote JS, no route/GPS upload. */
public final class MainActivity extends Activity {
    private static final String ORIGIN="https://appassets.androidplatform.net";
    private static final int LOCATION=10, EXPORT=11;
    private final ExecutorService tasks=Executors.newSingleThreadExecutor();
    private WebView web;
    private RouteEngine router;
    private GeolocationPermissions.Callback geoCallback;
    private String geoOrigin;
    private byte[] exportData;
    private boolean routePack, nationalPack;
    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        router=new RouteEngine(this);
        routePack=hasAsset("packs/routes.tar")&&hasAsset("packs/valhalla.json");
        nationalPack=hasAsset("packs/vietnam.pmtiles");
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
                if("/api/capabilities".equals(path)){
                    try{
                        JSONObject tileSource=new JSONObject().put("mode","offline").put("archives",new org.json.JSONArray().put(new JSONObject().put("name",nationalPack?"Việt Nam tổng quan (z12) · Hà Nội chi tiết":"Trung tâm Hà Nội").put("dataDate","2027-01-01")));
                        return json(new JSONObject().put("route",routePack).put("routeModes",routePack?new org.json.JSONArray().put("motorcycle").put("car"):new org.json.JSONArray())
                            .put("tileSource",tileSource).put("coverage",routePack?"Trung tâm Hà Nội (gói thử nghiệm)":"").put("dataDate","").toString());
                    }catch(Exception e){return error(500,"Error");}
                }
                if(path!=null&&path.startsWith("/packs/"))return error(404,"Not found");
                WebResourceResponse result=loader.shouldInterceptRequest(uri);
                // Chromium needs the WebAssembly MIME type for streaming compilation.
                if(result!=null&&path!=null&&path.endsWith(".wasm"))result.setMimeType("application/wasm");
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
            @Override public void onGeolocationPermissionsShowPrompt(String origin,GeolocationPermissions.Callback callback){
                if(!ORIGIN.equals(origin)){callback.invoke(origin,false,false);return;}
                if(checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED||checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)==PackageManager.PERMISSION_GRANTED){callback.invoke(origin,true,false);return;}
                geoCallback=callback;geoOrigin=origin;
                requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION},LOCATION);
            }
            @Override public void onGeolocationPermissionsHidePrompt(){geoCallback=null;geoOrigin=null;}
        });
        web.loadUrl(ORIGIN+"/index.html");
    }
    WebView testWebView(){return web;}
    private static boolean local(Uri url){return "https".equals(url.getScheme())&&"appassets.androidplatform.net".equals(url.getHost())&&(url.getPort()==-1||url.getPort()==443);}
    private boolean hasAsset(String path){try(AssetFileDescriptor ignored=getAssets().openFd(path)){return true;}catch(IOException e){return false;}}
    private static WebResourceResponse response(String mime,int status,String reason,Map<String,String> headers,InputStream stream){return new WebResourceResponse(mime,null,status,reason,headers,stream);}
    private static WebResourceResponse error(int status,String reason){return response("text/plain",status,reason,Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(new byte[0]));}
    private static WebResourceResponse json(String value){return response("application/json",200,"OK",Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(value.getBytes(java.nio.charset.StandardCharsets.UTF_8)));}
    private static Map<String,String> rangeHeaders(long start,long end,long total,int count){
        Map<String,String> headers=new HashMap<>(); headers.put("Content-Range","bytes "+start+"-"+end+"/"+total);
        headers.put("Content-Length",String.valueOf(count));headers.put("Accept-Ranges","bytes");return headers;
    }
    private WebResourceResponse range(WebResourceRequest req,String name){
        if(!"GET".equals(req.getMethod()))return error(405,"Method not allowed");
        String header=null;
        for(Map.Entry<String,String> h:req.getRequestHeaders().entrySet())if(h.getKey().equalsIgnoreCase("Range"))header=h.getValue();
        if(header==null)return error(400,"Range required");
        Matcher m=Pattern.compile("bytes=([0-9]+)-([0-9]+)").matcher(header);
        if(!m.matches())return error(416,"Invalid range");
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
        @JavascriptInterface public String packs(){return nationalPack?"hanoi,vietnam":"hanoi";}
        @JavascriptInterface public void route(String key,String input){
            if(!key.matches("[0-9]{1,10}")||input.length()>8192)return;
            tasks.execute(()->{
                String result;
                try{result=routePack?router.route(input):"{\"code\":\"Disabled\"}";}catch(Exception|LinkageError e){result="{\"code\":\"NoRoute\"}";}
                final String js="window.__artmapRouteResult("+JSONObject.quote(key)+","+JSONObject.quote(result)+")";
                runOnUiThread(()->{if(web!=null)web.evaluateJavascript(js,null);});
            });
        }
        @JavascriptInterface public void savePng(String data,String filename){
            if(data.length()>24*1024*1024||!filename.matches("ArtmapVN-[a-z0-9-]+\\.png"))return;
            try{byte[] bytes=Base64.decode(data,Base64.DEFAULT);if(bytes.length<8||bytes[0]!=(byte)137||bytes[1]!=80||bytes[2]!=78||bytes[3]!=71)return;
                runOnUiThread(()->{if(exportData!=null)return;exportData=bytes;Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("image/png").addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_TITLE,filename);startActivityForResult(intent,EXPORT);});
            }catch(IllegalArgumentException ignored){}
        }
    }
    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] values){
        super.onRequestPermissionsResult(code,permissions,values);
        if(code==LOCATION&&geoCallback!=null){boolean allowed=false;for(int value:values)allowed|=value==PackageManager.PERMISSION_GRANTED;
            geoCallback.invoke(geoOrigin,allowed,false);geoCallback=null;geoOrigin=null;}
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(code==EXPORT){byte[] bytes=exportData;exportData=null;
            if(result==RESULT_OK&&data!=null&&data.getData()!=null&&bytes!=null){
                Uri target=data.getData();tasks.execute(()->{try(OutputStream out=getContentResolver().openOutputStream(target)){
                    if(out==null)throw new IOException();out.write(bytes);runOnUiThread(()->Toast.makeText(this,"Đã lưu tranh",Toast.LENGTH_SHORT).show());
                }catch(IOException e){runOnUiThread(()->Toast.makeText(this,"Không lưu được tranh",Toast.LENGTH_LONG).show());}});
            }
        }
    }
    @Override public void onBackPressed(){
        if(web==null){super.onBackPressed();return;}
        web.evaluateJavascript("(()=>{const d=document.querySelector('dialog[open]');if(d){d.close();return true;}const m=document.getElementById('mobile-route');if(m&&!m.hidden){document.getElementById('mobile-edit').click();return true;}return false})()", result->{if(!"true".equals(result))super.onBackPressed();});
    }
    @Override protected void onPause(){super.onPause();if(web!=null){web.evaluateJavascript("document.getElementById('nav-exit')?.click()",null);web.onPause();}}
    @Override protected void onResume(){super.onResume();if(web!=null)web.onResume();}
    @Override protected void onDestroy(){if(web!=null){web.removeJavascriptInterface("ArtmapAndroid");web.destroy();web=null;}tasks.execute(()->router.close());tasks.shutdown();super.onDestroy();}
}
