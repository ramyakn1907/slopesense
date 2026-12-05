"""MP01: Geofabrik NE-zone extract (ODbL). Skips if present; logs size+sha256."""
import requests, hashlib, os, csv, datetime
URL="https://download.geofabrik.de/asia/india/north-eastern-zone-latest.osm.pbf"; DST="raw/roads/north-eastern-zone-latest.osm.pbf"
if not os.path.exists(DST):
    with requests.get(URL,stream=True,timeout=60) as r:
        r.raise_for_status()
        with open(DST,"wb") as f:
            for ch in r.iter_content(1<<20): f.write(ch)
h=hashlib.sha256(open(DST,"rb").read()).hexdigest()
csv.writer(open("manifests/MP01.csv","w")).writerows([("file","bytes","sha256","date"),(DST,os.path.getsize(DST),h,datetime.date.today())])
