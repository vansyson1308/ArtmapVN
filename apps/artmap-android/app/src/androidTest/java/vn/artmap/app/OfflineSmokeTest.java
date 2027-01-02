package vn.artmap.app;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.core.app.ActivityScenario;
import android.os.SystemClock;
import org.junit.*;
import org.junit.runner.RunWith;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class OfflineSmokeTest {
    private String eval(ActivityScenario<MainActivity> activity,String js)throws Exception{
        CountDownLatch done=new CountDownLatch(1);AtomicReference<String> result=new AtomicReference<>();
        activity.onActivity(a->a.testWebView().evaluateJavascript(js,value->{result.set(value);done.countDown();}));
        assertTrue("WebView callback",done.await(5,TimeUnit.SECONDS));return result.get();
    }
    private void until(ActivityScenario<MainActivity> activity,String js,long timeout)throws Exception{
        long end=SystemClock.elapsedRealtime()+timeout;
        do {if("true".equals(eval(activity,js)))return;SystemClock.sleep(400);}while(SystemClock.elapsedRealtime()<end);
        String debug=eval(activity,"JSON.stringify({status:document.querySelector('#status-text')?.textContent,canvas:[...document.querySelectorAll('canvas')].slice(0,6).map(c=>[c.dataset.status,c.dataset.error,c.dataset.empty]),page:location.href,width:innerWidth,height:innerHeight,search:document.querySelector('#search')?.value,results:document.querySelector('#search-results')?.textContent?.slice(0,700),ids:[...document.querySelectorAll('[data-result]')].map(e=>e.dataset.result),packChecks:window.__verifyPacks||null,capability:window.__cap||null,plannerFrom:document.querySelector('#planner-from')?.value,plannerTo:document.querySelector('#planner-to')?.value,mode:document.querySelector('[data-mode=motorcycle]')?.getAttribute('aria-pressed')})");
        fail("Condition failed: "+js+" DOM: "+debug);
    }
    @Test public void actualOfflineHanoiSearchAndRoute()throws Exception{
        try(ActivityScenario<MainActivity> activity=ActivityScenario.launch(MainActivity.class)){
            until(activity,"!!document.querySelector('#search') && isSecureContext && !!window.ArtmapAndroid",30000);
            eval(activity,"window.ArtmapAndroid.setOnline(false);true");
            until(activity,"!!window.ArtmapAndroid&&JSON.parse(ArtmapAndroid.dataStatus()).online===false&&!!document.querySelector('#search')",30000);
            until(activity,"!!document.querySelector('canvas[data-status=ready][data-empty=false]')",120000);
            eval(activity,"window.__cap=null;fetch('/api/capabilities').then(r=>r.json()).then(x=>window.__cap=x);true");
            until(activity,"window.__cap?.route===true&&window.__cap?.routeModes?.includes('motorcycle')",30000);
            eval(activity,"window.__verifyPacks=null;Promise.all(['hanoi-addresses','vietnam-addresses','vietnam-gazetteer'].map(async n=>{const r=await fetch('/data/'+n+'.json.gz');const b=new Uint8Array(await r.arrayBuffer());return [n,r.status,b.length,b[0],b[1]]})).then(x=>window.__verifyPacks=x);true");
            until(activity,"Array.isArray(window.__verifyPacks)&&window.__verifyPacks.length===3&&window.__verifyPacks.every(p=>p[1]===200&&p[2]>1000&&p[3]===31&&p[4]===139)",30000);

            eval(activity,"(()=>{let e=document.querySelector('#search');e.value='Đại học giao thông vận tải';e.dispatchEvent(new Event('input',{bubbles:true}));return true})()");
            until(activity,"!!document.querySelector('[data-result=\"addr:node:7715460674:alias\"]')",30000);
            eval(activity,"document.querySelector('[data-result=\"addr:node:7715460674:alias\"]').click();document.querySelector('#directions').click();true");
            eval(activity,"(()=>{let e=document.querySelector('#planner-from');e.value='40 Hai Bà Trưng';e.dispatchEvent(new Event('input',{bubbles:true}));return true})()");
            until(activity,"Array.from(document.querySelectorAll('#planner-from-results button')).some(e=>e.textContent.includes('40 Hai Bà Trưng · Tòa nhà Naforimex'))",30000);
            eval(activity,"Array.from(document.querySelectorAll('#planner-from-results button')).find(e=>e.textContent.includes('40 Hai Bà Trưng · Tòa nhà Naforimex')).click();true");
            until(activity,"!document.querySelector('#planner-calculate').disabled",30000);
            eval(activity,"document.querySelector('[data-mode=motorcycle]').click();document.querySelector('#planner-calculate').click();true");
            until(activity,"!document.querySelector('#mobile-route').hidden && document.querySelector('#mobile-distance').textContent.includes('km')",120000);
            eval(activity,"document.querySelector('#mobile-preview').click();true");
            until(activity,"document.querySelector('#mobile-route-nav').hidden===false",15000);
            eval(activity,"window.ArtmapAndroid.setOnline(true);true");
            until(activity,"!!window.ArtmapAndroid&&JSON.parse(ArtmapAndroid.dataStatus()).online===true",30000);
        }
    }
}
