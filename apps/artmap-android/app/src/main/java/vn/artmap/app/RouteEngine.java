package vn.artmap.app;

import android.content.Context;
import com.valhalla.valhalla.Valhalla;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;

/** The on-device native actor only reads a trusted, prepared local extract. */
final class RouteEngine implements Closeable {
    private Valhalla engine;
    private final Context context;
    RouteEngine(Context context) { this.context = context.getApplicationContext(); }
    static JSONObject request(String raw) throws JSONException {
        JSONObject input = new JSONObject(raw);
        String mode = input.getString("mode");
        if (!mode.equals("motorcycle") && !mode.equals("car")) throw new JSONException("Invalid mode");
        JSONArray stops = input.getJSONArray("stops");
        if (stops.length() < 2 || stops.length() > 16) throw new JSONException("Invalid stops");
        JSONArray points = new JSONArray();
        for(int i=0;i<stops.length();i++){
            JSONObject p=stops.getJSONObject(i); double lat=p.getDouble("lat"),lon=p.getDouble("lng");
            if(!Double.isFinite(lat)||!Double.isFinite(lon)||lat < 8.0||lat > 24.0||lon < 101.0||lon > 110.0) throw new JSONException("Outside regional coverage");
            points.put(new JSONObject().put("lat",lat).put("lon",lon).put("radius",100).put("search_cutoff",100).put("type","break"));
        }
        // motor_scooter is the conservative small-motorcycle model: avoid high-speed highways.
        String costing=mode.equals("motorcycle")?"motor_scooter":"auto";
        JSONObject options=new JSONObject().put("top_speed",mode.equals("motorcycle")?45:100);
        if(mode.equals("motorcycle")) options.put("use_primary",0.5);
        return new JSONObject().put("locations",points).put("costing",costing)
            .put("costing_options",new JSONObject().put(costing,options))
            .put("format","osrm").put("shape_format","geojson").put("units","kilometers").put("language","en-US");
    }
    synchronized String route(String raw) throws Exception {
        if (raw.length()>8192) throw new IOException("Request too large");
        JSONObject query=request(raw);
        if(engine==null) {
            File national=new File(context.getFilesDir(),"routes-national.tar");
            File tar=national.isFile()?national:new File(context.getFilesDir(),"routes.tar");
            if(!tar.isFile()){
                File tmp=new File(context.getFilesDir(),"routes.tmp");
                try(InputStream in=context.getAssets().open("packs/routes.tar"); OutputStream out=new FileOutputStream(tmp)){copy(in,out);}
                if(!tmp.renameTo(tar))throw new IOException("Cannot stage route pack");
            }
            File config=new File(context.getFilesDir(),"valhalla.json");
            String template;
            try(InputStream in=context.getAssets().open("packs/valhalla.json")){ByteArrayOutputStream bytes=new ByteArrayOutputStream();copy(in,bytes);template=new String(bytes.toByteArray(),StandardCharsets.UTF_8);}
            JSONObject json=new JSONObject(template);
            JSONObject mjolnir=json.getJSONObject("mjolnir");
            mjolnir.remove("tile_url"); mjolnir.remove("traffic_extract"); mjolnir.remove("admin"); mjolnir.remove("timezone"); mjolnir.put("max_cache_size",128*1024*1024); mjolnir.put("tile_extract",tar.getAbsolutePath());
            mjolnir.put("tile_dir",new File(context.getFilesDir(),"no-remote-tiles").getAbsolutePath());
            try(OutputStream out=new FileOutputStream(config)){out.write(json.toString().getBytes(StandardCharsets.UTF_8));}
            engine=new Valhalla(config.getAbsolutePath());
        }
        String response=engine.routeRaw(query.toString());
        if(response.length()>4*1024*1024)throw new IOException("Route too large");
        return response;
    }
    private static void copy(InputStream in,OutputStream out)throws IOException{byte[] buf=new byte[65536];int n;while((n=in.read(buf))!=-1)out.write(buf,0,n);}
    synchronized public void close(){if(engine!=null){engine.close();engine=null;}}
}
