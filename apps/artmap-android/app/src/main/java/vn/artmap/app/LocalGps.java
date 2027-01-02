package vn.artmap.app;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.location.*;
import android.os.*;
import org.json.JSONObject;
import java.util.*;
import java.util.function.BiConsumer;

/** Foreground-only GNSS, no network provider or persistent location history. */
final class LocalGps {
    static final int PERMISSION=14;
    private final Activity activity;
    private final LocationManager manager;
    private final Handler handler=new Handler(Looper.getMainLooper());
    private final BiConsumer<String,JSONObject> deliver;
    private final Map<String,Request> active=new HashMap<>();
    private boolean permissionPending;
    LocalGps(Activity activity,BiConsumer<String,JSONObject> deliver){
        this.activity=activity;this.deliver=deliver;
        manager=(LocationManager)activity.getSystemService(Activity.LOCATION_SERVICE);
    }
    private final class Request implements LocationListener {
        final String id;final boolean watch;final int timeout;boolean registered;
        final Runnable expired=()->fail(this,3,"Location unavailable");
        Request(String id,boolean watch,int timeout){this.id=id;this.watch=watch;this.timeout=timeout;}
        @Override public void onLocationChanged(Location fix){
            if(active.get(id)!=this||!fix.hasAccuracy()||fix.getAccuracy()<=0||!Double.isFinite(fix.getLatitude())||!Double.isFinite(fix.getLongitude()))return;
            if(SystemClock.elapsedRealtimeNanos()-fix.getElapsedRealtimeNanos()>15_000_000_000L)return;
            handler.removeCallbacks(expired);
            try{
                JSONObject coords=new JSONObject().put("latitude",fix.getLatitude()).put("longitude",fix.getLongitude()).put("accuracy",fix.getAccuracy())
                    .put("speed",fix.hasSpeed()?fix.getSpeed():JSONObject.NULL).put("heading",fix.hasBearing()?fix.getBearing():JSONObject.NULL);
                JSONObject value=new JSONObject().put("coords",coords).put("timestamp",fix.getTime());
                if(!watch)stop(id);
                deliver.accept(id,value);
            }catch(Exception e){fail(this,2,"Location unavailable");}
        }
        @Override public void onProviderDisabled(String provider){fail(this,2,"Enable GPS");}
        @Override public void onProviderEnabled(String provider){}
        @Override public void onStatusChanged(String provider,int status,Bundle extras){}
    }
    void start(String id,boolean watch,int timeout){
        if(!id.matches("[0-9]{1,10}")||active.containsKey(id)||active.size()>=4)return;
        Request request=new Request(id,watch,Math.max(1000,Math.min(timeout,60000)));
        active.put(id,request);
        if(activity.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED){
            if(!permissionPending){permissionPending=true;activity.requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION},PERMISSION);}
            return;
        }
        register(request);
    }
    void permissionResult(){
        permissionPending=false;
        boolean allowed=activity.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED;
        for(Request request:new ArrayList<>(active.values()))if(!request.registered){
            if(allowed)register(request);else fail(request,1,"Precise location permission required");
        }
    }
    private void register(Request request){
        try{
            if(manager==null||!manager.isProviderEnabled(LocationManager.GPS_PROVIDER)){fail(request,2,"Enable GPS");return;}
            manager.requestLocationUpdates(LocationManager.GPS_PROVIDER,1000L,0f,request,Looper.getMainLooper());
            request.registered=true;handler.postDelayed(request.expired,request.timeout);
        }catch(SecurityException e){fail(request,1,"Location permission required");}
        catch(Exception e){fail(request,2,"GPS unavailable");}
    }
    private void fail(Request request,int code,String message){
        if(active.get(request.id)!=request)return;
        stop(request.id);
        try{deliver.accept(request.id,new JSONObject().put("error",new JSONObject().put("code",code).put("message",message)));}catch(Exception ignored){}
    }
    void stop(String id){
        Request request=active.remove(id);if(request==null)return;
        handler.removeCallbacks(request.expired);
        if(request.registered&&manager!=null)try{manager.removeUpdates(request);}catch(Exception ignored){}
    }
    void stopAll(){for(String id:new ArrayList<>(active.keySet()))stop(id);}
}
