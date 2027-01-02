package vn.artmap.app;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.core.app.ActivityScenario;
import androidx.test.platform.app.InstrumentationRegistry;
import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.SystemClock;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class GpsPermissionTest {
    private String eval(ActivityScenario<MainActivity> activity,String js)throws Exception{
        CountDownLatch done=new CountDownLatch(1);AtomicReference<String> result=new AtomicReference<>();
        activity.onActivity(a->a.testWebView().evaluateJavascript(js,value->{result.set(value);done.countDown();}));
        assertTrue(done.await(10,TimeUnit.SECONDS));return result.get();
    }
    @Test public void secureOriginPermissionAndEmulatedLocation()throws Exception{
        Context context=InstrumentationRegistry.getInstrumentation().getTargetContext();
        try(ActivityScenario<MainActivity> activity=ActivityScenario.launch(MainActivity.class)){
            long deadline=SystemClock.elapsedRealtime()+30000;
            do{if("true".equals(eval(activity,"isSecureContext&&!!document.querySelector('#locate')")))break;SystemClock.sleep(500);}while(SystemClock.elapsedRealtime()<deadline);
            assertEquals("true",eval(activity,"isSecureContext&&!!window.ArtmapAndroid"));
            // CI injects a Hanoi location in the emulator; grant only explicit foreground permissions.
            InstrumentationRegistry.getInstrumentation().getUiAutomation().grantRuntimePermission(context.getPackageName(),Manifest.permission.ACCESS_COARSE_LOCATION);
            InstrumentationRegistry.getInstrumentation().getUiAutomation().grantRuntimePermission(context.getPackageName(),Manifest.permission.ACCESS_FINE_LOCATION);
            assertEquals(PackageManager.PERMISSION_GRANTED,context.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION));
            eval(activity,"window.__gpsCheck=null;window.__artmapLocationResult=(id,text)=>{let p=JSON.parse(text);window.__gpsCheck=p.error?'error:'+p.error.code+':'+p.error.message:Math.abs(p.coords.latitude-21.028333)<0.02&&Math.abs(p.coords.longitude-105.854041)<0.02};ArtmapAndroid.startLocation('1',false,30000);true");
            deadline=SystemClock.elapsedRealtime()+40000;
            String result="null";
            do{result=eval(activity,"window.__gpsCheck");if(!"null".equals(result))break;SystemClock.sleep(500);}while(SystemClock.elapsedRealtime()<deadline);
            assertEquals("Expected emulated Hanoi location, not physical GPS proof","true",result);
        }
    }
}
