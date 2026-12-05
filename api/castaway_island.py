"""Vercel-compatible JSON endpoint for seed tools, ecology forecasts and offline sync."""
from __future__ import annotations

import json
import sys
import time
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from python_island.island_worldgen import fairness_report, generate_world_summary, normalize_seed  # noqa: E402
from python_island.survival_ecology_sim import expedition_forecast, simulate_ecology  # noqa: E402

_SCOREBOARD: list[dict[str, Any]] = []


def json_bytes(value: Any) -> bytes:
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode("utf-8")


def dispatch(operation: str, payload: dict[str, Any]) -> dict[str, Any]:
    operation = operation.strip().lower().replace("_", "/")
    if operation in ("health", "api/health"):
        return {"ok": True, "service": "castaway-island-python", "python": f"{sys.version_info.major}.{sys.version_info.minor}", "timestamp": int(time.time())}
    if operation in ("seed/validate", "validate"):
        seed = normalize_seed(payload.get("seed", 41041))
        report = fairness_report(seed)
        return {"ok": True, "seed": seed, **report}
    if operation in ("seed/summary", "summary"):
        seed = normalize_seed(payload.get("seed", 41041))
        grid = max(2, min(128, int(payload.get("grid", 48))))
        return {"ok": True, **generate_world_summary(seed, grid)}
    if operation in ("ecology/forecast", "forecast"):
        current = payload.get("ecology") or {}
        days = max(1, min(365, int(payload.get("days", 7))))
        harvest = payload.get("harvest") or {}
        return {"ok": True, "forecast": expedition_forecast(current, days), "populations": simulate_ecology(current, days, harvest), "days": days}
    if operation in ("sync", "scoreboard"):
        items = payload.get("items") or []
        acknowledgements = []
        for item in items:
            if not isinstance(item, dict):
                continue
            item_id = item.get("id")
            item_type = str(item.get("type", "mutation"))
            data = item.get("payload") or {}
            if item_type == "scoreboard":
                row = {
                    "days": max(1, int(data.get("days", 1))),
                    "landmarks": max(0, min(8, int(data.get("landmarks", 0)))),
                    "ending": str(data.get("ending", "exploring"))[:40],
                    "createdAt": int(item.get("createdAt", time.time() * 1000)),
                    "receivedAt": int(time.time() * 1000),
                }
                _SCOREBOARD.append(row)
                if len(_SCOREBOARD) > 100:
                    del _SCOREBOARD[:-100]
            acknowledgements.append({"id": item_id, "status": "done", "received": True})
        return {"ok": True, "acks": acknowledgements, "scoreboard": sorted(_SCOREBOARD, key=lambda row: (row["days"], row["landmarks"]), reverse=True)[:20]}
    return {"ok": False, "error": f"Unknown operation: {operation}", "supported": ["health", "seed/validate", "seed/summary", "ecology/forecast", "sync"]}


class handler(BaseHTTPRequestHandler):
    """Simple JSON/CORS handler used by the Vercel Python runtime."""

    def _headers(self, status: int, body: bytes = b"") -> None:
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS, HEAD")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()

    def _write_json(self, status: int, value: Any, head: bool = False) -> None:
        body = json_bytes(value)
        self._headers(status, body)
        if not head:
            self.wfile.write(body)

    def do_OPTIONS(self) -> None:  # noqa: N802
        self._headers(204, b"")

    def do_HEAD(self) -> None:  # noqa: N802
        self.do_GET(head=True)

    def do_GET(self, head: bool = False) -> None:  # noqa: N802
        parsed = urlparse(self.path)
        path = parsed.path.rstrip("/").lower()
        query = parse_qs(parsed.query)
        route_operations = {
            "health": "health",
            "summary": "seed/summary",
            "validate": "seed/validate",
            "forecast": "ecology/forecast",
            "sync": "sync",
        }
        route_name = path.rsplit("/", 1)[-1]
        operation = query.get("operation", [""])[0] or route_operations.get(route_name, "health")
        payload: dict[str, Any] = {key: values[-1] for key, values in query.items() if key != "operation" and values}
        for key in ("ecology", "harvest", "items"):
            value = payload.get(key)
            if isinstance(value, str):
                try:
                    payload[key] = json.loads(value)
                except json.JSONDecodeError:
                    pass
        try:
            result = dispatch(operation, payload)
            self._write_json(200, result, head=head)
        except Exception as error:  # Keep the public response useful without exposing a traceback.
            self._write_json(400, {"ok": False, "error": str(error)}, head=head)

    def do_POST(self) -> None:  # noqa: N802
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length < 0 or length > 2_000_000:
                self._write_json(413, {"ok": False, "error": "Request body is too large."})
                return
            raw = self.rfile.read(length)
            payload = json.loads(raw.decode("utf-8") or "{}")
            if not isinstance(payload, dict):
                raise ValueError("Request body must be a JSON object.")
            parsed = urlparse(self.path)
            path_operation = parsed.path.rstrip("/").split("/")[-1]
            operation = payload.get("operation") or payload.get("op") or (path_operation if path_operation in {"validate", "summary", "forecast", "sync"} else "")
            result = dispatch(str(operation), payload)
            self._write_json(200 if result.get("ok") else 400, result)
        except json.JSONDecodeError:
            self._write_json(400, {"ok": False, "error": "Request body must be valid JSON."})
        except Exception as error:  # Keep validation errors deterministic and CORS-safe.
            self._write_json(400, {"ok": False, "error": str(error)})

    def log_message(self, _format: str, *_args: Any) -> None:
        return
