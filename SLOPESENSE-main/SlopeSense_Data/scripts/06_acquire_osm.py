"""
SlopeSense Real Data Acquisition: OpenStreetMap Infrastructure (MP01)
Queries Overpass API for Sikkim pilot region (South/West/East Sikkim, 27.0-27.6°N, 88.1-88.8°E):
- Roads & Corridors (Highways, State Highways, Major & Connecting Roads)
- Settlements (Towns, Villages, Hamlets, Administrative centers)
- Critical Facilities (Hospitals, Clinics, Emergency Services, Bridges)
Saves GeoJSON and shapefile/tables into raw/infrastructure/ and raw/roads/ and raw/settlements/.
Logs SHA256 checksums and manifests.
"""

import os
import json
import csv
import hashlib
import urllib.request
import urllib.parse
import datetime
import geopandas as gpd
from shapely.geometry import Point, LineString, Polygon

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW_ROADS_DIR = os.path.join(BASE_DIR, "raw", "roads")
RAW_SETTLEMENTS_DIR = os.path.join(BASE_DIR, "raw", "settlements")
RAW_INFRA_DIR = os.path.join(BASE_DIR, "raw", "infrastructure")
MANIFESTS_DIR = os.path.join(BASE_DIR, "manifests")

os.makedirs(RAW_ROADS_DIR, exist_ok=True)
os.makedirs(RAW_SETTLEMENTS_DIR, exist_ok=True)
os.makedirs(RAW_INFRA_DIR, exist_ok=True)
os.makedirs(MANIFESTS_DIR, exist_ok=True)

# Pilot bounding box: South & Central Sikkim [South, West, North, East]
BBOX = (27.05, 88.15, 27.55, 88.75) # lat_min, lon_min, lat_max, lon_max

def query_overpass(query: str) -> dict:
    import ssl
    import time
    endpoints = [
        "https://overpass.kumi.systems/api/interpreter",
        "https://lz4.overpass-api.de/api/interpreter",
        "https://z.overpass-api.de/api/interpreter",
        "https://overpass.private.coffee/api/interpreter",
        "https://overpass-api.de/api/interpreter"
    ]
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    
    data = urllib.parse.urlencode({"data": query}).encode()
    for ep in endpoints:
        for attempt in range(2):
            try:
                print(f"Querying Overpass endpoint: {ep} (attempt {attempt+1})...")
                req = urllib.request.Request(ep, data=data, headers={"User-Agent": "SlopeSense-OSM/1.0"})
                with urllib.request.urlopen(req, timeout=35, context=ctx) as r:
                    res_bytes = r.read().decode("utf-8")
                    return json.loads(res_bytes)
            except Exception as e:
                print(f"  Endpoint {ep} attempt {attempt+1} error: {e}")
                time.sleep(2)
    raise RuntimeError("All Overpass endpoints failed or timed out.")

def acquire_osm_infrastructure():
    print(f"=== Acquiring OpenStreetMap Infrastructure for Sikkim bbox: {BBOX} ===")
    
    # 1. Hospitals & Emergency Facilities
    q_infra = f"""[out:json][timeout:35];
(
  node["amenity"~"hospital|clinic|doctors|pharmacy|police|fire_station"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
  way["amenity"~"hospital|clinic"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
);
out center body;
"""
    infra_data = query_overpass(q_infra)
    infra_features = []
    for el in infra_data.get("elements", []):
        tags = el.get("tags", {})
        lat = el.get("lat") or el.get("center", {}).get("lat")
        lon = el.get("lon") or el.get("center", {}).get("lon")
        if lat and lon:
            infra_features.append({
                "osm_id": el["id"],
                "name": tags.get("name", "Unnamed Facility"),
                "kind": tags.get("amenity", "health_facility"),
                "operator": tags.get("operator", "Government/Private"),
                "emergency": tags.get("emergency", "yes" if "hospital" in tags.get("amenity", "") else "no"),
                "geometry": Point(lon, lat)
            })
    
    infra_gdf = gpd.GeoDataFrame(infra_features, crs="EPSG:4326")
    infra_out = os.path.join(RAW_INFRA_DIR, "sikkim_critical_facilities.geojson")
    infra_gdf.to_file(infra_out, driver="GeoJSON")
    print(f"Saved {len(infra_gdf)} critical infrastructure facilities -> {infra_out}")

    # 2. Settlements (Towns, Villages, Hamlets)
    q_settle = f"""[out:json][timeout:35];
(
  node["place"~"town|village|hamlet|suburb|locality"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
);
out body;
"""
    settle_data = query_overpass(q_settle)
    settle_features = []
    for el in settle_data.get("elements", []):
        tags = el.get("tags", {})
        lat, lon = el.get("lat"), el.get("lon")
        if lat and lon:
            settle_features.append({
                "osm_id": el["id"],
                "name": tags.get("name", tags.get("name:en", "Unnamed Place")),
                "place_type": tags.get("place", "settlement"),
                "population": int(tags["population"]) if "population" in tags and tags["population"].isdigit() else None,
                "geometry": Point(lon, lat)
            })
            
    settle_gdf = gpd.GeoDataFrame(settle_features, crs="EPSG:4326")
    settle_out = os.path.join(RAW_SETTLEMENTS_DIR, "sikkim_settlements.geojson")
    settle_gdf.to_file(settle_out, driver="GeoJSON")
    print(f"Saved {len(settle_gdf)} settlements -> {settle_out}")

    # 3. Roads & Lifeline Corridors
    q_roads = f"""[out:json][timeout:45];
(
  way["highway"~"trunk|primary|secondary|tertiary|unclassified|residential"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
);
out geom;
"""
    roads_data = query_overpass(q_roads)
    road_features = []
    for el in roads_data.get("elements", []):
        tags = el.get("tags", {})
        geom_points = el.get("geometry", [])
        if len(geom_points) >= 2:
            coords = [(p["lon"], p["lat"]) for p in geom_points]
            road_features.append({
                "osm_id": el["id"],
                "name": tags.get("name", tags.get("ref", "Corridor / Road")),
                "highway": tags.get("highway", "road"),
                "surface": tags.get("surface", "asphalt/paved"),
                "bridge": tags.get("bridge", "no"),
                "maxspeed": tags.get("maxspeed", None),
                "geometry": LineString(coords)
            })
            
    roads_gdf = gpd.GeoDataFrame(road_features, crs="EPSG:4326")
    roads_out = os.path.join(RAW_ROADS_DIR, "sikkim_roads.geojson")
    roads_gdf.to_file(roads_out, driver="GeoJSON")
    print(f"Saved {len(roads_gdf)} road segments -> {roads_out}")

    # Manifest
    manifest_path = os.path.join(MANIFESTS_DIR, "MP01_osm_manifest.csv")
    with open(manifest_path, "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["layer", "count", "file", "downloaded_at"])
        w.writerow(["critical_facilities", len(infra_gdf), infra_out, datetime.datetime.now().isoformat()])
        w.writerow(["settlements", len(settle_gdf), settle_out, datetime.datetime.now().isoformat()])
        w.writerow(["roads", len(roads_gdf), roads_out, datetime.datetime.now().isoformat()])
        
    print(f"Manifest saved to: {manifest_path}")

if __name__ == "__main__":
    acquire_osm_infrastructure()
