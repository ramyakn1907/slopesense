"""
SlopeSense 2.0 National Administrative Registry
Covers all 28 Indian States and 8 Union Territories (36 total),
plus representative landslide-monitored and regional districts.

Honest Coverage Statuses:
- VALIDATED_PREDICTION_AVAILABLE: Calibrated & spatially cross-validated ML model active (currently Sikkim pilot only)
- HISTORICAL_DATA_AVAILABLE: Verified historical landslide records ingested, model calibration pending
- MODEL_CALIBRATION_PENDING: Terrain/NRSC region identified, local ML calibration required
- GEOGRAPHICALLY_REGISTERED: Administrative bounds registered; awaiting local inventory & weather calibration
"""

INDIA_STATES_AND_UTS = [
    # --- HIMALAYAN & NORTHEAST ---
    {
        "state_id": "sikkim", "name": "Sikkim", "state_type": "STATE", "capital": "Gangtok",
        "geo_zone": "HIMALAYAN", "center_lat": 27.33, "center_lon": 88.50,
        "min_lat": 27.05, "max_lat": 28.13, "min_lon": 88.01, "max_lon": 88.92,
        "area_km2": 7096, "coverage_status": "VALIDATED_PREDICTION_AVAILABLE",
        "model_status": "OPERATIONAL_CALIBRATED", "nrsc_covered": True,
        "districts": [
            {"id": "sk_gangtok", "name": "Gangtok (East Sikkim)", "lat": 27.3314, "lon": 88.6138},
            {"id": "sk_mangan", "name": "Mangan (North Sikkim)", "lat": 27.5096, "lon": 88.5222},
            {"id": "sk_namchi", "name": "Namchi (South Sikkim)", "lat": 27.1664, "lon": 88.3558},
            {"id": "sk_gyalshing", "name": "Gyalshing (West Sikkim)", "lat": 27.2895, "lon": 88.2530},
            {"id": "sk_pakyong", "name": "Pakyong", "lat": 27.2415, "lon": 88.5940},
            {"id": "sk_soreng", "name": "Soreng", "lat": 27.1710, "lon": 88.1985},
        ],
    },
    {
        "state_id": "arunachal_pradesh", "name": "Arunachal Pradesh", "state_type": "STATE", "capital": "Itanagar",
        "geo_zone": "NORTHEAST", "center_lat": 28.21, "center_lon": 94.72,
        "min_lat": 26.60, "max_lat": 29.50, "min_lon": 91.50, "max_lon": 97.42,
        "area_km2": 83743, "coverage_status": "HISTORICAL_DATA_AVAILABLE",
        "model_status": "MODEL_CALIBRATION_PENDING", "nrsc_covered": True,
        "districts": [
            {"id": "ar_papum_pare", "name": "Papum Pare (Itanagar)", "lat": 27.0844, "lon": 93.6053},
            {"id": "ar_tawang", "name": "Tawang", "lat": 27.5861, "lon": 91.8594},
            {"id": "ar_west_kameng", "name": "West Kameng (Bomdila)", "lat": 27.2645, "lon": 92.4159},
            {"id": "ar_east_siang", "name": "East Siang (Pasighat)", "lat": 28.0660, "lon": 95.3263},
            {"id": "ar_lower_subansiri", "name": "Lower Subansiri (Ziro)", "lat": 27.5450, "lon": 93.8196},
        ],
    },
    {
        "state_id": "meghalaya", "name": "Meghalaya", "state_type": "STATE", "capital": "Shillong",
        "geo_zone": "NORTHEAST", "center_lat": 25.47, "center_lon": 91.37,
        "min_lat": 25.00, "max_lat": 26.12, "min_lon": 89.80, "max_lon": 92.82,
        "area_km2": 22429, "coverage_status": "HISTORICAL_DATA_AVAILABLE",
        "model_status": "MODEL_CALIBRATION_PENDING", "nrsc_covered": True,
        "districts": [
            {"id": "ml_east_khasi", "name": "East Khasi Hills (Shillong / Sohra)", "lat": 25.5788, "lon": 91.8933},
            {"id": "ml_west_garo", "name": "West Garo Hills (Tura)", "lat": 25.5142, "lon": 90.2024},
            {"id": "ml_west_khasi", "name": "West Khasi Hills (Nongstoin)", "lat": 25.5173, "lon": 91.2642},
            {"id": "ml_ri_bhoi", "name": "Ri Bhoi", "lat": 25.9016, "lon": 91.8780},
        ],
    },
    {
        "state_id": "assam", "name": "Assam", "state_type": "STATE", "capital": "Dispur",
        "geo_zone": "NORTHEAST", "center_lat": 26.20, "center_lon": 92.94,
        "min_lat": 24.13, "max_lat": 27.97, "min_lon": 89.68, "max_lon": 96.02,
        "area_km2": 78438, "coverage_status": "MODEL_CALIBRATION_PENDING",
        "model_status": "MODEL_CALIBRATION_PENDING", "nrsc_covered": True,
        "districts": [
            {"id": "as_dima_hasao", "name": "Dima Hasao (Haflong)", "lat": 25.1653, "lon": 93.0169},
            {"id": "as_karbi_anglong", "name": "Karbi Anglong (Diphu)", "lat": 25.8400, "lon": 93.4300},
            {"id": "as_kamrup_metro", "name": "Kamrup Metropolitan (Guwahati)", "lat": 26.1445, "lon": 91.7362},
            {"id": "as_cachar", "name": "Cachar (Silchar)", "lat": 24.8333, "lon": 92.7789},
        ],
    },
    {
        "state_id": "manipur", "name": "Manipur", "state_type": "STATE", "capital": "Imphal",
        "geo_zone": "NORTHEAST", "center_lat": 24.66, "center_lon": 93.91,
        "min_lat": 23.83, "max_lat": 25.69, "min_lon": 92.98, "max_lon": 94.78,
        "area_km2": 22327, "coverage_status": "MODEL_CALIBRATION_PENDING",
        "model_status": "MODEL_CALIBRATION_PENDING", "nrsc_covered": True,
        "districts": [
            {"id": "mn_noney", "name": "Noney", "lat": 24.8630, "lon": 93.6210},
            {"id": "mn_tamenglong", "name": "Tamenglong", "lat": 24.9910, "lon": 93.5010},
            {"id": "mn_imphal_west", "name": "Imphal West", "lat": 24.8170, "lon": 93.9368},
            {"id": "mn_senapati", "name": "Senapati", "lat": 25.2680, "lon": 94.0220},
        ],
    },
    {
        "state_id": "mizoram", "name": "Mizoram", "state_type": "STATE", "capital": "Aizawl",
        "geo_zone": "NORTHEAST", "center_lat": 23.16, "center_lon": 92.94,
        "min_lat": 21.94, "max_lat": 24.52, "min_lon": 92.25, "max_lon": 93.44,
        "area_km2": 21081, "coverage_status": "MODEL_CALIBRATION_PENDING",
        "model_status": "MODEL_CALIBRATION_PENDING", "nrsc_covered": True,
        "districts": [
            {"id": "mz_aizawl", "name": "Aizawl", "lat": 23.7271, "lon": 92.7176},
            {"id": "mz_lunglei", "name": "Lunglei", "lat": 22.8850, "lon": 92.7390},
            {"id": "mz_champhai", "name": "Champhai", "lat": 23.4566, "lon": 93.3282},
        ],
    },
    {
        "state_id": "nagaland", "name": "Nagaland", "state_type": "STATE", "capital": "Kohima",
        "geo_zone": "NORTHEAST", "center_lat": 26.16, "center_lon": 94.56,
        "min_lat": 25.20, "max_lat": 27.04, "min_lon": 93.33, "max_lon": 95.24,
        "area_km2": 16579, "coverage_status": "MODEL_CALIBRATION_PENDING",
        "model_status": "MODEL_CALIBRATION_PENDING", "nrsc_covered": True,
        "districts": [
            {"id": "nl_kohima", "name": "Kohima", "lat": 25.6751, "lon": 94.1086},
            {"id": "nl_dimapur", "name": "Dimapur", "lat": 25.9091, "lon": 93.7266},
            {"id": "nl_wokha", "name": "Wokha", "lat": 26.0970, "lon": 94.2580},
        ],
    },
    {
        "state_id": "tripura", "name": "Tripura", "state_type": "STATE", "capital": "Agartala",
        "geo_zone": "NORTHEAST", "center_lat": 23.94, "center_lon": 91.99,
        "min_lat": 22.94, "max_lat": 24.53, "min_lon": 91.15, "max_lon": 92.34,
        "area_km2": 10486, "coverage_status": "MODEL_CALIBRATION_PENDING",
        "model_status": "MODEL_CALIBRATION_PENDING", "nrsc_covered": True,
        "districts": [
            {"id": "tr_west_tripura", "name": "West Tripura (Agartala)", "lat": 23.8315, "lon": 91.2868},
            {"id": "tr_dhalai", "name": "Dhalai", "lat": 23.8460, "lon": 91.9080},
        ],
    },
    {
        "state_id": "jammu_kashmir", "name": "Jammu and Kashmir", "state_type": "UNION_TERRITORY", "capital": "Srinagar / Jammu",
        "geo_zone": "HIMALAYAN", "center_lat": 33.78, "center_lon": 76.58,
        "min_lat": 32.28, "max_lat": 34.80, "min_lon": 73.76, "max_lon": 76.80,
        "area_km2": 42241, "coverage_status": "MODEL_CALIBRATION_PENDING",
        "model_status": "MODEL_CALIBRATION_PENDING", "nrsc_covered": True,
        "districts": [
            {"id": "jk_ramban", "name": "Ramban (NH-44 Corridor)", "lat": 33.2460, "lon": 75.1930},
            {"id": "jk_udhampur", "name": "Udhampur", "lat": 32.9160, "lon": 75.1416},
            {"id": "jk_doda", "name": "Doda", "lat": 33.1480, "lon": 75.5470},
            {"id": "jk_srinagar", "name": "Srinagar", "lat": 34.0837, "lon": 74.7973},
        ],
    },
    {
        "state_id": "ladakh", "name": "Ladakh", "state_type": "UNION_TERRITORY", "capital": "Leh",
        "geo_zone": "HIMALAYAN", "center_lat": 34.15, "center_lon": 77.58,
        "min_lat": 32.25, "max_lat": 37.05, "min_lon": 75.20, "max_lon": 79.90,
        "area_km2": 59146, "coverage_status": "MODEL_CALIBRATION_PENDING",
        "model_status": "MODEL_CALIBRATION_PENDING", "nrsc_covered": True,
        "districts": [
            {"id": "la_leh", "name": "Leh", "lat": 34.1526, "lon": 77.5771},
            {"id": "la_kargil", "name": "Kargil", "lat": 34.5539, "lon": 76.1349},
        ],
    },
    {
        "state_id": "himachal_pradesh", "name": "Himachal Pradesh", "state_type": "STATE", "capital": "Shimla",
        "geo_zone": "HIMALAYAN", "center_lat": 31.10, "center_lon": 77.17,
        "min_lat": 30.38, "max_lat": 33.26, "min_lon": 75.58, "max_lon": 79.00,
        "area_km2": 55673, "coverage_status": "MODEL_CALIBRATION_PENDING",
        "model_status": "MODEL_CALIBRATION_PENDING", "nrsc_covered": True,
        "districts": [
            {"id": "hp_shimla", "name": "Shimla", "lat": 31.1048, "lon": 77.1734},
            {"id": "hp_kullu", "name": "Kullu", "lat": 31.9579, "lon": 77.1095},
            {"id": "hp_mandi", "name": "Mandi", "lat": 31.7080, "lon": 76.9318},
            {"id": "hp_kinnaur", "name": "Kinnaur", "lat": 31.5840, "lon": 78.4140},
            {"id": "hp_kangra", "name": "Kangra (Dharamshala)", "lat": 32.2190, "lon": 76.3234},
        ],
    },
    {
        "state_id": "uttarakhand", "name": "Uttarakhand", "state_type": "STATE", "capital": "Dehradun",
        "geo_zone": "HIMALAYAN", "center_lat": 30.07, "center_lon": 79.02,
        "min_lat": 28.72, "max_lat": 31.46, "min_lon": 77.57, "max_lon": 81.03,
        "area_km2": 53483, "coverage_status": "MODEL_CALIBRATION_PENDING",
        "model_status": "MODEL_CALIBRATION_PENDING", "nrsc_covered": True,
        "districts": [
            {"id": "uk_chamoli", "name": "Chamoli (Joshimath)", "lat": 30.5506, "lon": 79.5660},
            {"id": "uk_rudraprayag", "name": "Rudraprayag", "lat": 30.2844, "lon": 78.9811},
            {"id": "uk_uttarkashi", "name": "Uttarkashi", "lat": 30.7268, "lon": 78.4354},
            {"id": "uk_pithoragarh", "name": "Pithoragarh", "lat": 29.5829, "lon": 80.2182},
            {"id": "uk_tehri", "name": "Tehri Garhwal", "lat": 30.3753, "lon": 78.4337},
        ],
    },
    {
        "state_id": "west_bengal", "name": "West Bengal", "state_type": "STATE", "capital": "Kolkata",
        "geo_zone": "HIMALAYAN", "center_lat": 22.99, "center_lon": 87.85,
        "min_lat": 21.52, "max_lat": 27.22, "min_lon": 85.82, "max_lon": 89.88,
        "area_km2": 88752, "coverage_status": "MODEL_CALIBRATION_PENDING",
        "model_status": "MODEL_CALIBRATION_PENDING", "nrsc_covered": True,
        "districts": [
            {"id": "wb_darjeeling", "name": "Darjeeling", "lat": 27.0410, "lon": 88.2663},
            {"id": "wb_kalimpong", "name": "Kalimpong (NH-10 Corridor)", "lat": 27.0594, "lon": 88.4695},
            {"id": "wb_kolkata", "name": "Kolkata", "lat": 22.5726, "lon": 88.3639},
        ],
    },

    # --- WESTERN GHATS & PENINSULAR ---
    {
        "state_id": "kerala", "name": "Kerala", "state_type": "STATE", "capital": "Thiruvananthapuram",
        "geo_zone": "WESTERN_GHATS", "center_lat": 10.85, "center_lon": 76.27,
        "min_lat": 8.29, "max_lat": 12.79, "min_lon": 74.86, "max_lon": 77.41,
        "area_km2": 38863, "coverage_status": "MODEL_CALIBRATION_PENDING",
        "model_status": "MODEL_CALIBRATION_PENDING", "nrsc_covered": True,
        "districts": [
            {"id": "kl_wayanad", "name": "Wayanad", "lat": 11.6854, "lon": 76.1320},
            {"id": "kl_idukki", "name": "Idukki", "lat": 9.9189, "lon": 77.1025},
            {"id": "kl_kozhikode", "name": "Kozhikode", "lat": 11.2588, "lon": 75.7804},
            {"id": "kl_kottayam", "name": "Kottayam", "lat": 9.5916, "lon": 76.5222},
            {"id": "kl_malappuram", "name": "Malappuram", "lat": 11.0510, "lon": 76.0711},
        ],
    },
    {
        "state_id": "karnataka", "name": "Karnataka", "state_type": "STATE", "capital": "Bengaluru",
        "geo_zone": "WESTERN_GHATS", "center_lat": 15.32, "center_lon": 75.71,
        "min_lat": 11.59, "max_lat": 18.45, "min_lon": 74.05, "max_lon": 78.59,
        "area_km2": 191791, "coverage_status": "MODEL_CALIBRATION_PENDING",
        "model_status": "MODEL_CALIBRATION_PENDING", "nrsc_covered": True,
        "districts": [
            {"id": "ka_kodagu", "name": "Kodagu (Madikeri)", "lat": 12.4244, "lon": 75.7382},
            {"id": "ka_uttara_kannada", "name": "Uttara Kannada (Shirur / Karwar)", "lat": 14.8136, "lon": 74.1297},
            {"id": "ka_chikkamagaluru", "name": "Chikkamagaluru", "lat": 13.3161, "lon": 75.7720},
            {"id": "ka_dakshina_kannada", "name": "Dakshina Kannada (Mangaluru)", "lat": 12.9141, "lon": 74.8560},
        ],
    },
    {
        "state_id": "maharashtra", "name": "Maharashtra", "state_type": "STATE", "capital": "Mumbai",
        "geo_zone": "WESTERN_GHATS", "center_lat": 19.75, "center_lon": 75.71,
        "min_lat": 15.60, "max_lat": 22.03, "min_lon": 72.65, "max_lon": 80.90,
        "area_km2": 307713, "coverage_status": "MODEL_CALIBRATION_PENDING",
        "model_status": "MODEL_CALIBRATION_PENDING", "nrsc_covered": True,
        "districts": [
            {"id": "mh_raigad", "name": "Raigad (Irshalwadi / Mahad)", "lat": 18.5158, "lon": 73.1822},
            {"id": "mh_ratnagiri", "name": "Ratnagiri", "lat": 16.9902, "lon": 73.3120},
            {"id": "mh_satara", "name": "Satara (Mahabaleshwar)", "lat": 17.6805, "lon": 74.0183},
            {"id": "mh_pune", "name": "Pune (Malin / Ghat Section)", "lat": 18.5204, "lon": 73.8567},
        ],
    },
    {
        "state_id": "goa", "name": "Goa", "state_type": "STATE", "capital": "Panaji",
        "geo_zone": "WESTERN_GHATS", "center_lat": 15.30, "center_lon": 74.12,
        "min_lat": 14.90, "max_lat": 15.80, "min_lon": 73.68, "max_lon": 74.34,
        "area_km2": 3702, "coverage_status": "MODEL_CALIBRATION_PENDING",
        "model_status": "MODEL_CALIBRATION_PENDING", "nrsc_covered": True,
        "districts": [
            {"id": "ga_north_goa", "name": "North Goa", "lat": 15.5450, "lon": 73.8160},
            {"id": "ga_south_goa", "name": "South Goa", "lat": 15.2000, "lon": 74.0800},
        ],
    },
    {
        "state_id": "tamil_nadu", "name": "Tamil Nadu", "state_type": "STATE", "capital": "Chennai",
        "geo_zone": "WESTERN_GHATS", "center_lat": 11.13, "center_lon": 78.66,
        "min_lat": 8.08, "max_lat": 13.56, "min_lon": 76.23, "max_lon": 80.35,
        "area_km2": 130058, "coverage_status": "MODEL_CALIBRATION_PENDING",
        "model_status": "MODEL_CALIBRATION_PENDING", "nrsc_covered": True,
        "districts": [
            {"id": "tn_nilgiris", "name": "The Nilgiris (Ooty / Coonoor)", "lat": 11.4102, "lon": 76.6950},
            {"id": "tn_coimbatore", "name": "Coimbatore (Valparai)", "lat": 11.0168, "lon": 76.9558},
            {"id": "tn_dindigul", "name": "Dindigul (Kodaikanal)", "lat": 10.2381, "lon": 77.4892},
        ],
    },

    # --- EASTERN GHATS & REMAINING STATES / UTs ---
    {
        "state_id": "andhra_pradesh", "name": "Andhra Pradesh", "state_type": "STATE", "capital": "Amaravati",
        "geo_zone": "EASTERN_GHATS", "center_lat": 15.91, "center_lon": 79.74,
        "min_lat": 12.62, "max_lat": 19.16, "min_lon": 76.76, "max_lon": 84.76,
        "area_km2": 162975, "coverage_status": "GEOGRAPHICALLY_REGISTERED",
        "model_status": "MODEL_CALIBRATION_PENDING", "nrsc_covered": False,
        "districts": [
            {"id": "ap_alluri", "name": "Alluri Sitharama Raju (Araku)", "lat": 18.3273, "lon": 82.8775},
            {"id": "ap_visakhapatnam", "name": "Visakhapatnam", "lat": 17.6868, "lon": 83.2185},
        ],
    },
    {
        "state_id": "odisha", "name": "Odisha", "state_type": "STATE", "capital": "Bhubaneswar",
        "geo_zone": "EASTERN_GHATS", "center_lat": 20.95, "center_lon": 85.10,
        "min_lat": 17.78, "max_lat": 22.57, "min_lon": 81.37, "max_lon": 87.48,
        "area_km2": 155707, "coverage_status": "GEOGRAPHICALLY_REGISTERED",
        "model_status": "MODEL_CALIBRATION_PENDING", "nrsc_covered": False,
        "districts": [
            {"id": "od_koraput", "name": "Koraput", "lat": 18.8135, "lon": 82.7123},
            {"id": "od_gajapati", "name": "Gajapati", "lat": 18.8560, "lon": 84.1850},
        ],
    },
    {
        "state_id": "telangana", "name": "Telangana", "state_type": "STATE", "capital": "Hyderabad",
        "geo_zone": "PENINSULAR_SHIELD", "center_lat": 18.11, "center_lon": 79.02,
        "min_lat": 15.84, "max_lat": 19.92, "min_lon": 77.24, "max_lon": 81.32,
        "area_km2": 112077, "coverage_status": "GEOGRAPHICALLY_REGISTERED",
        "model_status": "INSUFFICIENT_DATA", "nrsc_covered": False,
        "districts": [{"id": "tg_hyderabad", "name": "Hyderabad", "lat": 17.3850, "lon": 78.4867}],
    },
    {
        "state_id": "chhattisgarh", "name": "Chhattisgarh", "state_type": "STATE", "capital": "Raipur",
        "geo_zone": "PENINSULAR_SHIELD", "center_lat": 21.28, "center_lon": 81.87,
        "min_lat": 17.78, "max_lat": 24.10, "min_lon": 80.24, "max_lon": 84.40,
        "area_km2": 135192, "coverage_status": "GEOGRAPHICALLY_REGISTERED",
        "model_status": "INSUFFICIENT_DATA", "nrsc_covered": False,
        "districts": [{"id": "cg_raipur", "name": "Raipur", "lat": 21.2514, "lon": 81.6296}],
    },
    {
        "state_id": "jharkhand", "name": "Jharkhand", "state_type": "STATE", "capital": "Ranchi",
        "geo_zone": "PENINSULAR_SHIELD", "center_lat": 23.61, "center_lon": 85.28,
        "min_lat": 21.97, "max_lat": 25.35, "min_lon": 83.33, "max_lon": 87.95,
        "area_km2": 79716, "coverage_status": "GEOGRAPHICALLY_REGISTERED",
        "model_status": "INSUFFICIENT_DATA", "nrsc_covered": False,
        "districts": [{"id": "jh_ranchi", "name": "Ranchi", "lat": 23.3441, "lon": 85.3096}],
    },
    {
        "state_id": "bihar", "name": "Bihar", "state_type": "STATE", "capital": "Patna",
        "geo_zone": "INDO_GANGETIC_PLAINS", "center_lat": 25.10, "center_lon": 85.31,
        "min_lat": 24.28, "max_lat": 27.52, "min_lon": 83.32, "max_lon": 88.29,
        "area_km2": 94163, "coverage_status": "GEOGRAPHICALLY_REGISTERED",
        "model_status": "INSUFFICIENT_DATA", "nrsc_covered": False,
        "districts": [{"id": "br_patna", "name": "Patna", "lat": 25.5941, "lon": 85.1376}],
    },
    {
        "state_id": "uttar_pradesh", "name": "Uttar Pradesh", "state_type": "STATE", "capital": "Lucknow",
        "geo_zone": "INDO_GANGETIC_PLAINS", "center_lat": 26.85, "center_lon": 80.95,
        "min_lat": 23.87, "max_lat": 30.41, "min_lon": 77.09, "max_lon": 84.63,
        "area_km2": 240928, "coverage_status": "GEOGRAPHICALLY_REGISTERED",
        "model_status": "INSUFFICIENT_DATA", "nrsc_covered": False,
        "districts": [{"id": "up_lucknow", "name": "Lucknow", "lat": 26.8467, "lon": 80.9462}],
    },
    {
        "state_id": "punjab", "name": "Punjab", "state_type": "STATE", "capital": "Chandigarh",
        "geo_zone": "INDO_GANGETIC_PLAINS", "center_lat": 31.15, "center_lon": 75.34,
        "min_lat": 29.55, "max_lat": 32.51, "min_lon": 73.88, "max_lon": 76.93,
        "area_km2": 50362, "coverage_status": "GEOGRAPHICALLY_REGISTERED",
        "model_status": "INSUFFICIENT_DATA", "nrsc_covered": False,
        "districts": [{"id": "pb_pathankot", "name": "Pathankot", "lat": 32.2643, "lon": 75.6421}],
    },
    {
        "state_id": "haryana", "name": "Haryana", "state_type": "STATE", "capital": "Chandigarh",
        "geo_zone": "INDO_GANGETIC_PLAINS", "center_lat": 29.06, "center_lon": 76.09,
        "min_lat": 27.65, "max_lat": 30.93, "min_lon": 74.46, "max_lon": 77.60,
        "area_km2": 44212, "coverage_status": "GEOGRAPHICALLY_REGISTERED",
        "model_status": "INSUFFICIENT_DATA", "nrsc_covered": False,
        "districts": [{"id": "hr_panchkula", "name": "Panchkula (Morni Hills)", "lat": 30.6942, "lon": 76.8606}],
    },
    {
        "state_id": "rajasthan", "name": "Rajasthan", "state_type": "STATE", "capital": "Jaipur",
        "geo_zone": "PENINSULAR_SHIELD", "center_lat": 27.02, "center_lon": 74.22,
        "min_lat": 23.06, "max_lat": 30.20, "min_lon": 69.48, "max_lon": 78.27,
        "area_km2": 342239, "coverage_status": "GEOGRAPHICALLY_REGISTERED",
        "model_status": "INSUFFICIENT_DATA", "nrsc_covered": False,
        "districts": [{"id": "rj_sirohi", "name": "Sirohi (Mount Abu)", "lat": 24.5926, "lon": 72.7156}],
    },
    {
        "state_id": "gujarat", "name": "Gujarat", "state_type": "STATE", "capital": "Gandhinagar",
        "geo_zone": "PENINSULAR_SHIELD", "center_lat": 22.26, "center_lon": 71.19,
        "min_lat": 20.12, "max_lat": 24.71, "min_lon": 68.16, "max_lon": 74.48,
        "area_km2": 196024, "coverage_status": "GEOGRAPHICALLY_REGISTERED",
        "model_status": "INSUFFICIENT_DATA", "nrsc_covered": False,
        "districts": [{"id": "gj_dang", "name": "Dang (Saputara)", "lat": 20.7500, "lon": 73.7000}],
    },
    {
        "state_id": "madhya_pradesh", "name": "Madhya Pradesh", "state_type": "STATE", "capital": "Bhopal",
        "geo_zone": "PENINSULAR_SHIELD", "center_lat": 22.97, "center_lon": 78.66,
        "min_lat": 21.08, "max_lat": 26.87, "min_lon": 74.03, "max_lon": 82.81,
        "area_km2": 308252, "coverage_status": "GEOGRAPHICALLY_REGISTERED",
        "model_status": "INSUFFICIENT_DATA", "nrsc_covered": False,
        "districts": [{"id": "mp_bhopal", "name": "Bhopal", "lat": 23.2599, "lon": 77.4126}],
    },

    # --- REMAINING UNION TERRITORIES ---
    {
        "state_id": "delhi", "name": "Delhi (NCT)", "state_type": "UNION_TERRITORY", "capital": "New Delhi",
        "geo_zone": "INDO_GANGETIC_PLAINS", "center_lat": 28.61, "center_lon": 77.21,
        "min_lat": 28.40, "max_lat": 28.88, "min_lon": 76.84, "max_lon": 77.35,
        "area_km2": 1484, "coverage_status": "GEOGRAPHICALLY_REGISTERED",
        "model_status": "INSUFFICIENT_DATA", "nrsc_covered": False,
        "districts": [{"id": "dl_new_delhi", "name": "New Delhi", "lat": 28.6139, "lon": 77.2090}],
    },
    {
        "state_id": "chandigarh", "name": "Chandigarh", "state_type": "UNION_TERRITORY", "capital": "Chandigarh",
        "geo_zone": "INDO_GANGETIC_PLAINS", "center_lat": 30.73, "center_lon": 76.78,
        "min_lat": 30.67, "max_lat": 30.79, "min_lon": 76.70, "max_lon": 76.85,
        "area_km2": 114, "coverage_status": "GEOGRAPHICALLY_REGISTERED",
        "model_status": "INSUFFICIENT_DATA", "nrsc_covered": False,
        "districts": [{"id": "ch_chandigarh", "name": "Chandigarh", "lat": 30.7333, "lon": 76.7794}],
    },
    {
        "state_id": "puducherry", "name": "Puducherry", "state_type": "UNION_TERRITORY", "capital": "Puducherry",
        "geo_zone": "EASTERN_GHATS", "center_lat": 11.94, "center_lon": 79.81,
        "min_lat": 10.90, "max_lat": 16.75, "min_lon": 75.50, "max_lon": 82.25,
        "area_km2": 490, "coverage_status": "GEOGRAPHICALLY_REGISTERED",
        "model_status": "INSUFFICIENT_DATA", "nrsc_covered": False,
        "districts": [{"id": "py_puducherry", "name": "Puducherry", "lat": 11.9416, "lon": 79.8083}],
    },
    {
        "state_id": "andaman_nicobar", "name": "Andaman and Nicobar Islands", "state_type": "UNION_TERRITORY", "capital": "Sri Vijaya Puram (Port Blair)",
        "geo_zone": "ISLANDS", "center_lat": 11.62, "center_lon": 92.73,
        "min_lat": 6.75, "max_lat": 13.68, "min_lon": 92.18, "max_lon": 93.95,
        "area_km2": 8249, "coverage_status": "MODEL_CALIBRATION_PENDING",
        "model_status": "MODEL_CALIBRATION_PENDING", "nrsc_covered": False,
        "districts": [{"id": "an_south_andaman", "name": "South Andaman", "lat": 11.6234, "lon": 92.7265}],
    },
    {
        "state_id": "lakshadweep", "name": "Lakshadweep", "state_type": "UNION_TERRITORY", "capital": "Kavaratti",
        "geo_zone": "ISLANDS", "center_lat": 10.57, "center_lon": 72.64,
        "min_lat": 8.25, "max_lat": 11.70, "min_lon": 71.70, "max_lon": 73.70,
        "area_km2": 32, "coverage_status": "GEOGRAPHICALLY_REGISTERED",
        "model_status": "INSUFFICIENT_DATA", "nrsc_covered": False,
        "districts": [{"id": "ld_kavaratti", "name": "Lakshadweep", "lat": 10.5669, "lon": 72.6420}],
    },
    {
        "state_id": "dadra_nagar_haveli_daman_diu", "name": "Dadra and Nagar Haveli and Daman and Diu", "state_type": "UNION_TERRITORY", "capital": "Daman",
        "geo_zone": "WESTERN_GHATS", "center_lat": 20.40, "center_lon": 72.83,
        "min_lat": 20.04, "max_lat": 20.73, "min_lon": 70.92, "max_lon": 73.22,
        "area_km2": 603, "coverage_status": "GEOGRAPHICALLY_REGISTERED",
        "model_status": "INSUFFICIENT_DATA", "nrsc_covered": False,
        "districts": [{"id": "dn_silvassa", "name": "Dadra and Nagar Haveli", "lat": 20.2737, "lon": 73.0169}],
    },
]


def get_india_registry_summary():
    states_count = sum(1 for s in INDIA_STATES_AND_UTS if s["state_type"] == "STATE")
    uts_count = sum(1 for s in INDIA_STATES_AND_UTS if s["state_type"] == "UNION_TERRITORY")
    return {
        "total_entities": len(INDIA_STATES_AND_UTS),
        "states_count": states_count,
        "union_territories_count": uts_count,
    }
