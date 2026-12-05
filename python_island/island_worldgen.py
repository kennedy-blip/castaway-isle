"""Deterministic Python mirror of the JavaScript island heightfield and seed validator."""
from __future__ import annotations

import json
import math
from typing import Any

U32 = 0x100000000
MASK = 0xFFFFFFFF
LANDMARKS = [
    {"id": "lighthouse", "name": "Lighthouse ruin", "x": -188, "z": -116},
    {"id": "volcano", "name": "Volcano rim", "x": 8, "z": -5},
    {"id": "lagoon", "name": "Hidden lagoon temple", "x": 103, "z": 51},
    {"id": "reef", "name": "Shipwreck reef", "x": -7, "z": 261},
    {"id": "cave", "name": "Sea cave", "x": 195, "z": 74},
    {"id": "waterfall", "name": "Waterfall", "x": -73, "z": -103},
    {"id": "radio", "name": "Summit radio mast", "x": 32, "z": -35},
    {"id": "satellite", "name": "Satellite-islet camp", "x": -323, "z": 38},
]
BIOME_KEYS = ("coral-beach", "palm-jungle", "highland-cliff", "volcano-peak", "hidden-lagoon", "ocean")


def normalize_seed(seed: Any) -> int:
    try:
        if seed is not None and str(seed).strip() != "":
            numeric = float(seed)
            if math.isfinite(numeric):
                return int(numeric) & MASK
    except (TypeError, ValueError):
        pass
    value = 2166136261
    for character in str(seed):
        value = ((value ^ ord(character)) * 16777619) & MASK
    return value


def _uint(value: int) -> int:
    return value & MASK


def hash32(value: int) -> int:
    x = _uint(value)
    x ^= x >> 16
    x = _uint(x * 0x7FEB352D)
    x ^= x >> 15
    x = _uint(x * 0x846CA68B)
    x ^= x >> 16
    return _uint(x)


def hash2(x: int, z: int, seed: int = 1) -> float:
    n = _uint(x * 0x1F123BB5) ^ _uint(z * 0x5F356495) ^ _uint(seed)
    return hash32(n) / U32


def _fade(value: float) -> float:
    return value * value * value * (value * (value * 6 - 15) + 10)


def value_noise2(x: float, z: float, seed: int = 1) -> float:
    ix = math.floor(x)
    iz = math.floor(z)
    fx = _fade(x - ix)
    fz = _fade(z - iz)
    a = hash2(ix, iz, seed)
    b = hash2(ix + 1, iz, seed)
    c = hash2(ix, iz + 1, seed)
    d = hash2(ix + 1, iz + 1, seed)
    top = a + (b - a) * fx
    bottom = c + (d - c) * fx
    return (top + (bottom - top) * fz) * 2 - 1


def fbm(x: float, z: float, octaves: int = 5, seed: int = 1, lacunarity: float = 2.02, gain: float = 0.5) -> float:
    total = 0.0
    amplitude = 0.5
    weight = 0.0
    frequency = 1.0
    for index in range(octaves):
        total += value_noise2(x * frequency, z * frequency, seed + index * 1013) * amplitude
        weight += amplitude
        amplitude *= gain
        frequency *= lacunarity
    return total / weight


def smoothstep(edge0: float, edge1: float, value: float) -> float:
    amount = max(0.0, min(1.0, (value - edge0) / (edge1 - edge0)))
    return amount * amount * (3.0 - 2.0 * amount)


def island_height_at(x: float, z: float, seed: int = 41) -> float:
    seed = normalize_seed(seed)
    radius = 242.0
    distance = math.hypot(x, z)
    angle = math.atan2(z, x)
    shoreline_noise = fbm(math.cos(angle) * 2.7 + 13, math.sin(angle) * 2.7 - 7, 3, seed + 77) * 15
    warped_distance = distance + shoreline_noise
    coast = 1.0 - smoothstep(radius - 16, radius + 9, warped_distance)
    radial = max(0.0, 1.0 - min(warped_distance, radius) / radius)
    warp_x = x + 12 * fbm(x * 0.013 + 17.3, z * 0.013, 3, seed + 19)
    warp_z = z + 12 * fbm(x * 0.013, z * 0.013 - 9.1, 3, seed + 31)
    broad = fbm(warp_x * 0.012, warp_z * 0.012, 6, seed + 3)
    ridge = 1.0 - abs(fbm(x * 0.027, z * 0.027, 4, seed + 211))
    mountain_mask = smoothstep(0.08, 0.82, radial) * smoothstep(0.91, 0.52, distance / radius)
    elevation = 5 + math.pow(radial, 0.72) * (46 + broad * 18 + ridge * 34 * mountain_mask)
    seabed = -12 - abs(fbm(x * 0.009, z * 0.009, 4, seed + 509)) * 24
    main_island = coast * elevation + (1 - coast) * seabed
    islet_distance = math.hypot(x + 323, z - 38)
    islet_coast = 1 - smoothstep(27, 43, islet_distance)
    islet_radial = max(0.0, 1 - min(islet_distance, 37) / 37)
    islet_broad = fbm((x + 323) * 0.042 + 7.1, (z - 38) * 0.042 - 4.6, 3, seed + 907)
    islet_ridge = 1 - abs(fbm((x + 323) * 0.075, (z - 38) * 0.075, 2, seed + 919))
    islet_elevation = 2.2 + math.pow(islet_radial, 0.72) * (13 + islet_broad * 3.4 + islet_ridge * 2.2)
    satellite_islet = islet_coast * islet_elevation + (1 - islet_coast) * seabed
    return max(main_island, satellite_islet)


def island_biome_at(x: float, z: float, seed: int = 41) -> str:
    height = island_height_at(x, z, seed)
    moisture = fbm(x * 0.018 + 33, z * 0.018 - 14, 4, normalize_seed(seed) + 101)
    if height < 2.2:
        return "coral-beach"
    if height > 57:
        return "volcano-peak"
    if height > 34:
        return "highland-cliff"
    if moisture > 0.31 and height < 27:
        return "hidden-lagoon"
    return "palm-jungle"


def _js_round(value: float) -> int:
    return math.floor(value + 0.5)


def splitmix32(seed: int):
    state = normalize_seed(seed)

    def next_value() -> int:
        nonlocal state
        state = _uint(state + 0x9E3779B9)
        value = state
        value = _uint((value ^ (value >> 16)) * 0x21F0AAAD)
        value = _uint((value ^ (value >> 15)) * 0x735A2D97)
        return _uint(value ^ (value >> 15))

    return next_value


def xoshiro128ss(seed: int):
    split = splitmix32(seed)
    state = [split(), split(), split(), split()]
    if not any(state):
        state[0] = 1

    def rotl(value: int, count: int) -> int:
        return _uint((value << count) | (value >> (32 - count)))

    def next_value() -> int:
        result = _uint(rotl(_uint(state[1] * 5), 7) * 9)
        temporary = _uint(state[1] << 9)
        state[2] = _uint(state[2] ^ state[0])
        state[3] = _uint(state[3] ^ state[1])
        state[1] = _uint(state[1] ^ state[2])
        state[0] = _uint(state[0] ^ state[3])
        state[2] = _uint(state[2] ^ temporary)
        state[3] = rotl(state[3], 11)
        return result

    return next_value


def fairness_report(seed: int = 41041) -> dict[str, Any]:
    numeric_seed = normalize_seed(seed)
    freshwater = {"x": 50, "z": 70}
    spawn = {"x": 0, "z": 235}
    resource_points = [(-80, 60), (94, 112), (136, -38), (-145, -80)]
    resource_clusters = sum(1 for x, z in resource_points if island_height_at(x, z, numeric_seed) > 1.5)
    summit_height = island_height_at(0, 0, numeric_seed)
    signal_height = island_height_at(-45, 160, numeric_seed)
    signal_slope = max(
        abs(island_height_at(-44, 160, numeric_seed) - signal_height),
        abs(island_height_at(-46, 160, numeric_seed) - signal_height),
        abs(island_height_at(-45, 161, numeric_seed) - signal_height),
        abs(island_height_at(-45, 159, numeric_seed) - signal_height),
    )
    issues: list[str] = []
    if math.hypot(freshwater["x"] - spawn["x"], freshwater["z"] - spawn["z"]) > 400:
        issues.append("freshwater-too-far")
    if resource_clusters < 3:
        issues.append("resource-clusters")
    if summit_height < 30:
        issues.append("summit-unreachable")
    if signal_height < 1 or signal_slope > 1.2:
        issues.append("signal-site")
    if island_height_at(spawn["x"], spawn["z"], numeric_seed) < 0.6:
        issues.append("spawn-flooded")
    satellite_height = island_height_at(-323, 38, numeric_seed)
    if satellite_height < 2.2:
        issues.append("satellite-islet-missing")
    return {
        "valid": len(issues) == 0,
        "issues": issues,
        "freshwater": freshwater,
        "resourceClusters": resource_clusters,
        "summitHeight": _js_round(summit_height * 1000) / 1000,
        "signalSite": {"x": -45, "z": 160, "slope": _js_round(signal_slope * 1000) / 1000},
        "satelliteIslet": {"x": -323, "z": 38, "height": _js_round(satellite_height * 1000) / 1000},
        "spawn": spawn,
    }


def _fnv_hash(value: Any) -> str:
    text = json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    h = 2166136261
    for character in text:
        h = _uint((h ^ ord(character)) * 16777619)
    return f"{h:08x}"


def generate_world_summary(seed: int = 41041, grid: int = 48) -> dict[str, Any]:
    numeric_seed = normalize_seed(seed)
    grid = max(2, min(128, int(grid)))
    biome_counts = {key: 0 for key in BIOME_KEYS}
    minimum = math.inf
    maximum = -math.inf
    total = 0.0
    land = 0
    for xi in range(grid):
        for zi in range(grid):
            x = -360 + (xi / (grid - 1)) * 720
            z = -360 + (zi / (grid - 1)) * 720
            height = island_height_at(x, z, numeric_seed)
            minimum = min(minimum, height)
            maximum = max(maximum, height)
            total += height
            if height <= 0:
                biome_counts["ocean"] += 1
            else:
                biome_counts[island_biome_at(x, z, numeric_seed)] += 1
                land += 1
    total_cells = grid * grid
    biomes = {name: _js_round(amount / total_cells * 10000) / 100 for name, amount in biome_counts.items()}
    landmarks = []
    for mark in LANDMARKS:
        elevation = island_height_at(mark["x"], mark["z"], numeric_seed)
        landmarks.append({**mark, "height": _js_round(elevation * 100) / 100})
    fairness = fairness_report(numeric_seed)
    rng = xoshiro128ss(numeric_seed)
    vector = [rng() for _ in range(5)]
    summary: dict[str, Any] = {
        "seed": numeric_seed,
        "grid": grid,
        "minHeight": _js_round(minimum * 1000) / 1000,
        "maxHeight": _js_round(maximum * 1000) / 1000,
        "meanHeight": _js_round(total / total_cells * 1000) / 1000,
        "landPercent": _js_round(land / total_cells * 10000) / 100,
        "biomes": biomes,
        "landmarks": landmarks,
        "fairness": fairness,
        "prngVector": vector,
    }
    hash_source = {
        "seed": numeric_seed,
        "grid": grid,
        "minHeightMilli": _js_round(minimum * 1000),
        "maxHeightMilli": _js_round(maximum * 1000),
        "meanHeightMilli": _js_round(total / total_cells * 1000),
        "landCells": land,
        "biomeCounts": biome_counts,
        "landmarks": [
            {"id": item["id"], "name": item["name"], "x": item["x"], "z": item["z"], "heightCenti": _js_round(item["height"] * 100)}
            for item in landmarks
        ],
        "fairness": {
            "valid": fairness["valid"],
            "issues": fairness["issues"],
            "freshwater": fairness["freshwater"],
            "resourceClusters": fairness["resourceClusters"],
            "summitHeightMilli": _js_round(fairness["summitHeight"] * 1000),
            "signalSite": {"x": fairness["signalSite"]["x"], "z": fairness["signalSite"]["z"], "slopeMilli": _js_round(fairness["signalSite"]["slope"] * 1000)},
            "satelliteIslet": {"x": fairness["satelliteIslet"]["x"], "z": fairness["satelliteIslet"]["z"], "heightMilli": _js_round(fairness["satelliteIslet"]["height"] * 1000)},
            "spawn": fairness["spawn"],
        },
        "prngVector": vector,
    }
    summary["hash"] = _fnv_hash(hash_source)
    return summary


def golden_seed_vector() -> dict[str, Any]:
    random = xoshiro128ss(41041)
    return {"seed": 41041, "prng": [random() for _ in range(5)], "hash": generate_world_summary(41041, 24)["hash"]}
