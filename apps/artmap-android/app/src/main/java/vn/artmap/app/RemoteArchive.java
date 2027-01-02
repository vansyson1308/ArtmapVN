package vn.artmap.app;

import java.io.*;
import java.net.*;
import java.util.*;
import java.util.concurrent.*;

/** Reads small, exact HTTP ranges of our own immutable-version release assets. No arbitrary URLs. */
final class RemoteArchive {
    static final String MAP="vietnam-mainland-20270101.pmtiles", ROUTES="ArtmapVN-Vietnam-Routes.tar";
    static final String BASE="https://github.com/vansyson1308/ArtmapVN/releases/download/artmapvn-v0.2.0/";
    static final long MAP_SIZE=932020744L, MAX_RANGE=32L*1024*1024, CACHE_LIMIT=192L*1024*1024;
    private final File cache;
    private final Map<String,URL> redirects=new HashMap<>();
    private final Map<String,Long> redirectTimes=new HashMap<>();
    private final Semaphore concurrent=new Semaphore(3);
    final java.util.concurrent.atomic.AtomicLong mapBytes=new java.util.concurrent.atomic.AtomicLong(),routeBytes=new java.util.concurrent.atomic.AtomicLong();
    RemoteArchive(File folder){cache=folder;cache.mkdirs();}
    private static boolean permitted(URL u){
        return "https".equals(u.getProtocol())&&u.getUserInfo()==null&&(u.getPort()==-1||u.getPort()==443)&&
            (u.getHost().equals("github.com")||u.getHost().equals("release-assets.githubusercontent.com")||u.getHost().equals("objects.githubusercontent.com"));
    }
    private URL initial(String name)throws MalformedURLException{
        synchronized(redirects){URL now=redirects.get(name);Long time=redirectTimes.get(name);if(now!=null&&time!=null&&System.currentTimeMillis()-time<300000)return now;}
        return new URL(BASE+name);
    }
    byte[] read(String name,long total,long offset,int length)throws IOException{
        if(!name.equals(MAP)&&!name.equals(ROUTES))throw new IOException("Unknown archive");
        if(total<=0||offset<0||offset>=total||length<=0||length>MAX_RANGE)throw new IOException("Invalid range");
        int count=(int)Math.min(length,total-offset);String key=name+"-"+offset+"-"+count;
        File file=new File(cache,key);
        synchronized(cache){if(file.isFile()&&file.length()==count){byte[] b=readFile(file,count);file.setLastModified(System.currentTimeMillis());return b;}}
        try{if(!concurrent.tryAcquire(10,TimeUnit.SECONDS))throw new IOException("Busy");}catch(InterruptedException e){Thread.currentThread().interrupt();throw new IOException(e);}
        try{
            byte[] bytes;
            try{bytes=fetch(name,total,offset,count);}catch(IOException first){synchronized(redirects){redirects.remove(name);redirectTimes.remove(name);}bytes=fetch(name,total,offset,count);}
            synchronized(cache){if(!file.isFile()){File tmp=File.createTempFile("range-",".tmp",cache);try(FileOutputStream out=new FileOutputStream(tmp)){out.write(bytes);}if(!tmp.renameTo(file))tmp.delete();trim();}}
            return bytes;
        }finally{concurrent.release();}
    }
    private static byte[] readFile(File f,int count)throws IOException{byte[] b=new byte[count];try(DataInputStream in=new DataInputStream(new FileInputStream(f))){in.readFully(b);}return b;}
    private byte[] fetch(String name,long total,long offset,int count)throws IOException{
        URL url=initial(name);
        for(int hop=0;hop<4;hop++){
            if(!permitted(url))throw new IOException("Redirect denied");
            HttpURLConnection c=(HttpURLConnection)url.openConnection();c.setInstanceFollowRedirects(false);c.setConnectTimeout(5000);c.setReadTimeout(8000);
            c.setRequestProperty("Range","bytes="+offset+"-"+(offset+count-1));c.setRequestProperty("Accept-Encoding","identity");c.setRequestProperty("User-Agent","ArtmapVN/0.3 (github.com/vansyson1308/ArtmapVN)");
            try{
                int status=c.getResponseCode();
                if(status==301||status==302||status==303||status==307||status==308){String next=c.getHeaderField("Location");if(next==null)throw new IOException("No redirect");url=new URL(url,next);continue;}
                String range="bytes "+offset+"-"+(offset+count-1)+"/"+total;
                if(status!=206||!range.equals(c.getHeaderField("Content-Range")))throw new IOException("Invalid server range "+status);
                String enc=c.getHeaderField("Content-Encoding");if(enc!=null&&!enc.equalsIgnoreCase("identity"))throw new IOException("Invalid encoding");
                byte[] bytes=new byte[count];try(DataInputStream in=new DataInputStream(c.getInputStream())){in.readFully(bytes);if(in.read()!=-1)throw new IOException("Range overflow");}
                synchronized(redirects){redirects.put(name,url);redirectTimes.put(name,System.currentTimeMillis());}
                (name.equals(MAP)?mapBytes:routeBytes).addAndGet(count);
                return bytes;
            }finally{c.disconnect();}
        }
        throw new IOException("Too many redirects");
    }
    private void trim(){File[] files=cache.listFiles(File::isFile);if(files==null)return;long sum=0;for(File f:files)sum+=f.length();Arrays.sort(files,Comparator.comparingLong(File::lastModified));for(File f:files){if(sum<=CACHE_LIMIT)break;long n=f.length();if(f.delete())sum-=n;}}
}
