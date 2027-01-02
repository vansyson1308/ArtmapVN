package vn.artmap.app;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.core.app.ActivityScenario;
import androidx.test.platform.app.InstrumentationRegistry;
import android.os.SystemClock;
import android.content.Context;
import org.junit.*;
import org.junit.runner.RunWith;
import org.json.*;
import java.io.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class OnlineSmokeTest {
    private String eval(ActivityScenario<MainActivity> a,String js)throws Exception{
        CountDownLatch done=new CountDownLatch(1);AtomicReference<String> result=new AtomicReference<>();
        a.onActivity(v->v.testWebView().evaluateJavascript(js,x->{result.set(x);done.countDown();}));
        assertTrue(done.await(8,TimeUnit.SECONDS));return result.get();
    }
    private void until(ActivityScenario<MainActivity> a,String js,long timeout)throws Exception{
        long end=SystemClock.elapsedRealtime()+timeout;
        do{if("true".equals(eval(a,js)))return;SystemClock.sleep(400);}while(SystemClock.elapsedRealtime()<end);
        fail("Condition failed: "+js+" "+eval(a,"JSON.stringify({status:document.querySelector('#status-text')?.textContent,route:document.querySelector('#planner-status')?.textContent,canvases:[...document.querySelectorAll('canvas')].map(x=>[x.dataset.status,x.dataset.error])})"));
    }
    @Test public void noImportNationwideMapAndRouting()throws Exception{
        Context c=InstrumentationRegistry.getInstrumentation().getTargetContext();
        assertFalse(new File(c.getFilesDir(),"vietnam-full.pmtiles").isFile());
        assertFalse(new File(c.getFilesDir(),"routes-national.tar").isFile());
        try(ActivityScenario<MainActivity> a=ActivityScenario.launch(MainActivity.class)){
            until(a,"!!document.querySelector('#search') && JSON.parse(ArtmapAndroid.dataStatus()).online===true",60000);
            until(a,"!!document.querySelector('canvas[data-status=ready][data-empty=false]')",60000);
            // Use a real curated HCMC location outside the bundled high-detail Hanoi area.
            eval(a,"document.querySelector('[data-place=hcm]').click();document.querySelector('#zoom-in').click();true");
            until(a,"location.hash.includes('z=14')&&!!document.querySelector('canvas[data-status=ready][data-empty=false]')",120000);
            AtomicLong map=new AtomicLong();a.onActivity(v->map.set(v.testMapBytes()));assertTrue("Expected actual remote map bytes",map.get()>0);assertTrue(map.get()<40L*1024*1024);
            System.out.println("ONLINE_MAP_BYTES="+map.get());
            ByteArrayOutputStream bytes=new ByteArrayOutputStream();try(InputStream in=c.getAssets().open("packs/province-routes.json")){byte[] buf=new byte[4096];int n;while((n=in.read(buf))!=-1)bytes.write(buf,0,n);}
            JSONArray samples=new JSONArray(bytes.toString("UTF-8"));JSONObject chosen=null;
            for(int i=0;i<samples.length();i++){JSONObject p=samples.getJSONObject(i);if(p.getString("province").contains("Hồ Chí Minh")){chosen=p;break;}}
            assertNotNull("HCMC route fixture",chosen);
            JSONArray from=chosen.getJSONArray("start"),to=chosen.getJSONArray("destination");
            String dest=to.getDouble(1)+", "+to.getDouble(2),origin=from.getDouble(1)+", "+from.getDouble(2);
            eval(a,"(()=>{let e=document.querySelector('#search');e.value="+JSONObject.quote(dest)+";e.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#search-form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));return true})()");
            eval(a,"document.querySelector('#directions').click();true");
            eval(a,"(()=>{let e=document.querySelector('#planner-from');e.value="+JSONObject.quote(origin)+";e.dispatchEvent(new Event('input',{bubbles:true}));return true})()");
            until(a,"!!document.querySelector('#planner-from-results [data-planner-result]')",30000);
            eval(a,"document.querySelector('#planner-from-results [data-planner-result]').click();document.querySelector('[data-mode=motorcycle]').click();true");
            until(a,"!document.querySelector('#planner-calculate').disabled",30000);
            long start=SystemClock.elapsedRealtime();eval(a,"document.querySelector('#planner-calculate').click();true");
            until(a,"!document.querySelector('#mobile-route').hidden&&document.querySelector('#mobile-distance').textContent.trim().length>0",120000);
            AtomicLong route=new AtomicLong();a.onActivity(v->route.set(v.testRouteBytes()));assertTrue("Expected actual remote route tile bytes",route.get()>0);assertTrue(route.get()<250L*1024*1024);
            System.out.println("ONLINE_ROUTE_BYTES="+route.get()+" ELAPSED_MS="+(SystemClock.elapsedRealtime()-start));
            assertFalse(new File(c.getFilesDir(),"routes-national.tar").exists());
            // Explicit offline switch is persisted; no import required for bundled Hanoi/overview.
            eval(a,"window.ArtmapAndroid.setOnline(false);true");
            until(a,"!!window.ArtmapAndroid&&JSON.parse(ArtmapAndroid.dataStatus()).online===false",30000);
            eval(a,"window.ArtmapAndroid.setOnline(true);true");
            until(a,"JSON.parse(ArtmapAndroid.dataStatus()).online===true",30000);
        }
    }
}
