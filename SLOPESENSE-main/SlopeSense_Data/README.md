# SlopeSense_Data
Stage 1 scaffold. See data_quality_report.md for the honest status: everything is IDENTIFIED, nothing downloaded.
Run order from a machine with open internet: `pip install -r requirements.txt`, then `scripts/00_check_access.py`, `01_download_osm.py`, `02_stac_search_sentinel.py`, `03_terrain_derivatives.py`.
Raw files stay in raw/ and are never edited; derived files go in processed/.
