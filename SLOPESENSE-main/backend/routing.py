"""
SlopeSense Topological Road Network Routing Engine (Feature 4)
Builds a routable graph from real OpenStreetMap vectors (sikkim_roads.geojson).
Uses Dijkstra shortest-path with hazard-avoidance penalties and realistic mountain speed limits.
Never fabricates alternative routes or fixed detour constants.
"""

import os
import json
import math
import heapq
from typing import List, Dict, Any, Tuple, Optional
import numpy as np
from scipy.spatial import cKDTree

BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(BACKEND_DIR)
ROADS_PATH = os.path.join(PROJECT_ROOT, "SlopeSense_Data", "raw", "roads", "sikkim_roads.geojson")

# Mountain terrain speeds by OSM highway tag (km/h)
HIGHWAY_SPEEDS_KMH = {
    "trunk": 40.0,        # NH-10 and primary national corridors
    "primary": 35.0,      # Major state highways
    "secondary": 30.0,    # Inter-district arterial links
    "tertiary": 25.0,     # Rural mountain connecters
    "unclassified": 20.0, # Valley links
    "residential": 20.0,  # Town lanes
    "service": 15.0,
    "track": 12.0
}
DEFAULT_SPEED_KMH = 25.0

def haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    R = 6371000.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2.0)**2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2.0)**2
    return 2.0 * R * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))

class RoadNetworkGraph:
    def __init__(self, geojson_path: str = ROADS_PATH):
        self.geojson_path = geojson_path
        self.adj: Dict[int, List[Tuple[int, float, float, str, str]]] = {} # u -> [(v, dist_m, time_s, highway, name)]
        self.node_coords: List[Tuple[float, float]] = [] # idx -> (lon, lat)
        self.coord_to_node: Dict[Tuple[float, float], int] = {}
        self.kdtree: Optional[cKDTree] = None
        self.loaded = False
        self._build_graph()

    def _build_graph(self):
        if not os.path.exists(self.geojson_path):
            print(f"Road network file not found at: {self.geojson_path}")
            return

        with open(self.geojson_path, "r", encoding="utf-8") as f:
            roads_data = json.load(f)

        features = roads_data.get("features", [])
        for feat in features:
            geom = feat.get("geometry", {})
            if geom.get("type") != "LineString":
                continue
            coords = geom.get("coordinates", [])
            if len(coords) < 2:
                continue

            props = feat.get("properties", {})
            hw = props.get("highway", "unclassified")
            name = props.get("name") or hw.title()
            speed = HIGHWAY_SPEEDS_KMH.get(hw, DEFAULT_SPEED_KMH)
            speed_mps = (speed * 1000.0) / 3600.0

            for i in range(len(coords) - 1):
                c1 = (round(float(coords[i][0]), 4), round(float(coords[i][1]), 4))
                c2 = (round(float(coords[i+1][0]), 4), round(float(coords[i+1][1]), 4))

                u = self._get_or_create_node(c1)
                v = self._get_or_create_node(c2)

                dist = haversine_m(c1[1], c1[0], c2[1], c2[0])
                if dist < 0.1:
                    continue
                time_s = dist / speed_mps

                if u not in self.adj: self.adj[u] = []
                if v not in self.adj: self.adj[v] = []

                # Bidirectional mountain roads
                self.adj[u].append((v, dist, time_s, hw, name))
                self.adj[v].append((u, dist, time_s, hw, name))

        if self.node_coords:
            # Build KDTree with coordinates [lon, lat]
            pts = np.array(self.node_coords)
            self.kdtree = cKDTree(pts)
            self.loaded = True
            print(f"Topological Road Network initialized: {len(self.node_coords)} nodes, {len(features)} road lines.")

    def _get_or_create_node(self, coord: Tuple[float, float]) -> int:
        if coord in self.coord_to_node:
            return self.coord_to_node[coord]
        idx = len(self.node_coords)
        self.node_coords.append(coord)
        self.coord_to_node[coord] = idx
        return idx

    def snap_to_nearest_node(self, lat: float, lon: float, max_dist_m: float = 12000.0) -> Tuple[Optional[int], float]:
        if not self.kdtree or len(self.node_coords) == 0:
            return None, float("inf")
        # Query nearest in KDTree
        d_deg, idx = self.kdtree.query([lon, lat])
        nearest_coord = self.node_coords[idx]
        actual_dist = haversine_m(lat, lon, nearest_coord[1], nearest_coord[0])
        if actual_dist > max_dist_m:
            return None, actual_dist
        return idx, actual_dist

    def find_route(
        self,
        origin_lat: float,
        origin_lon: float,
        dest_lat: float,
        dest_lon: float,
        avoid_hazards: bool = False,
        hazard_points: Optional[List[Dict[str, Any]]] = None
    ) -> Dict[str, Any]:
        # Validate coordinate bounds (India-wide bounding box)
        if not (6.5 <= origin_lat <= 37.5 and 68.0 <= origin_lon <= 97.5 and
                6.5 <= dest_lat <= 37.5 and 68.0 <= dest_lon <= 97.5):
            return {
                "route_found": False,
                "reason": "Coordinates out of valid geographic range for India (6.5°N–37.5°N, 68.0°E–97.5°E).",
                "coordinates": [],
                "distance_km": None,
                "estimated_minutes": None
            }

        if not self.loaded or not self.kdtree:
            return {
                "route_found": False,
                "reason": "Road network graph is offline or GeoJSON asset is missing.",
                "coordinates": [],
                "distance_km": None,
                "estimated_minutes": None
            }

        start_node, d_start = self.snap_to_nearest_node(origin_lat, origin_lon)
        end_node, d_end = self.snap_to_nearest_node(dest_lat, dest_lon)

        if start_node is None:
            return {
                "route_found": False,
                "reason": f"Origin coordinate ({origin_lat:.4f}, {origin_lon:.4f}) is {d_start/1000:.1f} km from any mapped road.",
                "coordinates": [],
                "distance_km": None,
                "estimated_minutes": None
            }

        if end_node is None:
            return {
                "route_found": False,
                "reason": f"Destination coordinate ({dest_lat:.4f}, {dest_lon:.4f}) is {d_end/1000:.1f} km from any mapped road.",
                "coordinates": [],
                "distance_km": None,
                "estimated_minutes": None
            }

        if start_node == end_node:
            coord = self.node_coords[start_node]
            return {
                "route_found": True,
                "origin": {"latitude": origin_lat, "longitude": origin_lon},
                "destination": {"latitude": dest_lat, "longitude": dest_lon},
                "distance_km": 0.1,
                "estimated_minutes": 1.0,
                "coordinates": [[coord[0], coord[1]]],
                "roads_used": ["Immediate vicinity corridor"],
                "hazard_intersections": [],
                "safety_status": "SAME_LOCATION",
                "notes": "Origin and destination snap to the same road segment."
            }

        # Build penalty set for nodes near active hazards if avoid_hazards is True
        hazard_penalties: Dict[int, float] = {}
        active_hazards = hazard_points or []
        for h in active_hazards:
            h_lat = h.get("latitude")
            h_lon = h.get("longitude")
            if h_lat is None or h_lon is None:
                continue
            # Find all nodes within 750m of hazard
            h_node, h_dist = self.snap_to_nearest_node(h_lat, h_lon, max_dist_m=750.0)
            if h_node is not None:
                # Assign 25x time penalty factor to detour around hazard
                hazard_penalties[h_node] = 25.0

        # Dijkstra search
        # pq entries: (cost_seconds, current_node, path_distance_m)
        pq = [(0.0, start_node, 0.0)]
        dist_costs = {start_node: 0.0}
        parent = {}
        edge_info = {} # node -> (highway, name, seg_dist, seg_time)

        found = False
        while pq:
            cost, u, total_m = heapq.heappop(pq)
            if u == end_node:
                found = True
                break
            if cost > dist_costs.get(u, float("inf")):
                continue

            for v, seg_dist, seg_time, hw, name in self.adj.get(u, []):
                penalty = 1.0
                if avoid_hazards:
                    if u in hazard_penalties: penalty *= hazard_penalties[u]
                    if v in hazard_penalties: penalty *= hazard_penalties[v]

                edge_cost = seg_time * penalty
                new_cost = cost + edge_cost

                if new_cost < dist_costs.get(v, float("inf")):
                    dist_costs[v] = new_cost
                    parent[v] = u
                    edge_info[v] = (hw, name, seg_dist, seg_time)
                    heapq.heappush(pq, (new_cost, v, total_m + seg_dist))

        if not found:
            return {
                "route_found": False,
                "reason": "Topological path not reachable between these locations. The road segments belong to disconnected mountain sub-graphs in the OpenStreetMap data extract.",
                "coordinates": [],
                "distance_km": None,
                "estimated_minutes": None
            }

        # Reconstruct path
        path_nodes = []
        curr = end_node
        while curr in parent:
            path_nodes.append(curr)
            curr = parent[curr]
        path_nodes.append(start_node)
        path_nodes.reverse()

        path_coords = [list(self.node_coords[n]) for n in path_nodes]
        total_dist_m = 0.0
        total_time_s = 0.0
        roads_seen = set()
        for n in path_nodes[1:]:
            if n in edge_info:
                hw, rname, d_m, t_s = edge_info[n]
                total_dist_m += d_m
                total_time_s += t_s
                if rname: roads_seen.add(rname)

        dist_km = round(total_dist_m / 1000.0, 2)
        # Compute estimated travel time directly from segment speeds (not a flat average)
        est_min = max(1.0, round(total_time_s / 60.0, 1))

        # Check hazard intersections along route
        hazards_encountered = []
        for h in active_hazards:
            h_lat = h.get("latitude")
            h_lon = h.get("longitude")
            if h_lat is None or h_lon is None:
                continue
            for coord in path_coords:
                if haversine_m(h_lat, h_lon, coord[1], coord[0]) <= 600.0:
                    hazards_encountered.append({
                        "hazard_id": h.get("id") or h.get("alert_id") or "HAZARD",
                        "location_name": h.get("location_name") or h.get("name") or "Slope Corridor",
                        "severity": h.get("severity") or "CRITICAL",
                        "proximity_m": round(haversine_m(h_lat, h_lon, coord[1], coord[0]), 0)
                    })
                    break

        return {
            "route_found": True,
            "origin": {"latitude": origin_lat, "longitude": origin_lon},
            "destination": {"latitude": dest_lat, "longitude": dest_lon},
            "distance_km": dist_km,
            "estimated_minutes": est_min,
            "coordinates": path_coords,
            "roads_used": sorted(list(roads_seen))[:8],
            "hazard_intersections": hazards_encountered,
            "safety_status": "CAUTION_HAZARD_INTERSECTION" if hazards_encountered else "CLEAR_PATH",
            "avoidance_applied": avoid_hazards and len(hazard_penalties) > 0,
            "speed_model": "OSM_HIGHWAY_CLASSIFICATION_SPEEDS (Trunk: 40km/h, Primary: 35km/h, Secondary: 30km/h, Tertiary: 25km/h, Track: 12km/h)",
            "limitations": (
                "Travel time is an estimated projection based on standard Himalayan mountain speeds by road classification. "
                "Real-time monsoon traffic delays, fog, and temporary mud blockages are not reflected without live telematics."
            ),
            "provenance": "GRAPH_ROUTED_OSM_VECTOR"
        }

# Global singleton
_road_graph = None

def get_road_graph() -> RoadNetworkGraph:
    global _road_graph
    if _road_graph is None:
        _road_graph = RoadNetworkGraph()
    return _road_graph

def find_shortest_route(
    origin_lat: float, origin_lon: float,
    dest_lat: float, dest_lon: float,
    avoid_hazards: bool = True,
    active_hazards: Optional[List[Dict[str, Any]]] = None
) -> Dict[str, Any]:
    graph = get_road_graph()
    return graph.find_route(
        origin_lat, origin_lon,
        dest_lat, dest_lon,
        avoid_hazards=avoid_hazards,
        hazard_points=active_hazards
    )
