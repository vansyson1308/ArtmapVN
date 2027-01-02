#!/usr/bin/env python3
"""Run the exact packaged OSRM profile against a small synthetic access-control graph on each native OS.
This proves specific tag handling, not correctness of real-world tagging or permission/road rules.
"""
import argparse,json,os,pathlib,socket,subprocess,tempfile,time,urllib.request,urllib.error,xml.etree.ElementTree as ET
def main():
    p=argparse.ArgumentParser();p.add_argument("bin",type=pathlib.Path);p.add_argument("profile",type=pathlib.Path);p.add_argument("--temp",type=pathlib.Path)
    args=p.parse_args();bin=args.bin.resolve();profile=args.profile.resolve();ext=".exe" if os.name=="nt" else ""
    def run(name,*a,cwd):subprocess.run([str(bin/(name+ext)),*a],check=True,cwd=cwd,timeout=90)
    with tempfile.TemporaryDirectory(prefix="artmap-access-",dir=args.temp) as scratch:
        d=pathlib.Path(scratch);osm=ET.Element("osm",version="0.6",generator="artmap synthetic test")
        nodes={1:(21.00,105.80),2:(21.00,105.81),3:(21.01,105.80),4:(21.01,105.81)}
        # Separate isolated restricted-way network to confirm NoSegment.
        nodes.update({5:(21.10,105.90),6:(21.10,105.91),7:(21.20,105.80),8:(21.20,105.81),9:(21.21,105.81),10:(21.20,105.82),11:(21.21,105.82)})
        for no,(lat,lng) in nodes.items():ET.SubElement(osm,"node",id=str(no),lat=str(lat),lon=str(lng),version="1")
        def add(i,ids,**tags):
            way=ET.SubElement(osm,"way",id=str(i),version="1")
            for ref in ids:ET.SubElement(way,"nd",ref=str(ref))
            for k,v in tags.items():ET.SubElement(way,"tag",k=k,v=v)
        add(10,[1,3,4,2],highway="residential",name="Allowed detour")
        add(11,[1,2],highway="motorway",name="Forbidden motorway")
        add(12,[1,2],highway="primary",motorroad="yes",name="Forbidden motorroad")
        add(13,[1,2],highway="residential",motorcycle="no",name="Forbidden motorcycle")
        add(14,[1,2],highway="residential",name="Forbidden conditional",**{"motorcycle:conditional":"no @ (Mo-Fr 07:00-09:00)"})
        add(15,[1,2],highway="residential",motor_vehicle="private",name="Forbidden private")
        add(16,[1,2],highway="residential",oneway="yes",name="Allowed one-way forward")
        add(17,[5,6],highway="motorway",name="Forbidden isolated motorway")
        add(20,[7,8],highway="residential",name="Approach")
        add(21,[8,9],highway="residential",name="Prohibited left")
        add(22,[8,10,11,9],highway="residential",name="Permitted turn detour")
        rel=ET.SubElement(osm,"relation",id="100",version="1")
        for typ,ref,role in (("way",20,"from"),("node",8,"via"),("way",21,"to")):
            ET.SubElement(rel,"member",type=typ,ref=str(ref),role=role)
        for key,value in (("type","restriction"),("restriction:motorcycle","no_left_turn")):
            ET.SubElement(rel,"tag",k=key,v=value)
        ET.ElementTree(osm).write(d/"fixture.osm",encoding="utf-8",xml_declaration=True)
        run("osrm-extract","--threads","2","-p",str(profile),"fixture.osm",cwd=d)
        run("osrm-partition","--threads","2","fixture.osrm",cwd=d)
        run("osrm-customize","--threads","2","fixture.osrm",cwd=d)
        sock=socket.socket();sock.bind(("127.0.0.1",0));port=sock.getsockname()[1];sock.close()
        proc=subprocess.Popen([str(bin/("osrm-routed"+ext)),"--algorithm","mld","--port",str(port),"--ip","127.0.0.1","--threads","2","fixture.osrm"],cwd=d)
        opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
        def route(a,b):
            points=";".join(f"{nodes[n][1]},{nodes[n][0]}" for n in (a,b))
            url=f"http://127.0.0.1:{port}/route/v1/driving/{points}?geometries=geojson&overview=full&steps=true&annotations=nodes&radiuses=20;20"
            try:
                return json.load(opener.open(url,timeout=5))
            except urllib.error.HTTPError as e:
                return json.load(e)
        try:
            for _ in range(80):
                if proc.poll() is not None:raise RuntimeError("OSRM fixture process ended")
                try:
                    direct=route(1,2);break
                except OSError:time.sleep(.25)
            else:raise RuntimeError("OSRM fixture route was not ready")
            reverse=route(2,1)
            def road_names(r):return [s["name"] for l in r["routes"][0]["legs"] for s in l["steps"]]
            assert direct["code"]=="Ok" and direct["routes"][0]["distance"]<2000,direct
            assert "Allowed one-way forward" in road_names(direct),direct
            assert reverse["code"]=="Ok" and reverse["routes"][0]["distance"]>2800,reverse
            assert "Allowed detour" in road_names(reverse),reverse
            assert not any("Forbidden" in n for r in (direct,reverse) for n in road_names(r))
            assert route(5,6)["code"]=="NoSegment"
            turn=route(7,9)
            assert turn["code"]=="Ok" and turn["routes"][0]["distance"]>3500 and "Permitted turn detour" in road_names(turn),turn
            assert "Prohibited left" not in road_names(turn),turn
            print("ARTMAPVN_MOTORCYCLE_ACCESS_OK",json.dumps({"motorcycleTurnRestrictionMeters":turn["routes"][0]["distance"],"forwardMeters":direct["routes"][0]["distance"],"reverseMeters":reverse["routes"][0]["distance"],"excluded":"motorway,motorroad,motorcycle=no,motor_vehicle=private,conditional","oneway":"forward allowed, reverse detour"}))
        finally:
            proc.terminate()
            try:proc.wait(timeout=10)
            except subprocess.TimeoutExpired:proc.kill();proc.wait()
if __name__=="__main__":main()
