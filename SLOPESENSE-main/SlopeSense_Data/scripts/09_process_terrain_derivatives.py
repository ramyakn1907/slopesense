"""
SlopeSense Real Geospatial Processing: Terrain Derivatives (Phase 3 / Section 4.3)
Processes the acquired 30-metre Copernicus DEM for the Sikkim pilot region:
1. Reprojects pilot bounding box to UTM Zone 45N (EPSG:32645) with metric coordinates (dx, dy in metres).
2. Computes terrain derivatives:
   - Elevation (m)
   - Slope angle (degrees)
   - Aspect (degrees 0-360)
   - Hillshade (azimuth 315°, altitude 45°)
   - Terrain Roughness Index (TRI = mean difference between a central pixel and its 8 neighbours)
   - Topographic Position Index (TPI = difference between central pixel and mean of neighbours)
3. Validates output statistics and writes manifests and GeoTIFFs to processed/terrain/.
"""

import os
import csv
import datetime
import numpy as np
import rasterio
from rasterio.warp import calculate_default_transform, reproject, Resampling
from scipy.ndimage import uniform_filter

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW_DEM = os.path.join(BASE_DIR, "raw", "dem", "Copernicus_DSM_COG_10_N27_00_E088_00_DEM.tif")
TERRAIN_DIR = os.path.join(BASE_DIR, "processed", "terrain")
MANIFESTS_DIR = os.path.join(BASE_DIR, "manifests")

os.makedirs(TERRAIN_DIR, exist_ok=True)
os.makedirs(MANIFESTS_DIR, exist_ok=True)

# Pilot region UTM Zone 45N
DST_CRS = "EPSG:32645"
# Bounding box in WGS84 for South/East/West Sikkim
PILOT_BBOX_WGS84 = (88.1, 27.05, 88.8, 27.65) # W, S, E, N

def reproject_and_clip_dem():
    print(f"=== Reprojecting and Clipping DEM to {DST_CRS} ===")
    utm_dem_path = os.path.join(TERRAIN_DIR, "dem_utm45n.tif")
    
    with rasterio.open(RAW_DEM) as src:
        # Calculate transform for pilot bounds
        transform, width, height = calculate_default_transform(
            src.crs, DST_CRS, src.width, src.height, *PILOT_BBOX_WGS84, resolution=30.0
        )
        kwargs = src.meta.copy()
        kwargs.update({
            "crs": DST_CRS,
            "transform": transform,
            "width": width,
            "height": height,
            "dtype": "float32",
            "nodata": -9999.0
        })

        with rasterio.open(utm_dem_path, "w", **kwargs) as dst:
            reproject(
                source=rasterio.band(src, 1),
                destination=rasterio.band(dst, 1),
                src_transform=src.transform,
                src_crs=src.crs,
                dst_transform=transform,
                dst_crs=DST_CRS,
                resampling=Resampling.bilinear,
                dst_nodata=-9999.0
            )
            
    print(f"Saved metric UTM DEM: {utm_dem_path} ({width}x{height} pixels, 30m resolution)")
    return utm_dem_path

def compute_terrain_derivatives(utm_dem_path: str):
    print("=== Computing Terrain Derivatives (Slope, Aspect, Hillshade, TRI, TPI) ===")
    with rasterio.open(utm_dem_path) as src:
        dem = src.read(1).astype("float32")
        profile = src.profile.copy()
        res_x = src.res[0]
        res_y = src.res[1]
        nodata = src.nodata

    valid_mask = (dem != nodata) & (~np.isnan(dem)) & (dem > -100)
    dem_clean = np.where(valid_mask, dem, np.nan)
    
    # 1. Gradients in physical metres
    dy, dx = np.gradient(dem_clean, res_y, res_x)
    
    # 2. Slope in degrees
    slope_rad = np.arctan(np.hypot(dx, dy))
    slope_deg = np.degrees(slope_rad)
    
    # 3. Aspect in degrees (0 to 360, where 0 is North, 90 East, 180 South, 270 West)
    aspect_deg = (np.degrees(np.arctan2(-dx, dy)) + 360) % 360
    
    # 4. Hillshade (standard cartographic illumination: azimuth 315°, solar altitude 45°)
    azimuth_rad = np.radians(315.0)
    altitude_rad = np.radians(45.0)
    shaded = (
        np.sin(altitude_rad) * np.cos(slope_rad) +
        np.cos(altitude_rad) * np.sin(slope_rad) * np.cos(azimuth_rad - np.radians(aspect_deg))
    )
    hillshade = np.clip(255.0 * shaded, 0.0, 255.0).astype("float32")
    
    # 5. Topographic Position Index (TPI): difference from 3x3 neighbourhood mean
    kernel_size = 3
    dem_mean = uniform_filter(np.where(valid_mask, dem, 0), size=kernel_size)
    count_valid = uniform_filter(valid_mask.astype(float), size=kernel_size)
    dem_mean = np.where(count_valid > 0, dem_mean / count_valid, dem)
    tpi = np.where(valid_mask, dem - dem_mean, np.nan).astype("float32")
    
    # 6. Terrain Roughness Index (TRI)
    tri = np.where(valid_mask, np.abs(dem - dem_mean), np.nan).astype("float32")
    
    derivatives = {
        "elevation_m": (dem_clean, "float32", -9999.0),
        "slope_deg": (slope_deg, "float32", -9999.0),
        "aspect_deg": (aspect_deg, "float32", -9999.0),
        "hillshade": (hillshade, "float32", -9999.0),
        "tpi": (tpi, "float32", -9999.0),
        "tri": (tri, "float32", -9999.0)
    }
    
    out_manifest_records = []
    for name, (arr, dtype, nd) in derivatives.items():
        arr_out = np.where(np.isnan(arr), nd, arr).astype(dtype)
        p = profile.copy()
        p.update(dtype=dtype, nodata=nd)
        dst_path = os.path.join(TERRAIN_DIR, f"{name}.tif")
        with rasterio.open(dst_path, "w", **p) as out:
            out.write(arr_out, 1)
            
        valid_vals = arr[valid_mask & (~np.isnan(arr))]
        min_v = float(np.min(valid_vals))
        max_v = float(np.max(valid_vals))
        mean_v = float(np.mean(valid_vals))
        print(f"  {name:12s} -> {dst_path} | Range: [{min_v:.2f}, {max_v:.2f}], Mean: {mean_v:.2f}")
        
        out_manifest_records.append([name, dst_path, min_v, max_v, mean_v, datetime.date.today().isoformat()])
        
    manifest_file = os.path.join(MANIFESTS_DIR, "terrain_derivatives_manifest.csv")
    with open(manifest_file, "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["derivative", "file", "min_value", "max_value", "mean_value", "date"])
        w.writerows(out_manifest_records)
    print(f"Terrain manifest written to: {manifest_file}")

if __name__ == "__main__":
    utm_path = reproject_and_clip_dem()
    compute_terrain_derivatives(utm_path)
