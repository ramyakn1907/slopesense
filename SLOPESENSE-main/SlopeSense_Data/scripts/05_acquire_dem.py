"""
SlopeSense Real Data Acquisition: Copernicus DEM GLO-30 (DM01)
Downloads real 30-metre Copernicus DEM COG tile for Sikkim / Northeast India:
Tile: Copernicus_DSM_COG_10_N27_00_E088_00_DEM (Bounding Box: 88-89°E, 27-28°N)
Direct HTTPS download from public AWS Open Data bucket (copernicus-dem-30m).
Validates CRS, pixel dimensions, NoData, and elevation min/max.
"""

import os
import csv
import hashlib
import urllib.request
import datetime
import rasterio
import numpy as np

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW_DEM_DIR = os.path.join(BASE_DIR, "raw", "dem")
MANIFESTS_DIR = os.path.join(BASE_DIR, "manifests")

os.makedirs(RAW_DEM_DIR, exist_ok=True)
os.makedirs(MANIFESTS_DIR, exist_ok=True)

DEM_URL = "https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N27_00_E088_00_DEM/Copernicus_DSM_COG_10_N27_00_E088_00_DEM.tif"
DEST_FILE = os.path.join(RAW_DEM_DIR, "Copernicus_DSM_COG_10_N27_00_E088_00_DEM.tif")

def acquire_copernicus_dem():
    print(f"=== Acquiring Copernicus DEM GLO-30: {DEM_URL} ===")
    if not os.path.exists(DEST_FILE):
        req = urllib.request.Request(DEM_URL, headers={"User-Agent": "SlopeSense-Geospatial/1.0"})
        with urllib.request.urlopen(req, timeout=120) as resp:
            total_size = int(resp.headers.get("content-length", 0))
            print(f"Downloading DEM ({total_size / (1024*1024):.1f} MB)...")
            downloaded = 0
            with open(DEST_FILE, "wb") as f:
                while True:
                    chunk = resp.read(1024 * 1024)
                    if not chunk:
                        break
                    f.write(chunk)
                    downloaded += len(chunk)
                    if total_size > 0:
                        pct = (downloaded / total_size) * 100
                        print(f"  Downloaded: {downloaded / (1024*1024):.1f} MB ({pct:.1f}%)", end="\r")
            print("\nDownload complete.")
    else:
        print(f"DEM tile already exists at: {DEST_FILE}")
        
    # Checksum
    with open(DEST_FILE, "rb") as f:
        sha256 = hashlib.sha256(f.read()).hexdigest()
    file_size = os.path.getsize(DEST_FILE)
    print(f"DEM File size: {file_size / (1024*1024):.2f} MB, SHA256: {sha256[:16]}...")

    # Validate raster with rasterio
    with rasterio.open(DEST_FILE) as src:
        bounds = src.bounds
        crs = src.crs
        width = src.width
        height = src.height
        res = src.res
        nodata = src.nodata
        data = src.read(1)
        valid_mask = data != nodata if nodata is not None else np.ones_like(data, dtype=bool)
        valid_elev = data[valid_mask]
        min_elev = float(np.min(valid_elev))
        max_elev = float(np.max(valid_elev))
        mean_elev = float(np.mean(valid_elev))

    print(f"=== Copernicus DEM Validation ===")
    print(f"CRS: {crs}")
    print(f"Dimensions: {width} x {height} pixels")
    print(f"Resolution: {res[0]:.6f} x {res[1]:.6f} degrees (~30m)")
    print(f"Spatial Bounds: W={bounds.left}, S={bounds.bottom}, E={bounds.right}, N={bounds.top}")
    print(f"Elevation Range: Min = {min_elev:.1f} m, Max = {max_elev:.1f} m, Mean = {mean_elev:.1f} m")
    
    # Manifest entry
    manifest_path = os.path.join(MANIFESTS_DIR, "DM01_copernicus_dem_manifest.csv")
    with open(manifest_path, "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["dataset_id", "file", "bytes", "sha256", "crs", "bounds", "min_elev_m", "max_elev_m", "date"])
        w.writerow(["DM01", DEST_FILE, file_size, sha256, str(crs), str(bounds), min_elev, max_elev, datetime.date.today().isoformat()])
        
    print(f"Manifest written to: {manifest_path}")

if __name__ == "__main__":
    acquire_copernicus_dem()
