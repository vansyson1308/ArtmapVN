package vn.artmap.app;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.core.app.ActivityScenario;
import androidx.test.platform.app.InstrumentationRegistry;
import android.content.Context;
import android.os.SystemClock;
import org.json.*;
import org.junit.*;
import org.junit.runner.RunWith;
import java.io.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class NationalPackTest {
    private String eval(ActivityScenario<MainActivity> activity,String js)throws Exception{
        CountDownLatch done=new CountDownLatch(1);AtomicReference<String> result=new AtomicReference<>();
        activity.onActivity(a->a.testWebView().evaluateJavascript(js,value->{result.set(value);done.countDown();}));
        assertTrue(done.await(10,TimeUnit.SECONDS));return result.get();
    }
    private void until(ActivityScenario<MainActivity> a,String js,long timeout)throws Exception{
        long end=SystemClock.elapsedRealtime()+timeout;
        do {if("true".equals(eval(a,js)))return;SystemClock.sleep(400);}while(SystemClock.elapsedRealtime()<end);
        fail("Condition failed: "+js);
    }
    @Test public void hashedPacksAnd34ProvinceRoutes()throws Exception{
        Context context=InstrumentationRegistry.getInstrumentation().getTargetContext();
        File map=new File(context.getCacheDir(),"candidate-map.pmtiles"),route=new File(context.getCacheDir(),"candidate-routes.tar");
        Assume.assumeTrue(map.isFile()&&route.isFile());
        try(ActivityScenario<MainActivity> activity=ActivityScenario.launch(MainActivity.class)){
            until(activity,"!!document.querySelector('#android-packs')",60000);
            activity.onActivity(a->a.testImportPack(true,map));
            until(activity,"!!window.ArtmapAndroid && JSON.parse(ArtmapAndroid.dataStatus()).map==='full'",180000);
            // Deleting only the staged test input after verified copy saves emulator storage.
            assertTrue(new File(context.getFilesDir(),"vietnam-full.pmtiles").isFile());
            map.delete();
            activity.onActivity(a->a.testImportPack(false,route));
            until(activity,"!!window.ArtmapAndroid && JSON.parse(ArtmapAndroid.dataStatus()).route==='vietnam'",240000);
            assertTrue(new File(context.getFilesDir(),"routes-national.tar").isFile());
            route.delete();
            until(activity,"!!document.querySelector('#search')",30000);
            eval(activity,"(()=>{let e=document.querySelector('#search');e.value='Tỉnh Khánh Hòa';e.dispatchEvent(new Event('input',{bubbles:true}));return true})()");
            until(activity,"!!document.querySelector('[data-result=\"province:13955251794\"]')",30000);
            eval(activity,"document.querySelector('[data-result=\"province:13955251794\"]').click();true");
            until(activity,"document.querySelector('#place-name').textContent.includes('Khánh Hòa')",30000);
            until(activity,"!!document.querySelector('canvas[data-status=ready][data-empty=false]')",120000);
        }
        // Use actual native actor in emulator with exact province pairs verified by host-side QA.
        ByteArrayOutputStream bytes=new ByteArrayOutputStream();
        try(InputStream in=context.getAssets().open("packs/province-routes.json")){byte[] buffer=new byte[8192];int n;while((n=in.read(buffer))!=-1)bytes.write(buffer,0,n);}
        JSONArray samples=new JSONArray(bytes.toString("UTF-8"));
        assertEquals(34,samples.length());
        try(RouteEngine engine=new RouteEngine(context)){
            for(int i=0;i<samples.length();i++){
                JSONObject sample=samples.getJSONObject(i);String province=sample.getString("province");
                JSONArray stops=new JSONArray();
                for(String key:new String[]{"start","destination"}){
                    JSONArray point=sample.getJSONArray(key);stops.put(new JSONObject().put("lat",point.getDouble(1)).put("lng",point.getDouble(2)));
                }
                JSONObject result=new JSONObject(engine.route(new JSONObject().put("stops",stops).put("mode","motorcycle").toString()));
                assertEquals(province,"Ok",result.getString("code"));
                JSONObject path=result.getJSONArray("routes").getJSONObject(0);
                assertTrue(province,path.getDouble("distance")>100);
                assertTrue(province,path.getJSONObject("geometry").getJSONArray("coordinates").length()>2);
                JSONArray waypoints=result.getJSONArray("waypoints");
                for(int k=0;k<waypoints.length();k++)assertTrue(province,waypoints.getJSONObject(k).getDouble("distance")<=100.1);
            }
            JSONArray cross=new JSONArray().put(new JSONObject().put("lat",21.028333).put("lng",105.854041)).put(new JSONObject().put("lat",10.773726).put("lng",106.716601));
            JSONObject longTrip=new JSONObject(engine.route(new JSONObject().put("stops",cross).put("mode","motorcycle").toString()));
            assertEquals("Ok",longTrip.getString("code"));assertTrue(longTrip.getJSONArray("routes").getJSONObject(0).getDouble("distance")>1000000);
        }
    }
}
