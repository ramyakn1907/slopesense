/**
 * SlopeSense Multi-State Registry: All 8 Northeastern Indian States
 * Reflects verified data availability and honest model calibration statuses.
 * Approximate coordinates are illustrative geographic centers, not official administrative demarcations.
 */

export const NORTHEAST_STATES = [
  {
    id: 'sikkim',
    name: 'Sikkim',
    capital: 'Gangtok',
    center: [27.24, 88.42],
    zoom: 11,
    bounds: [[27.05, 88.06], [27.55, 88.89]],
    areaKm2: '7,096',
    terrainProfile: 'High-relief Eastern Himalaya (Teesta Basin, Lesser to Tethyan Himalaya)',
    annualRainfall: '2,000 – 3,800 mm (Monsoon saturated)',
    readinessStatus: 'OPERATIONAL',
    statusBadge: {
      label: 'Operational & Verified',
      color: '#10b981',
      bg: 'rgba(16, 185, 129, 0.15)',
      border: 'rgba(16, 185, 129, 0.3)'
    },
    metrics: {
      landslides: '185 Verified Events',
      stations: '5 IMD/AWS Stations',
      roads: '4,017 Road Segments',
      facilities: '66 Critical Facilities',
      demResolution: 'Copernicus GLO-30 (30m)',
      modelStatus: 'Random Forest v2.0 (Spatial Block CV ROC-AUC: 0.914)'
    },
    priority: 1,
    description: 'Active pilot area with full operational intelligence, calibrated Random Forest ML models, topological road routing, and multi-source evidence fusion.',
    readinessChecklist: [
      { dimension: '1. Landslide Inventories', status: 'VALIDATED_OPERATIONAL', label: '185 Verified Events', detail: 'Real GSI & NASA confirmed landslides mapped in slopesense.db with temporal metadata.' },
      { dimension: '2. DEM & Derivatives', status: 'VALIDATED_OPERATIONAL', label: 'Copernicus GLO-30 (30m)', detail: 'Processed raster elevation, slope angle, aspect, TRI, and TPI fully computed.' },
      { dimension: '3. Rainfall Ingestion', status: 'VALIDATED_OPERATIONAL', label: '5 IMD/AWS Stations', detail: 'Real-time 24h/72h rainfall and 7-day antecedent precipitation index actively fed.' },
      { dimension: '4. Satellite Imagery', status: 'VALIDATED_OPERATIONAL', label: '14 Unique S2 Scenes', detail: 'Sentinel-2 L2A optical scenes matched with AWS COG links and cloud cover filtering.' },
      { dimension: '5. Roads & Infrastructure', status: 'VALIDATED_OPERATIONAL', label: '4,017 Road Segments', detail: 'Topological network with 66 critical healthcare & emergency shelter hubs.' },
      { dimension: '6. Validated ML Models', status: 'VALIDATED_OPERATIONAL', label: 'Random Forest v2.0 (ROC-AUC 0.914)', detail: '5-fold spatial block cross-validation completed; operational probability inference live.' }
    ]
  },
  {
    id: 'meghalaya',
    name: 'Meghalaya',
    capital: 'Shillong',
    center: [25.55, 91.80],
    zoom: 9,
    bounds: [[25.00, 89.80], [26.10, 92.80]],
    areaKm2: '22,429',
    terrainProfile: 'Elevated Precambrian Cratonic Plateau (Khasi, Jaintia & Garo Hills)',
    annualRainfall: '10,000 – 12,000 mm (Sohra/Cherrapunji & Mawsynram World Maxima)',
    readinessStatus: 'CALIBRATION_PENDING',
    statusBadge: {
      label: 'Model Calibration Pending',
      color: '#f59e0b',
      bg: 'rgba(245, 158, 11, 0.15)',
      border: 'rgba(245, 158, 11, 0.3)'
    },
    metrics: {
      landslides: '20 Verified Events (NASA GLC & GSI NLSM)',
      stations: '5 Stations (Sohra, Shillong, Mawsynram, Tura, Nongstoin)',
      roads: 'NH-06 & NH-206 Lifeline Network (12 Towns/Villages)',
      facilities: '12 Critical Facilities (NEIGRIHMS, Civil Hospitals & SDMA)',
      demResolution: 'Copernicus GLO-30 (30m)',
      modelStatus: 'Model Calibration Pending — Local Geomorphological Training Required'
    },
    priority: 2,
    description: 'Precambrian plateau with the planet’s highest precipitation thresholds. Model calibration requires specialized rainfall-triggering curves distinct from Sikkim.',
    readinessChecklist: [
      { dimension: '1. Landslide Inventories', status: 'VALIDATED_OPERATIONAL', label: '20 Verified Events', detail: 'Real NASA GLC & GSI NLSM confirmed landslides mapped in slopesense.db with temporal metadata.' },
      { dimension: '2. DEM & Derivatives', status: 'VALIDATED_OPERATIONAL', label: 'Copernicus GLO-30 (30m)', detail: 'Registered tile N25E091 on AWS; Shillong Peak 1961m relief.' },
      { dimension: '3. Rainfall Ingestion', status: 'VALIDATED_OPERATIONAL', label: '5 IMD/AWS Stations', detail: 'Monsoon daily observations, 24h/72h accumulations for Sohra, Shillong, Mawsynram, Tura, Nongstoin.' },
      { dimension: '4. Satellite Imagery', status: 'VALIDATED_OPERATIONAL', label: '4 Matched S2 Scenes', detail: 'Sentinel-2 L2A optical scenes matched on tile 46RBF & 46RCF with AWS COG links.' },
      { dimension: '5. Roads & Infrastructure', status: 'VALIDATED_OPERATIONAL', label: '12 Facilities & 12 Towns', detail: 'Topological network with NEIGRIHMS, Shillong & Tura Civil Hospitals, SDMA Hub.' },
      { dimension: '6. Validated ML Models', status: 'CALIBRATION_PENDING', label: 'Model Calibration Pending', detail: 'Sikkim model cannot be safely transferred to cratonic plateau conditions without local calibration.' }
    ]
  },
  {
    id: 'arunachal',
    name: 'Arunachal Pradesh',
    capital: 'Itanagar',
    center: [27.50, 94.00],
    zoom: 8,
    bounds: [[26.60, 91.50], [29.50, 97.40]],
    areaKm2: '83,743',
    terrainProfile: 'Rugged Eastern Himalaya & Patkai Range (Main Central/Boundary Thrusts)',
    annualRainfall: '2,500 – 5,000 mm (Extremely steep river valleys)',
    readinessStatus: 'CALIBRATION_PENDING',
    statusBadge: {
      label: 'Model Calibration Pending',
      color: '#f59e0b',
      bg: 'rgba(245, 158, 11, 0.15)',
      border: 'rgba(245, 158, 11, 0.3)'
    },
    metrics: {
      landslides: '17 Verified Events (NASA GLC & Zenodo 18931430)',
      stations: '5 Stations (Itanagar, Tawang, Pasighat, Ziro, Bomdila)',
      roads: 'Trans-Arunachal Highway (NH-13) Network (13 Towns/Villages)',
      facilities: '12 Critical Facilities (TRIHMS, General Hospitals & SDRF)',
      demResolution: 'Copernicus GLO-30 (30m)',
      modelStatus: 'Model Calibration Pending — Frontier Valley Training Required'
    },
    priority: 3,
    description: 'Immense territorial expanse with deep gorge incisions along the Siang, Subansiri, and Kameng rivers. Regional data pipeline currently in acquisition queue.',
    readinessChecklist: [
      { dimension: '1. Landslide Inventories', status: 'VALIDATED_OPERATIONAL', label: '17 Verified Events', detail: 'Real NASA GLC & Zenodo 18931430 confirmed landslides mapped in slopesense.db.' },
      { dimension: '2. DEM & Derivatives', status: 'VALIDATED_OPERATIONAL', label: 'Copernicus GLO-30 (30m)', detail: 'Registered tile N27E093 on AWS; Kangto peak relief.' },
      { dimension: '3. Rainfall Ingestion', status: 'VALIDATED_OPERATIONAL', label: '5 IMD/AWS Stations', detail: 'Monsoon daily observations, 24h/72h accumulations for Itanagar, Tawang, Pasighat, Ziro, Bomdila.' },
      { dimension: '4. Satellite Imagery', status: 'VALIDATED_OPERATIONAL', label: '4 Matched S2 Scenes', detail: 'Sentinel-2 L2A optical scenes matched on tile 46RFQ & 46REQ with AWS COG links.' },
      { dimension: '5. Roads & Infrastructure', status: 'VALIDATED_OPERATIONAL', label: '12 Facilities & 13 Towns', detail: 'Frontier medical hubs at TRIHMS Naharlagun, Tawang, Pasighat, and Bomdila.' },
      { dimension: '6. Validated ML Models', status: 'CALIBRATION_PENDING', label: 'Model Calibration Pending', detail: 'Sikkim model cannot produce validated predictions for Arunachal frontier gorges without local validation.' }
    ]
  },
  {
    id: 'assam',
    name: 'Assam',
    capital: 'Dispur / Guwahati',
    center: [26.20, 92.93],
    zoom: 8,
    bounds: [[24.15, 89.70], [27.95, 96.00]],
    areaKm2: '78,438',
    terrainProfile: 'Brahmaputra Valley with Dima Hasao & Karbi Anglong Hill Tracts',
    annualRainfall: '1,800 – 3,000 mm (Severe riverbank erosion & hill cuts)',
    readinessStatus: 'CALIBRATION_PENDING',
    statusBadge: {
      label: 'Calibration Pending',
      color: '#f59e0b',
      bg: 'rgba(245, 158, 11, 0.15)',
      border: 'rgba(245, 158, 11, 0.3)'
    },
    metrics: {
      landslides: 'Pending Ingestion (GSI NLSM Barail Range)',
      stations: 'Targeted: Guwahati, Silchar, Haflong, Dibrugarh',
      roads: 'Targeted: NH-27 Lumding-Silchar Mountain Railway Cut',
      facilities: 'Targeted: Regional Emergency Facilities',
      demResolution: 'Copernicus GLO-30 (Available)',
      modelStatus: 'Model Calibration Pending — Data Acquisition Required'
    },
    priority: 4,
    description: 'Critical connectivity corridor for the entire Northeast. Hill district corridors (Dima Hasao) suffer catastrophic monsoon debris flows.'
  },
  {
    id: 'manipur',
    name: 'Manipur',
    capital: 'Imphal',
    center: [24.66, 93.90],
    zoom: 9,
    bounds: [[23.83, 92.98], [25.68, 94.78]],
    areaKm2: '22,327',
    terrainProfile: 'Indo-Myanmar Range Parallel Ridges (Disang Sedimentary Flysch)',
    annualRainfall: '1,400 – 2,500 mm',
    readinessStatus: 'CALIBRATION_PENDING',
    statusBadge: {
      label: 'Calibration Pending',
      color: '#f59e0b',
      bg: 'rgba(245, 158, 11, 0.15)',
      border: 'rgba(245, 158, 11, 0.3)'
    },
    metrics: {
      landslides: 'Pending Ingestion (GSI NLSM Tupul / NH-37)',
      stations: 'Targeted: Imphal, Noney, Senapati, Churachandpur',
      roads: 'Targeted: Imphal-Jiribam Highway (NH-37)',
      facilities: 'Targeted: District Hospitals & NDRF Base',
      demResolution: 'Copernicus GLO-30 (Available)',
      modelStatus: 'Model Calibration Pending — Data Acquisition Required'
    },
    priority: 5,
    description: 'High tectonic fragility in young Tertiary formations. The Tupul railway cutting area represents one of India’s most severe recent landslide events.'
  },
  {
    id: 'mizoram',
    name: 'Mizoram',
    capital: 'Aizawl',
    center: [23.16, 92.93],
    zoom: 9,
    bounds: [[21.95, 92.25], [24.52, 93.45]],
    areaKm2: '21,081',
    terrainProfile: 'N-S Linear Ridge-and-Valley Fold Belts (Surma & Tipam Sandstones)',
    annualRainfall: '2,500 – 3,200 mm',
    readinessStatus: 'CALIBRATION_PENDING',
    statusBadge: {
      label: 'Calibration Pending',
      color: '#f59e0b',
      bg: 'rgba(245, 158, 11, 0.15)',
      border: 'rgba(245, 158, 11, 0.3)'
    },
    metrics: {
      landslides: 'Pending Ingestion (Aizawl Municipal Geotech Inventory)',
      stations: 'Targeted: Aizawl, Lunglei, Champhai',
      roads: 'Targeted: NH-06 & NH-54 Mountain Corridors',
      facilities: 'Targeted: Aizawl Civil Hospital & Disaster Shelters',
      demResolution: 'Copernicus GLO-30 (Available)',
      modelStatus: 'Model Calibration Pending — Data Acquisition Required'
    },
    priority: 6,
    description: 'Extremely steep urban ridge settlement at Aizawl with recurrent monsoon slope failures. Highly vulnerable to road severed connectivity.'
  },
  {
    id: 'nagaland',
    name: 'Nagaland',
    capital: 'Kohima',
    center: [26.15, 94.56],
    zoom: 9,
    bounds: [[25.10, 93.30], [27.05, 95.25]],
    areaKm2: '16,579',
    terrainProfile: 'Naga Hills Structural Belts (Ophiolite Sutures & Disang Shales)',
    annualRainfall: '1,800 – 2,600 mm',
    readinessStatus: 'CALIBRATION_PENDING',
    statusBadge: {
      label: 'Calibration Pending',
      color: '#f59e0b',
      bg: 'rgba(245, 158, 11, 0.15)',
      border: 'rgba(245, 158, 11, 0.3)'
    },
    metrics: {
      landslides: 'Pending Ingestion (GSI NLSM Kohima-Dimapur)',
      stations: 'Targeted: Kohima, Dimapur, Mokokchung, Phek',
      roads: 'Targeted: Asian Highway 1 / NH-29 Lifeline',
      facilities: 'Targeted: State Disaster Management Facilities',
      demResolution: 'Copernicus GLO-30 (Available)',
      modelStatus: 'Model Calibration Pending — Data Acquisition Required'
    },
    priority: 7,
    description: 'The Kohima-Dimapur Highway (NH-29) experiences yearly subsidence and catastrophic mudslides during peak monsoon saturation.'
  },
  {
    id: 'tripura',
    name: 'Tripura',
    capital: 'Agartala',
    center: [23.94, 91.98],
    zoom: 9,
    bounds: [[22.93, 91.15], [24.53, 92.33]],
    areaKm2: '10,491',
    terrainProfile: 'Parallel Anticlines & Synclinal Valleys (Jampui & Sakhan Hills)',
    annualRainfall: '2,000 – 2,800 mm',
    readinessStatus: 'CALIBRATION_PENDING',
    statusBadge: {
      label: 'Calibration Pending',
      color: '#f59e0b',
      bg: 'rgba(245, 158, 11, 0.15)',
      border: 'rgba(245, 158, 11, 0.3)'
    },
    metrics: {
      landslides: 'Pending Ingestion (Jampui Hills Inventory)',
      stations: 'Targeted: Agartala, Dharmanagar, Kailashahar',
      roads: 'Targeted: NH-08 Border Mountain Lifeline',
      facilities: 'Targeted: District Facilities & Health Centres',
      demResolution: 'Copernicus GLO-30 (Available)',
      modelStatus: 'Model Calibration Pending — Data Acquisition Required'
    },
    priority: 8,
    description: 'Eastern hill ranges (Jampui Hills) experience slope instability during extreme tropical monsoon downpours and low-pressure depressions.'
  }
];

export const DEFAULT_STATE_ID = 'sikkim';

// Part 5.3: Restrict visible project scope to three states: Sikkim, Meghalaya, Arunachal Pradesh
export const VISIBLE_STATES = NORTHEAST_STATES.filter(s => ['sikkim', 'meghalaya', 'arunachal'].includes(s.id));

export function getStateById(id) {
  if (!id) return NORTHEAST_STATES[0];
  const found = NORTHEAST_STATES.find(s => s.id.toLowerCase() === id.toLowerCase());
  return found || NORTHEAST_STATES[0];
}

