"""DM01/DM02: slope+aspect from a projected (metre) DEM GeoTIFF. Raw DEM untouched. Usage: python scripts/03_terrain_derivatives.py raw/dem/dem_utm.tif"""
import sys, numpy as np, rasterio
src=rasterio.open(sys.argv[1]); z=src.read(1).astype("float64")
if src.nodata is not None: z[z==src.nodata]=np.nan
dy,dx=np.gradient(z,abs(src.res[1]),src.res[0])
slope=np.degrees(np.arctan(np.hypot(dx,dy))); aspect=(np.degrees(np.arctan2(-dx,dy))+360)%360
p=src.profile; p.update(dtype="float32",nodata=np.nan)
for n,a in (("slope_deg",slope),("aspect_deg",aspect)):
    with rasterio.open(f"processed/terrain/{n}.tif","w",**p) as o: o.write(a.astype("float32"),1)
print("done; nodata cells:",int(np.isnan(z).sum()))
