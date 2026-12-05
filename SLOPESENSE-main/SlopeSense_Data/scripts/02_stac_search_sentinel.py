"""SA01: list candidate pre/post Sentinel-2 L2A scenes for one event (AWS Earth Search, no login). Candidates only; downloads nothing.
Usage: python scripts/02_stac_search_sentinel.py EVENT_ID LAT LON YYYY-MM-DD"""
import sys, datetime as dt, csv
from pystac_client import Client
eid,lat,lon,d=sys.argv[1],float(sys.argv[2]),float(sys.argv[3]),dt.date.fromisoformat(sys.argv[4])
cat=Client.open("https://earth-search.aws.element84.com/v1"); rows=[]
for tag,(a,b) in {"pre":(d-dt.timedelta(60),d-dt.timedelta(1)),"post":(d+dt.timedelta(1),d+dt.timedelta(60))}.items():
    s=cat.search(collections=["sentinel-2-l2a"],intersects={"type":"Point","coordinates":[lon,lat]},datetime=f"{a}/{b}",query={"eo:cloud_cover":{"lt":40}},max_items=20)
    for it in s.items(): rows.append([eid,"Sentinel-2","MSI",it.id,it.datetime.date(),tag,it.properties.get("eo:cloud_cover"),10,"L2A","NO","UNREVIEWED"])
with open(f"processed/satellite_pairs/candidates_{eid}.csv","w",newline="") as f:
    w=csv.writer(f); w.writerow(["event_id","satellite","sensor","product_id","acq_date","pre_post","scene_cloud_pct","res_m","level","downloaded","match_status"]); w.writerows(rows)
print(len(rows),"candidates (scene-level cloud; inspect the patch around the event)")
