"""Offline-compatible Lotka–Volterra mirror and island expedition forecast."""
from __future__ import annotations

from typing import Any

ECOLOGY_SPECIES = {
    "fish": {"population": 180, "capacity": 360, "growth": 0.022, "predation": 0.00045, "predatorResponse": 0.00018, "death": 0.12},
    "crab": {"population": 86, "capacity": 150, "growth": 0.018, "predation": 0.00018, "predatorResponse": 0.00012, "death": 0.1},
    "boar": {"population": 28, "capacity": 48, "growth": 0.012, "predation": 0.00008, "predatorResponse": 0.00014, "death": 0.07},
    "bird": {"population": 72, "capacity": 130, "growth": 0.016, "predation": 0.00012, "predatorResponse": 0.0001, "death": 0.08},
    "shark": {"population": 8, "capacity": 20, "growth": 0.009, "predation": 0.00003, "predatorResponse": 0.00024, "death": 0.055},
}


def _round3(value: float) -> float:
    return int(value * 1000 + 0.5) / 1000


def simulate_ecology(state: dict[str, Any] | None = None, days: int = 1, harvest: dict[str, float] | None = None) -> dict[str, Any]:
    state = state or {}
    harvest = harvest or {}
    days = max(1, int(days))
    result: dict[str, Any] = {}
    for name, config in ECOLOGY_SPECIES.items():
        population = max(0.0, float(state.get(name, config["population"])))
        predator = (state.get("shark", ECOLOGY_SPECIES["shark"]["population"]) if name == "fish"
                    else state.get("bird", ECOLOGY_SPECIES["bird"]["population"]) if name == "crab"
                    else state.get("boar", ECOLOGY_SPECIES["boar"]["population"]) if name == "bird" else 0)
        prey = state.get("fish", ECOLOGY_SPECIES["fish"]["population"]) if name == "shark" else 0
        for _ in range(days):
            growth = config["growth"] * population * (1 - population / config["capacity"])
            predation = config["predation"] * population * predator
            predation_gain = config["predatorResponse"] * prey * population
            population = max(0.0, population + growth - predation + predation_gain - config["death"] * (0.01 if predator else 0))
            population = max(0.0, population - max(0.0, float(harvest.get(name, 0))))
        result[name] = _round3(population)
    plant_base = max(0.0, float(state.get("plants", 0.75)))
    plants = max(0.0, min(1.0, plant_base + 0.045 * plant_base * (1 - plant_base) * days - float(harvest.get("plants", 0)) * 0.025))
    result["plants"] = _round3(plants)
    result["day"] = int(state.get("day", 1)) + days
    return result


def expedition_forecast(ecology: dict[str, Any] | None = None, days: int = 7) -> dict[str, dict[str, Any]]:
    ecology = ecology or {}
    final = simulate_ecology(ecology, days)
    result = {}
    for species, config in ECOLOGY_SPECIES.items():
        current = float(ecology.get(species, config["population"]))
        forecast = final[species]
        result[species] = {"current": current, "forecast": forecast, "trend": "recovering" if forecast >= current else "declining"}
    return result
