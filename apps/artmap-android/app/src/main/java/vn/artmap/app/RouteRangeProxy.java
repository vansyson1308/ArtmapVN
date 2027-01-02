package vn.artmap.app;

import java.net.*;
import java.io.*;
import java.util.UUID;
import java.util.concurrent.*;
import java.util.regex.*;

/** Loopback-only, single fixed resource. Lets the native reader lazily retrieve bounded TAR slices. */
final class RouteRangeProxy implements Closeable {
    private final ServerSocket server;
    private final RemoteArchive remote;
    private final long total;
    private final org.json.JSONObject allowed;
    private final String path="/"+UUID.randomUUID()+"/routes.tar";
    private final ExecutorService workers=Executors.newFixedThreadPool(2);
    private volatile long deadline;
    private volatile boolean failed;
    RouteRangeProxy(RemoteArchive remote,long total,org.json.JSONObject allowed)throws IOException{
        this.remote=remote;this.total=total;this.allowed=allowed;
        server=new ServerSocket(0,8,InetAddress.getByName("127.0.0.1"));
        Thread thread=new Thread(()->{while(!server.isClosed())try{Socket s=server.accept();workers.execute(()->serve(s));}catch(IOException|RejectedExecutionException e){break;}},"artmap-graph-range");thread.setDaemon(true);thread.start();
    }
    String url(){return "http://127.0.0.1:"+server.getLocalPort()+path;}
    void begin(){deadline=android.os.SystemClock.elapsedRealtime()+85000;failed=false;}
    boolean failed(){return failed;}
    void cancel(){deadline=0;}
    private static String line(InputStream in)throws IOException{ByteArrayOutputStream buf=new ByteArrayOutputStream();while(buf.size()<2048){int b=in.read();if(b<0)throw new EOFException();if(b=='\n')return buf.toString("US-ASCII").trim();buf.write(b);}throw new IOException("Header too long");}
    private void serve(Socket s){try(Socket socket=s){socket.setSoTimeout(3000);InputStream in=socket.getInputStream();OutputStream out=socket.getOutputStream();String request=line(in);String range=null;for(int i=0;i<32;i++){String h=line(in);if(h.isEmpty())break;if(h.regionMatches(true,0,"Range:",0,6))range=h.substring(6).trim();if(i==31)throw new IOException("Headers too long");}
        if(!request.equals("GET "+path+" HTTP/1.1")&&!request.equals("GET "+path+" HTTP/1.0")){reply(out,404,"Not Found",null,null);return;}
        Matcher m=Pattern.compile("bytes=([0-9]+)-([0-9]+)").matcher(range==null?"":range);
        if(!m.matches()){reply(out,416,"Range Required",null,null);return;}
        long start=Long.parseLong(m.group(1)),end=Long.parseLong(m.group(2));
        if(start<0||end<start||end>=total||end-start+1>RemoteArchive.MAX_RANGE){reply(out,416,"Range Invalid",null,null);return;}
        String expected=allowed.optString(start+":"+(end-start+1),"");
        if(!expected.matches("[a-f0-9]{64}")){failed=true;reply(out,416,"Unknown Tile Range",null,null);return;}
        if(android.os.SystemClock.elapsedRealtime()>deadline){failed=true;reply(out,503,"Unavailable",null,null);return;}
        try{byte[] data=remote.read(RemoteArchive.ROUTES,total,start,(int)(end-start+1));java.security.MessageDigest sha=java.security.MessageDigest.getInstance("SHA-256");StringBuilder actual=new StringBuilder();for(byte b:sha.digest(data))actual.append(String.format(java.util.Locale.ROOT,"%02x",b&255));if(!expected.equals(actual.toString()))throw new IOException("Tile integrity failure");reply(out,206,"Partial Content","bytes "+start+"-"+end+"/"+total,data);}catch(Exception e){failed=true;reply(out,503,"Unavailable",null,null);}
    }catch(Exception e){failed=true;}}
    private static void reply(OutputStream out,int code,String reason,String range,byte[] body)throws IOException{
        out.write(("HTTP/1.1 "+code+" "+reason+"\r\nConnection: close\r\nContent-Type: application/octet-stream\r\nContent-Length: "+(body==null?0:body.length)+"\r\n"+(range==null?"":"Content-Range: "+range+"\r\nAccept-Ranges: bytes\r\n")+"\r\n").getBytes(java.nio.charset.StandardCharsets.US_ASCII));if(body!=null)out.write(body);out.flush();}
    @Override public void close(){try{server.close();}catch(IOException ignored){}workers.shutdownNow();}
}
