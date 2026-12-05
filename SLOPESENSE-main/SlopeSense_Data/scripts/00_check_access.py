"""Check which data hosts are reachable from this machine; writes manifests/network_check_<date>.csv"""
import requests, csv, datetime
HOSTS=["https://catalog.data.nasa.gov","https://download.geofabrik.de/asia/india/north-eastern-zone.html","https://bhuvan.nrsc.gov.in",
"https://catalogue.dataspace.copernicus.eu/odata/v1/Products?$top=1","https://earth-search.aws.element84.com/v1",
"https://planetarycomputer.microsoft.com/api/stac/v1","https://cmr.earthdata.nasa.gov/search/collections.json?short_name=GPM_3IMERGDF",
"https://imdpune.gov.in","https://zenodo.org"]
out=[]
for u in HOSTS:
    try: c=requests.get(u,timeout=20).status_code
    except Exception as e: c=type(e).__name__
    print(c,u); out.append((u,c))
with open(f"manifests/network_check_{datetime.date.today()}.csv","w",newline="") as f:
    csv.writer(f).writerows([("url","result"),*out])
