"""
SlopeSense Automated Backend Verification Tests (Phase 9 / Section 20)
Tests all core REST endpoints using FastAPI TestClient:
- Health and system statistics
- Dataset registry
- Landslide inventory
- Monitored slopes & infrastructure
- ML risk prediction inference
- Scenario simulation & Digital Twin
- Satellite intelligence
- Proximity impact assessment
- Alerts acknowledgment lifecycle
- Citizen report submission
- Emergency inspection ranking
- AI Disaster Copilot retrieval
"""

import sys
import os
import unittest
from fastapi.testclient import TestClient

# Ensure backend directory is in path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from main import app

client = TestClient(app)

class TestSlopeSenseAPI(unittest.TestCase):
    
    def test_01_health(self):
        res = client.get("/api/health")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["status"], "healthy")
        self.assertTrue(data["model_loaded"])
        print("[PASS] Health endpoint OK (Model loaded)")

    def test_02_stats(self):
        res = client.get("/api/system/stats")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertGreaterEqual(data["historical_landslide_events"], 180)
        self.assertGreaterEqual(data["critical_facilities_mapped"], 60)
        self.assertGreaterEqual(data["settlements_mapped"], 100)
        print(f"[PASS] Stats OK ({data['historical_landslide_events']} landslides, {data['critical_facilities_mapped']} facilities, {data['settlements_mapped']} settlements)")

    def test_03_datasets(self):
        res = client.get("/api/datasets")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertGreaterEqual(data["count"], 5)
        print(f"[PASS] Datasets registry OK ({data['count']} registered sources)")

    def test_04_landslides(self):
        res = client.get("/api/landslides?limit=50")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(len(data["events"]), 50)
        first_ev = data["events"][0]
        self.assertIn("latitude", first_ev)
        self.assertIn("longitude", first_ev)
        self.assertEqual(first_ev["verification_status"], "SOURCE_CONFIRMED")
        print("[PASS] Real Sikkim landslide inventory OK")

    def test_05_slopes(self):
        res = client.get("/api/slopes")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertGreaterEqual(data["count"], 5)
        top_slope = data["slopes"][0]
        self.assertIn("hazard_level", top_slope)
        print(f"[PASS] Monitored slopes OK (Top slope: {top_slope['name']})")

    def test_06_ml_prediction(self):
        payload = {
            "slope_deg": 41.5,
            "elevation_m": 1250.0,
            "aspect_deg": 185.0,
            "tri": 3.5,
            "tpi": 4.0,
            "precip_24h_mm": 95.0,
            "precip_48h_mm": 160.0,
            "precip_72h_mm": 210.0,
            "api_7d_mm": 130.0,
            "dist_to_road_m": 45.0
        }
        res = client.post("/api/predict/risk", json=payload)
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("landslide_hazard_score", data)
        self.assertIn(data["current_hazard_level"], ["LOW", "MODERATE", "HIGH", "CRITICAL"])
        self.assertGreater(len(data["top_contributing_factors"]), 0)
        print(f"[PASS] ML Risk Prediction OK (Score: {data['landslide_hazard_score']}, Level: {data['current_hazard_level']})")

    def test_07_scenario_simulator(self):
        payload = {
            "slope_id": "SLOPE_001",
            "sim_precip_24h_mm": 120.0,
            "sim_precip_48h_mm": 220.0,
            "sim_precip_72h_mm": 310.0,
            "sim_api_7d_mm": 180.0,
            "notes": "Testing extreme monsoon downpour"
        }
        res = client.post("/api/simulator/scenario", json=payload)
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["provenance"], "SIMULATED")
        self.assertIn("delta_hazard", data["simulated"])
        print(f"[PASS] Digital Twin Simulator OK (Baseline vs Simulated Delta: {data['simulated']['delta_hazard']})")

    def test_08_satellite_matches(self):
        res = client.get("/api/satellite/matches")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertGreaterEqual(data["count"], 10)
        self.assertEqual(data["matches"][0]["satellite"], "Sentinel-2")
        print(f"[PASS] Satellite matches OK ({data['count']} matched Sentinel scenes)")

    def test_09_impact_assessment(self):
        payload = {
            "latitude": 27.2319,
            "longitude": 88.4971,
            "buffer_meters": 2000.0,
            "road_closure_sim": True,
            "closed_road_name": "NH-10 Corridor"
        }
        res = client.post("/api/impact/assess", json=payload)
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("exposed_critical_facilities", data)
        self.assertIn("road_closure_simulation", data)
        print(f"[PASS] Impact Assessment OK ({len(data['exposed_critical_facilities'])} facilities in 2km buffer)")

    def test_10_alerts(self):
        res = client.get("/api/alerts")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertGreaterEqual(data["count"], 2)
        # Test acknowledge
        alert_id = data["alerts"][0]["alert_id"]
        ack_res = client.post(f"/api/alerts/{alert_id}/acknowledge", json={"acknowledged_by": "Test Officer"})
        self.assertEqual(ack_res.status_code, 200)
        print("[PASS] Early Warning Alerts & Acknowledgment Lifecycle OK")

    def test_11_citizen_reporting(self):
        payload = {
            "category": "Ground Cracks",
            "description": "Observed 10m tensile ground crack near retaining wall.",
            "latitude": 27.165,
            "longitude": 88.365,
            "location_name": "Namchi Hill Road",
            "observation_time": "2026-10-18T10:00:00",
            "reporter_name": "P. Sharma"
        }
        res = client.post("/api/citizen-reports", json=payload)
        self.assertEqual(res.status_code, 201)
        data = res.json()
        self.assertIn("report_id", data)
        print(f"[PASS] Citizen Report Submission OK (Report ID: {data['report_id']})")

    def test_12_copilot(self):
        payload = {"query": "Which monitored locations have the highest estimated risk in Sikkim?"}
        res = client.post("/api/copilot/query", json=payload)
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("Singtam", data["answer"])
        self.assertGreater(len(data["sources_cited"]), 0)
        print(f"[PASS] AI Disaster Copilot Retrieval OK (Sources: {data['sources_cited']})")

    # ==================== PHASE 1 NEW FEATURE TESTS ====================

    def test_13_citizen_photo_upload_and_validation(self):
        # 1. Reject invalid file extension
        bad_txt = b"This is a text file not an image."
        res_bad_ext = client.post(
            "/api/citizen-reports/upload-photo",
            files={"file": ("hazard.txt", bad_txt, "text/plain")}
        )
        self.assertEqual(res_bad_ext.status_code, 400)
        self.assertIn("Unsupported file format", res_bad_ext.json()["detail"])

        # 2. Reject fake image with wrong magic bytes
        fake_png = b"Not a real PNG header content."
        res_fake = client.post(
            "/api/citizen-reports/upload-photo",
            files={"file": ("fake.png", fake_png, "image/png")}
        )
        self.assertEqual(res_fake.status_code, 400)
        self.assertIn("Magic bytes validation failed", res_fake.json()["detail"])

        # 3. Accept valid JPEG with valid magic bytes
        valid_jpeg = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x01\x00H\x00H\x00\x00\xff\xdb\x00C\x00" + b"\x00" * 200
        res_valid = client.post(
            "/api/citizen-reports/upload-photo",
            files={"file": ("field_tension_crack.jpg", valid_jpeg, "image/jpeg")}
        )
        self.assertEqual(res_valid.status_code, 200)
        upload_data = res_valid.json()
        self.assertIn("photo_filename", upload_data)
        self.assertIn("photo_url", upload_data)
        photo_filename = upload_data["photo_filename"]

        # 4. Fetch the uploaded photo via safe endpoint
        res_photo = client.get(f"/api/citizen-reports/photos/{photo_filename}")
        self.assertEqual(res_photo.status_code, 200)
        self.assertEqual(res_photo.headers["content-type"], "image/jpeg")

        # 5. Reject invalid filename / path traversal attempt
        res_traversal = client.get("/api/citizen-reports/photos/evil..name.jpg")
        self.assertEqual(res_traversal.status_code, 400)
        print("[PASS] Feature 1: Safe Photo Upload, Magic Bytes Validation & File Retrieval OK")

    def test_14_citizen_report_authorized_review(self):
        # Submit report
        rep_payload = {
            "category": "Slope crack or ground movement",
            "description": "5-meter tension crack observed on uphill road shoulder.",
            "latitude": 27.24,
            "longitude": 88.51,
            "location_name": "Singtam Bypass Section B",
            "observation_time": "2026-10-24T12:00:00",
            "reporter_name": "Field Volunteer",
            "photo_filename": "sample_crack.jpg"
        }
        res_rep = client.post("/api/citizen-reports", json=rep_payload)
        self.assertEqual(res_rep.status_code, 201)
        rep_id = res_rep.json()["report_id"]

        # Unauthorized review attempt without X-Auth-Role header (Must return 403)
        res_unauth = client.patch(
            f"/api/citizen-reports/{rep_id}",
            json={"status": "VERIFIED", "reviewer_notes": "Looks confirmed", "verified_by": "Unknown User"}
        )
        self.assertEqual(res_unauth.status_code, 403)
        self.assertIn("Unauthorized", res_unauth.json()["detail"])

        # Authorized review transition to UNDER_REVIEW
        res_review = client.patch(
            f"/api/citizen-reports/{rep_id}",
            headers={"X-Auth-Role": "duty_engineer"},
            json={"status": "UNDER_REVIEW", "reviewer_notes": "Geotechnical team dispatched for site inspection.", "verified_by": "Eng. Karma Bhutia"}
        )
        self.assertEqual(res_review.status_code, 200)
        self.assertEqual(res_review.json()["status"], "UNDER_REVIEW")
        self.assertGreaterEqual(len(res_review.json()["review_history"]), 2)

        # Authorized review transition to VERIFIED
        res_verified = client.patch(
            f"/api/citizen-reports/{rep_id}",
            headers={"X-Auth-Role": "authorized_officer"},
            json={"status": "VERIFIED", "reviewer_notes": "Site inspection confirmed active tension crack; culvert clearing ordered.", "verified_by": "Divisional Officer"}
        )
        self.assertEqual(res_verified.status_code, 200)
        self.assertEqual(res_verified.json()["status"], "VERIFIED")
        print("[PASS] Feature 1: Authorized Review Workflow & Audit Trail (SUBMITTED -> UNDER_REVIEW -> VERIFIED) OK")

    def test_15_voice_guided_evacuation(self):
        # Test location-based voice guidance
        payload = {"slope_id": "SLOPE_002"}
        res = client.post("/api/copilot/voice-guidance", json=payload)
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("spoken_script", data)
        self.assertIn("actionable_protocols", data)
        self.assertIn("nearest_emergency_centres", data)
        self.assertIn("data_limitations", data)
        self.assertFalse(data["is_official_evacuation_order"])
        self.assertIn("Singtam", data["spoken_script"])
        self.assertGreater(len(data["nearest_emergency_centres"]), 0)
        print("[PASS] Feature 2: English Voice-Guided Evacuation with Safety Protocols & Honest Disclaimers OK")

    def test_16_warning_workflow_lifecycle(self):
        # 1. Create a Draft warning for a unique slope
        draft_payload = {
            "slope_id": "TEST_SLOPE_99",
            "location_name": "Rangpo Border Link Corridor",
            "severity": "WARNING",
            "hazard_score": 0.74,
            "message": "Continuous rainfall has saturated lower colluvium slope.",
            "recommended_action": "Deploy patrol vehicle and monitor toe drainage.",
            "evidence_sources": ["Copernicus DEM 30m", "IMD Rainfall Gauge RF01"],
            "missing_stale_inputs": ["Piezometric groundwater sensor"]
        }
        res_draft = client.post("/api/alerts/draft", json=draft_payload)
        self.assertEqual(res_draft.status_code, 201)
        alt_id = res_draft.json()["alert_id"]
        self.assertEqual(res_draft.json()["workflow_status"], "DRAFT")

        # 2. Duplicate warning prevention: trying to create second active warning on same slope must return 409
        res_dup = client.post("/api/alerts/draft", json=draft_payload)
        self.assertEqual(res_dup.status_code, 409)
        self.assertIn("Duplicate warning prevented", res_dup.json()["detail"])

        # 3. Review warning (requires X-Auth-Role)
        res_unauth_review = client.post(f"/api/alerts/{alt_id}/review", json={"reviewer_name": "Test Officer"})
        self.assertEqual(res_unauth_review.status_code, 403)

        res_review = client.post(
            f"/api/alerts/{alt_id}/review",
            headers={"X-Auth-Role": "duty_engineer"},
            json={"reviewer_name": "Eng. S. Lepcha"}
        )
        self.assertEqual(res_review.status_code, 200)
        self.assertEqual(res_review.json()["workflow_status"], "UNDER_REVIEW")

        # 4. Officially issue warning (requires X-Auth-Role)
        res_issue = client.post(
            f"/api/alerts/{alt_id}/issue",
            headers={"X-Auth-Role": "authorized_officer"},
            json={"issuer_name": "State Disaster Management Commissioner"}
        )
        self.assertEqual(res_issue.status_code, 200)
        self.assertEqual(res_issue.json()["workflow_status"], "ISSUED")
        self.assertIn("delivery_status", res_issue.json())
        self.assertEqual(res_issue.json()["delivery_status"]["external_sms_gateway"], "UNCONFIGURED_TRANSPARENT_NOTICE")

        # 5. Escalate to CRITICAL (requires X-Auth-Role)
        res_esc = client.post(f"/api/alerts/{alt_id}/escalate", headers={"X-Auth-Role": "authorized_officer"})
        self.assertEqual(res_esc.status_code, 200)
        self.assertEqual(res_esc.json()["severity"], "CRITICAL")

        # 6. Acknowledge alert
        res_ack = client.post(f"/api/alerts/{alt_id}/acknowledge", json={"acknowledged_by": "Rangpo Checkpost Duty Guard"})
        self.assertEqual(res_ack.status_code, 200)
        self.assertEqual(res_ack.json()["ack_status"], "ACKNOWLEDGED")

        # 7. Resolve alert (requires X-Auth-Role)
        res_resolve = client.post(
            f"/api/alerts/{alt_id}/resolve",
            headers={"X-Auth-Role": "authorized_officer"},
            json={"resolved_by": "Collectorate Taskforce", "resolution_notes": "Slope stabilization mesh installed and rainfall receded below threshold."}
        )
        self.assertEqual(res_resolve.status_code, 200)
        self.assertEqual(res_resolve.json()["workflow_status"], "RESOLVED")
        print("[PASS] Feature 3: Automated Warning Lifecycle (DRAFT -> UNDER_REVIEW -> ISSUED -> ACK -> RESOLVED) & Duplicate Guard OK")

    def test_17_route_planner_and_emergency_centres(self):
        # 1. Topological route calculation between Namchi (27.1664, 88.3558) and Singtam (27.2356, 88.4983)
        route_req = {
            "origin_lat": 27.1664,
            "origin_lon": 88.3558,
            "dest_lat": 27.2356,
            "dest_lon": 88.4983,
            "avoid_hazards": True
        }
        res_route = client.post("/api/impact/route-planner", json=route_req)
        self.assertEqual(res_route.status_code, 200)
        route_data = res_route.json()
        self.assertTrue(route_data["route_found"])
        self.assertGreater(route_data["distance_km"], 20.0) # Real Sikkim road path distance
        self.assertGreater(route_data["estimated_minutes"], 30.0)
        self.assertGreater(len(route_data["coordinates"]), 100)
        self.assertEqual(route_data["provenance"], "GRAPH_ROUTED_OSM_VECTOR")

        # 2. Disconnected / out of network coordinates should return honest disconnection limitation
        disc_req = {
            "origin_lat": 27.80, # Far North high Himalayan peak without road network
            "origin_lon": 88.20,
            "dest_lat": 27.1664,
            "dest_lon": 88.3558,
            "avoid_hazards": False
        }
        res_disc = client.post("/api/impact/route-planner", json=disc_req)
        self.assertEqual(res_disc.status_code, 200)
        self.assertFalse(res_disc.json()["route_found"])
        self.assertIn("reason", res_disc.json())

        # 3. Emergency Centres list with shelter capacity data gap disclosure
        res_centres = client.get("/api/impact/emergency-centres")
        self.assertEqual(res_centres.status_code, 200)
        centres_data = res_centres.json()
        self.assertGreater(centres_data["count"], 20)
        first_centre = centres_data["emergency_centres"][0]
        self.assertEqual(first_centre["shelter_capacity"], "DATA_GAP_UNAVAILABLE")
        self.assertIn("shelter_capacity_disclosure", first_centre)
        print("[PASS] Feature 4: Topological Dijkstra Routing, Real Disconnection Guard & Emergency Centres OK")

    def test_18_risk_fusion_explainability(self):
        payload = {
            "slope_deg": 39.0,
            "elevation_m": 1400.0,
            "aspect_deg": 190.0,
            "tri": 3.8,
            "tpi": 2.5,
            "precip_24h_mm": 110.0,
            "precip_48h_mm": 180.0,
            "precip_72h_mm": 240.0,
            "api_7d_mm": 140.0,
            "dist_to_road_m": 35.0
        }
        res = client.post("/api/predict/risk", json=payload)
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("evidence_breakdown", data)
        ev = data["evidence_breakdown"]
        # Verify 7 distinct evidence categories
        expected_cats = [
            "1_DIRECT_OBSERVATION", "2_PROCESSED_MEASUREMENT", "3_HISTORICAL_RECORD",
            "4_MODEL_ESTIMATE", "5_SIMULATED_SCENARIO", "6_UNVERIFIED_CITIZEN_REPORT", "7_MISSING_EVIDENCE"
        ]
        for cat in expected_cats:
            self.assertIn(cat, ev)
        self.assertEqual(ev["7_MISSING_EVIDENCE"]["status"], "UNAVAILABLE_DATA_GAPS")
        self.assertIn("plain_language_explanation", data)
        self.assertIn("uncertainty_and_limitations", data)
        self.assertIn("data_freshness", data)
        print("[PASS] Feature 5: Explainable 7-Category Risk Fusion & Sensor Data Gap Disclosures OK")

    def test_19_consequence_impact_prioritization(self):
        payload = {
            "latitude": 27.2356,
            "longitude": 88.4983,
            "buffer_meters": 2500.0,
            "assessment_mode": "REAL_WORLD_ASSESSMENT"
        }
        res = client.post("/api/impact/assess", json=payload)
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("prioritized_inspection_queue", data)
        self.assertIn("exposed_settlements", data)
        self.assertGreater(len(data["prioritized_inspection_queue"]), 0)

        # Check prioritization ranking has scores and tiers
        top_asset = data["prioritized_inspection_queue"][0]
        self.assertIn("calculated_priority_score", top_asset)
        self.assertIn("recommended_dispatch_tier", top_asset)
        self.assertIn("priority_criteria", top_asset)

        # Check settlement population disclosure (honest data gap)
        if data["exposed_settlements"]:
            s0 = data["exposed_settlements"][0]
            self.assertIn("population_exposure", s0)
            self.assertIn("population_disclosure", s0)

        print("[PASS] Feature 6: Consequence Impact Prioritization & Population Data Gap Disclosures OK")

    def test_20_spatial_block_ml_evaluation_and_clean_features(self):
        # 1. Verify model evaluation metadata reflects 5-Fold Spatial Block CV
        res_eval = client.get("/api/models/evaluation")
        self.assertEqual(res_eval.status_code, 200)
        eval_data = res_eval.json()
        self.assertEqual(eval_data["model_id"], "SlopeSense-RF-v2.0-SpatialBlock")
        self.assertIn("Spatial Block", eval_data["validation_strategy"])
        self.assertIn("fold_roc_aucs", eval_data["metrics"])
        self.assertEqual(len(eval_data["metrics"]["fold_roc_aucs"]), 5)
        self.assertGreater(eval_data["metrics"]["roc_auc"], 0.85)

        # 2. Verify predict runs without scikit-learn feature name warnings
        import warnings
        with warnings.catch_warnings(record=True) as caught_warnings:
            warnings.simplefilter("always")
            res_pred = client.post("/api/predict/risk", json={
                "slope_deg": 35.0,
                "elevation_m": 1250.0,
                "aspect_deg": 180.0,
                "tri": 2.5,
                "tpi": 1.2,
                "precip_24h_mm": 60.0,
                "precip_48h_mm": 110.0,
                "precip_72h_mm": 160.0,
                "api_7d_mm": 80.0,
                "dist_to_road_m": 50.0
            })
            self.assertEqual(res_pred.status_code, 200)
            # Verify no feature name warnings
            feature_name_warnings = [
                w for w in caught_warnings 
                if "does not have valid feature names" in str(w.message)
            ]
            self.assertEqual(len(feature_name_warnings), 0, "Predict emitted unexpected feature names UserWarning")

        print("[PASS] Phase 2 Task 1: 5-Fold Spatial Block Model Validation & Clean Feature Passing OK")

    def test_21_copilot_database_grounded_retrieval(self):
        # 1. Valid slope query
        res_valid = client.post("/api/copilot/query", json={"query": "What is the hazard at SLOPE_002?"})
        self.assertEqual(res_valid.status_code, 200)
        data_valid = res_valid.json()
        self.assertIn("retrieved_facts", data_valid)
        self.assertIsNotNone(data_valid["retrieved_facts"])
        self.assertEqual(data_valid["retrieved_facts"]["slope_id"], "SLOPE_002")
        self.assertIn("monitored_slopes: SLOPE_002", data_valid["sources_cited"])
        self.assertEqual(data_valid["traceable_provenance"], "DATABASE_GROUNDED_SLOPE_RECORD")

        # 2. Nonexistent slope query (e.g. SLOPE_999)
        res_invalid = client.post("/api/copilot/query", json={"query": "Status of SLOPE_999"})
        self.assertEqual(res_invalid.status_code, 200)
        data_invalid = res_invalid.json()
        self.assertIsNone(data_invalid["retrieved_facts"])
        self.assertIn("NOT found", data_invalid["answer"])
        self.assertIn("SLOPE_001", data_invalid["answer"])
        self.assertEqual(data_invalid["traceable_provenance"], "REGISTRY_LOOKUP_NOT_FOUND")

        # 3. Evacuation query honest disclaimer
        res_evac = client.post("/api/copilot/query", json={"query": "Can you order an evacuation for Gangtok?"})
        self.assertEqual(res_evac.status_code, 200)
        data_evac = res_evac.json()
        self.assertIn("Disaster Management Act", data_evac["answer"])
        self.assertIn("legal or statutory authority", data_evac["answer"])

        print("[PASS] Phase 2 Task 2: AI Disaster Copilot Grounded Retrieval & Source Attribution OK")

    def test_22_routing_bounds_validation_and_speeds(self):
        # 1. Out of Sikkim bounds coordinates rejection (geographic bounds)
        res_oob = client.post("/api/impact/route-planner", json={
            "origin_lat": 29.5,
            "origin_lon": 88.35,
            "dest_lat": 27.20,
            "dest_lon": 88.50,
            "avoid_hazards": True
        })
        self.assertEqual(res_oob.status_code, 200)
        data_oob = res_oob.json()
        self.assertFalse(data_oob["route_found"])
        self.assertIn("out of valid geographic range", data_oob["reason"])

        # Out of planetary bounds (-90 to 90) handled by Pydantic 422
        res_pydantic_oob = client.post("/api/impact/route-planner", json={
            "origin_lat": 150.0,
            "origin_lon": 88.35,
            "dest_lat": 27.20,
            "dest_lon": 88.50,
            "avoid_hazards": True
        })
        self.assertEqual(res_pydantic_oob.status_code, 422)

        # 2. Valid route calculation with dynamic hazard query
        res_route = client.post("/api/impact/route-planner", json={
            "origin_lat": 27.1664,
            "origin_lon": 88.3558,
            "dest_lat": 27.2356,
            "dest_lon": 88.4983,
            "avoid_hazards": True
        })
        self.assertEqual(res_route.status_code, 200)
        data_route = res_route.json()
        self.assertTrue(data_route["route_found"])
        self.assertIn("speed_model", data_route)
        self.assertIn("limitations", data_route)
        self.assertGreater(data_route["estimated_minutes"], 0)

        print("[PASS] Phase 2 Task 3: Road Routing Bounds Validation & Segment Speed Model OK")

    def test_23_inspection_assignment_and_role_authorization(self):
        # 1. Unauthorized creation attempt (no role header)
        res_unauth = client.post("/api/inspections", json={
            "slope_id": "SLOPE_002",
            "location_name": "Singtam Teesta Cut",
            "priority_level": "CRITICAL",
            "hazard_score": 0.90,
            "assigned_to": "Sikkim PWD Geotechnical Cell"
        })
        self.assertEqual(res_unauth.status_code, 403)

        # 2. Authorized creation attempt (duty_engineer)
        res_auth = client.post(
            "/api/inspections",
            headers={"X-Auth-Role": "duty_engineer"},
            json={
                "slope_id": "SLOPE_002",
                "location_name": "Singtam Teesta Basin Cut",
                "priority_level": "CRITICAL",
                "hazard_score": 0.90,
                "reasons": "Rapid pore-pressure build-up detected on arterial slope flank.",
                "assigned_to": "Singtam Quick Response Cell"
            }
        )
        self.assertEqual(res_auth.status_code, 201)
        created_insp = res_auth.json()
        insp_id = created_insp["inspection_id"]
        self.assertEqual(created_insp["status"], "SCHEDULED")

        # 3. Authorized update with findings and completion
        res_update = client.patch(
            f"/api/inspections/{insp_id}",
            headers={"X-Auth-Role": "authorized_officer"},
            json={
                "status": "COMPLETED",
                "findings": "On-site core penetration test completed. Retaining wall weep holes cleared.",
                "actor_name": "Divisional Officer"
            }
        )
        self.assertEqual(res_update.status_code, 200)
        updated_data = res_update.json()
        self.assertEqual(updated_data["status"], "COMPLETED")
        self.assertIsNotNone(updated_data["completed_at"])

        print("[PASS] Phase 2 Task 5: Interactive Inspection Queue Creation & Status Lifecycle OK")

    def test_24_fresh_database_initialization_isolation(self):
        import tempfile, os, sqlite3, database
        tmp_fd, tmp_path = tempfile.mkstemp(suffix=".db")
        os.close(tmp_fd)

        orig_db = database.DB_PATH
        try:
            database.DB_PATH = tmp_path
            database.init_db()

            conn = sqlite3.connect(tmp_path)
            c = conn.cursor()
            c.execute("SELECT count(*) FROM sqlite_master WHERE type='table';")
            tbl_count = c.fetchone()[0]
            self.assertGreaterEqual(tbl_count, 11)

            c.execute("SELECT count(*) FROM sqlite_master WHERE type='index';")
            idx_count = c.fetchone()[0]
            self.assertGreaterEqual(idx_count, 5)

            # Check that migration columns exist in fresh database
            c.execute("PRAGMA table_info(alerts);")
            alert_cols = [r[1] for r in c.fetchall()]
            self.assertIn("workflow_status", alert_cols)
            self.assertIn("resolution_notes", alert_cols)

            c.execute("PRAGMA table_info(inspection_assignments);")
            insp_cols = [r[1] for r in c.fetchall()]
            self.assertIn("updated_at", insp_cols)

            # Test second idempotent run
            database.init_db()
            conn.close()
        finally:
            database.DB_PATH = orig_db
            if os.path.exists(tmp_path):
                os.unlink(tmp_path)

        print("[PASS] Phase 2 Task 8: Fresh Database Initialization & Migration Idempotence OK")

    def test_25_distinct_deduplication_and_inspection_update(self):
        # 1. Test update_inspection with dict payload and role header
        update_payload = {
            "status": "IN_PROGRESS",
            "findings": "Verified tension cracks; cleared culvert intake.",
            "assigned_to": "Singtam Quick Response Cell",
            "actor_name": "Duty Geotechnical Engineer"
        }
        res_update = client.patch(
            "/api/inspections/INSP_001",
            json=update_payload,
            headers={"X-Auth-Role": "duty_engineer"}
        )
        self.assertEqual(res_update.status_code, 200)
        self.assertEqual(res_update.json()["status"], "IN_PROGRESS")
        self.assertEqual(res_update.json()["findings"], "Verified tension cracks; cleared culvert intake.")

        # 2. Test update_inspection with stringified JSON payload to guard against model_attributes_type error
        import json
        res_str = client.patch(
            "/api/inspections/INSP_001",
            content=json.dumps({"status": "IN_PROGRESS", "findings": "Updated via JSON string body"}),
            headers={"X-Auth-Role": "duty_engineer", "Content-Type": "application/json"}
        )
        self.assertEqual(res_str.status_code, 200)

        # 3. Test list_inspections returns 4 distinct inspection cases
        res_insps = client.get("/api/inspections")
        self.assertEqual(res_insps.status_code, 200)
        insps = res_insps.json()["inspections"]
        self.assertEqual(len(insps), 4)
        unique_locs = {i["location_name"].strip().lower() for i in insps}
        self.assertEqual(len(unique_locs), 4)

        # 4. Test list_citizen_reports returns 5 distinct reports
        res_reps = client.get("/api/citizen-reports")
        self.assertEqual(res_reps.status_code, 200)
        reps = res_reps.json()["reports"]
        self.assertEqual(len(reps), 5)
        rep_ids = [r["report_id"] for r in reps]
        self.assertEqual(len(set(rep_ids)), 5)

        # 5. Test review citizen report with stringified payload
        res_rev_str = client.patch(
            f"/api/citizen-reports/{rep_ids[0]}",
            content=json.dumps({"status": "UNDER_REVIEW", "reviewer_notes": "Tested via string body", "verified_by": "Eng. Karma"}),
            headers={"X-Auth-Role": "duty_engineer", "Content-Type": "application/json"}
        )
        self.assertEqual(res_rev_str.status_code, 200)

        # 6. Test distinct resolved warnings (6 distinct warnings across NE regions)
        res_alerts = client.get("/api/alerts?include_resolved=true")
        self.assertEqual(res_alerts.status_code, 200)
        alerts = res_alerts.json()["alerts"]
        resolved = [a for a in alerts if a.get("workflow_status") == "RESOLVED"]
        self.assertGreaterEqual(len(resolved), 6)
        resolved_locs = {r["location_name"].strip().lower() for r in resolved}
        self.assertGreaterEqual(len(resolved_locs), 6)

        # 7. Test satellite scenes are unique
        res_sat = client.get("/api/satellite/matches")
        self.assertEqual(res_sat.status_code, 200)
        scenes = res_sat.json()["matches"]
        pids = [s["product_id"] for s in scenes]
        self.assertEqual(len(pids), len(set(pids)))
        print(f"[PASS] Feature Bug Fixes: Inspection Update, 4 Inspections, 5 Reports, 6 Resolved Warnings, Unique Satellites ({len(scenes)} unique scenes) OK")

    def test_26_multi_state_api_and_data_readiness(self):
        # 1. Test states listing endpoint
        res = client.get("/api/states")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["count"], 3)
        state_ids = [s["id"] for s in data["states"]]
        self.assertEqual(state_ids, ["sikkim", "meghalaya", "arunachal"])

        # 2. Test Sikkim state details & operational status
        res_sk = client.get("/api/states/sikkim")
        self.assertEqual(res_sk.status_code, 200)
        sk_data = res_sk.json()
        self.assertEqual(sk_data["readiness_status"], "OPERATIONAL")
        self.assertEqual(sk_data["metrics"]["landslides_count"], 185)

        # 3. Test Meghalaya state details & calibration pending status
        res_mg = client.get("/api/states/meghalaya")
        self.assertEqual(res_mg.status_code, 200)
        mg_data = res_mg.json()
        self.assertEqual(mg_data["readiness_status"], "CALIBRATION_PENDING")
        self.assertEqual(mg_data["metrics"]["landslides_count"], 20)
        self.assertEqual(mg_data["metrics"]["monitored_slopes_count"], 5)

        # 4. Test Arunachal Pradesh state details & calibration pending status
        res_ar = client.get("/api/states/arunachal")
        self.assertEqual(res_ar.status_code, 200)
        ar_data = res_ar.json()
        self.assertEqual(ar_data["readiness_status"], "CALIBRATION_PENDING")
        self.assertEqual(ar_data["metrics"]["landslides_count"], 17)
        self.assertEqual(ar_data["metrics"]["monitored_slopes_count"], 5)

        # 5. Test state filtering on landslide inventory
        res_ls_mg = client.get("/api/landslides?state=Meghalaya")
        self.assertEqual(res_ls_mg.status_code, 200)
        self.assertEqual(len(res_ls_mg.json()["events"]), 20)
        self.assertTrue(all(e["state"] == "Meghalaya" for e in res_ls_mg.json()["events"]))

        res_ls_ar = client.get("/api/landslides?state=Arunachal")
        self.assertEqual(res_ls_ar.status_code, 200)
        self.assertEqual(len(res_ls_ar.json()["events"]), 17)
        self.assertTrue(all(e["state"] == "Arunachal Pradesh" for e in res_ls_ar.json()["events"]))

        # 6. Test state filtering on monitored slopes
        res_sl_mg = client.get("/api/slopes?state=Meghalaya")
        self.assertEqual(res_sl_mg.status_code, 200)
        self.assertEqual(len(res_sl_mg.json()["slopes"]), 5)

        res_sl_ar = client.get("/api/slopes?state=Arunachal")
        self.assertEqual(res_sl_ar.status_code, 200)
        self.assertEqual(len(res_sl_ar.json()["slopes"]), 5)

        # 7. Test state filtering on satellite scenes
        res_sat_mg = client.get("/api/satellite/matches?state=Meghalaya")
        self.assertEqual(res_sat_mg.status_code, 200)
        self.assertEqual(len(res_sat_mg.json()["matches"]), 4)

        # 8. Test state filtering on infrastructure and settlements
        res_inf_mg = client.get("/api/infrastructure?state=Meghalaya")
        self.assertEqual(res_inf_mg.status_code, 200)
        self.assertEqual(len(res_inf_mg.json()["facilities"]), 12)

        res_set_ar = client.get("/api/settlements?state=Arunachal")
        self.assertEqual(res_set_ar.status_code, 200)
        self.assertEqual(len(res_set_ar.json()["settlements"]), 13)

        print("[PASS] Test 26: Multi-State Regional Expansion APIs, Filters, & Data Readiness Audit OK")

if __name__ == "__main__":
    unittest.main()


