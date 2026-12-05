"""Read-only JSON endpoint for deterministic island tools and ecology forecasts.

The browser game has no authenticated player identity or server-authoritative run
state, so score writes are deliberately disabled. Local saves stay on-device.
"""
from __future__ import annotations

import json
import math
import os
import sys
import time
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from python_island.island_worldgen import fairness_report, generate_world_summary, normalize_seed  # noqa: E402
from python_island.survival_ecology_sim import ECOLOGY_SPECIES, expedition_forecast, simulate_ecology  # noqa: E402

MAX_REQUEST_BYTES = 64_000
MAX_QUERY_BYTES = 8_192
ALLOWED_METHODS = "GET, HEAD, POST, OPTIONS"
ECOLOGY_KEYS = frozenset((*ECOLOGY_SPECIES.keys(), "plants", "day"))
HARVEST_KEYS = frozenset((*ECOLOGY_SPECIES.keys(), "plants"))


class ApiError(Exception):
    """An expected API failure with a stable HTTP status and machine code."""

    def __init__(self, status: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message


def json_bytes(value: Any) -> bytes:
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode("utf-8")


def _normalized_seed(payload: dict[str, Any]) -> int:
    value = payload.get("seed", 41041)
    if isinstance(value, bool) or not isinstance(value, (str, int, float)):
        raise ApiError(400, "invalid_parameter", "'seed' must be a number or a short text seed.")
    if isinstance(value, str) and len(value) > 256:
        raise ApiError(400, "invalid_parameter", "'seed' is too long.")
    if isinstance(value, int) and value.bit_length() > 1024:
        raise ApiError(400, "invalid_parameter", "'seed' is outside the supported numeric range.")
    if isinstance(value, float) and not math.isfinite(value):
        raise ApiError(400, "invalid_parameter", "'seed' must be finite.")
    return normalize_seed(value)


def _bounded_int(payload: dict[str, Any], key: str, default: int, minimum: int, maximum: int) -> int:
    value = payload.get(key, default)
    if isinstance(value, bool):
        raise ApiError(400, "invalid_parameter", f"'{key}' must be an integer.")
    if isinstance(value, int):
        number = value
    elif isinstance(value, float) and math.isfinite(value) and value.is_integer():
        number = int(value)
    elif isinstance(value, str):
        try:
            stripped = value.strip()
            if not stripped or stripped.lstrip("+-").isdigit() is False:
                raise ValueError
            number = int(stripped)
        except ValueError as error:
            raise ApiError(400, "invalid_parameter", f"'{key}' must be an integer.") from error
    else:
        raise ApiError(400, "invalid_parameter", f"'{key}' must be an integer.")
    return max(minimum, min(maximum, number))


def _validated_mapping(value: Any, field: str, allowed: frozenset[str]) -> dict[str, Any]:
    if value is None:
        return {}
    if not isinstance(value, dict):
        raise ApiError(400, "invalid_parameter", f"'{field}' must be a JSON object.")
    result: dict[str, Any] = {}
    for key, item in value.items():
        if key not in allowed:
            raise ApiError(400, "invalid_parameter", f"'{field}' contains an unsupported field.")
        if isinstance(item, bool) or not isinstance(item, (int, float)):
            raise ApiError(400, "invalid_parameter", f"'{field}.{key}' must be a finite number.")
        if isinstance(item, float) and not math.isfinite(item):
            raise ApiError(400, "invalid_parameter", f"'{field}.{key}' must be a finite number.")
        if abs(item) > 1_000_000:
            raise ApiError(400, "invalid_parameter", f"'{field}.{key}' is outside the supported range.")
        if key == "day" and (not float(item).is_integer() or item < 1):
            raise ApiError(400, "invalid_parameter", "'ecology.day' must be a positive integer.")
        result[key] = item
    return result


def dispatch(operation: str, payload: dict[str, Any]) -> dict[str, Any]:
    if not isinstance(payload, dict):
        raise ApiError(400, "invalid_request", "Request body must be a JSON object.")
    operation = str(operation).strip().lower().replace("_", "/")
    if operation in ("health", "api/health"):
        return {"ok": True, "service": "castaway-island-python", "python": f"{sys.version_info.major}.{sys.version_info.minor}", "timestamp": int(time.time())}
    if operation in ("seed/validate", "validate"):
        seed = _normalized_seed(payload)
        report = fairness_report(seed)
        return {"ok": True, "seed": seed, **report}
    if operation in ("seed/summary", "summary"):
        seed = _normalized_seed(payload)
        grid = _bounded_int(payload, "grid", 48, 2, 128)
        return {"ok": True, **generate_world_summary(seed, grid)}
    if operation in ("ecology/forecast", "forecast"):
        ecology = _validated_mapping(payload.get("ecology"), "ecology", ECOLOGY_KEYS)
        harvest = _validated_mapping(payload.get("harvest"), "harvest", HARVEST_KEYS)
        days = _bounded_int(payload, "days", 7, 1, 365)
        return {
            "ok": True,
            "forecast": expedition_forecast(ecology, days),
            "populations": simulate_ecology(ecology, days, harvest),
            "days": days,
        }
    if operation in ("sync", "scoreboard"):
        raise ApiError(
            403,
            "writes_disabled",
            "Remote score sync is disabled until an authenticated, server-validated submission service exists. Local saves remain on this device.",
        )
    raise ApiError(400, "unsupported_operation", "Unsupported API operation.")


class handler(BaseHTTPRequestHandler):
    """Same-origin JSON handler used by the Vercel Python runtime."""

    def _origin_is_same_site(self, origin: str) -> bool:
        parsed = urlparse(origin)
        if parsed.scheme not in ("http", "https") or not parsed.netloc or parsed.path not in ("", "/") or parsed.query or parsed.fragment:
            return False
        host = self.headers.get("Host", "").strip().lower()
        if not host or parsed.netloc.lower() != host:
            return False
        forwarded = self.headers.get("X-Forwarded-Proto", "").split(",", 1)[0].strip().lower()
        if not forwarded:
            forwarded = "https" if os.environ.get("VERCEL_ENV") in {"production", "preview"} else "http"
        return parsed.scheme == forwarded

    def _origin_rejected(self) -> bool:
        origin = self.headers.get("Origin")
        if origin and not self._origin_is_same_site(origin):
            self._write_json(403, {"ok": False, "error": "Cross-origin requests are not allowed.", "code": "origin_not_allowed"})
            return True
        return False

    def _headers(self, status: int, body: bytes = b"", extra_headers: dict[str, str] | None = None) -> None:
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Vary", "Origin")
        origin = self.headers.get("Origin")
        if origin and self._origin_is_same_site(origin):
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Access-Control-Allow-Methods", ALLOWED_METHODS)
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.send_header("Access-Control-Max-Age", "600")
        for key, value in (extra_headers or {}).items():
            self.send_header(key, value)
        self.end_headers()

    def _write_json(self, status: int, value: Any, head: bool = False, extra_headers: dict[str, str] | None = None) -> None:
        body = json_bytes(value)
        self._headers(status, body, extra_headers)
        if not head:
            self.wfile.write(body)

    def send_error(self, code: int, message: str | None = None, explain: str | None = None) -> None:  # noqa: A002
        """Replace BaseHTTPRequestHandler's default HTML errors with JSON."""
        status = 405 if code == 501 else code
        try:
            phrase = HTTPStatus(status).phrase
        except ValueError:
            status = 400
            phrase = "Bad Request"
        code_name = "method_not_allowed" if status == 405 else "http_error"
        headers = {"Allow": ALLOWED_METHODS} if status == 405 else None
        self._write_json(
            status,
            {"ok": False, "error": f"{phrase}.", "code": code_name},
            head=getattr(self, "command", "") == "HEAD",
            extra_headers=headers,
        )

    def do_OPTIONS(self) -> None:  # noqa: N802
        if self._origin_rejected():
            return
        self._headers(204, b"")

    def do_HEAD(self) -> None:  # noqa: N802
        self.do_GET(head=True)

    def do_GET(self, head: bool = False) -> None:  # noqa: N802
        if self._origin_rejected():
            return
        if len(self.path) > MAX_QUERY_BYTES:
            self._write_json(414, {"ok": False, "error": "Request URL is too long.", "code": "uri_too_long"}, head=head)
            return
        try:
            parsed = urlparse(self.path)
            path = parsed.path.rstrip("/").lower()
            try:
                query = parse_qs(parsed.query, keep_blank_values=True, max_num_fields=64)
            except ValueError as error:
                raise ApiError(400, "invalid_query", "The query contains too many fields.") from error
            route_operations = {
                "health": "health",
                "summary": "seed/summary",
                "validate": "seed/validate",
                "forecast": "ecology/forecast",
                "sync": "sync",
            }
            route_name = path.rsplit("/", 1)[-1]
            operation = query.get("operation", [""])[-1] or route_operations.get(route_name, "health")
            payload: dict[str, Any] = {key: values[-1] for key, values in query.items() if key != "operation" and values}
            for key in ("ecology", "harvest"):
                value = payload.get(key)
                if isinstance(value, str):
                    try:
                        payload[key] = json.loads(value)
                    except json.JSONDecodeError as error:
                        raise ApiError(400, "invalid_json", f"Query parameter '{key}' must contain valid JSON.") from error
            result = dispatch(operation, payload)
            self._write_json(200, result, head=head)
        except ApiError as error:
            self._write_json(error.status, {"ok": False, "error": error.message, "code": error.code}, head=head)
        except (UnicodeError, json.JSONDecodeError):
            self._write_json(400, {"ok": False, "error": "Request contains invalid text or JSON.", "code": "invalid_request"}, head=head)
        except Exception:
            self._write_json(500, {"ok": False, "error": "The API could not complete this request.", "code": "internal_error"}, head=head)

    def do_POST(self) -> None:  # noqa: N802
        if self._origin_rejected():
            return
        if self.headers.get("Transfer-Encoding"):
            self._write_json(400, {"ok": False, "error": "Chunked request bodies are not supported.", "code": "unsupported_transfer_encoding"})
            return
        try:
            content_type = self.headers.get_content_type()
            if content_type != "application/json":
                raise ApiError(415, "unsupported_media_type", "Content-Type must be application/json.")
            raw_length = self.headers.get("Content-Length")
            if raw_length is None:
                raise ApiError(411, "length_required", "Content-Length is required.")
            try:
                length = int(raw_length)
            except (TypeError, ValueError) as error:
                raise ApiError(400, "invalid_content_length", "Content-Length must be a valid integer.") from error
            if length < 0:
                raise ApiError(400, "invalid_content_length", "Content-Length cannot be negative.")
            if length > MAX_REQUEST_BYTES:
                self.close_connection = True
                raise ApiError(413, "payload_too_large", "Request body is too large.")
            if length == 0:
                raise ApiError(400, "empty_body", "Request body cannot be empty.")
            raw = self.rfile.read(length)
            if len(raw) != length:
                raise ApiError(400, "truncated_body", "Request body ended before Content-Length bytes were received.")
            try:
                payload = json.loads(raw.decode("utf-8"))
            except (UnicodeError, json.JSONDecodeError) as error:
                raise ApiError(400, "invalid_json", "Request body must be valid UTF-8 JSON.") from error
            if not isinstance(payload, dict):
                raise ApiError(400, "invalid_request", "Request body must be a JSON object.")
            parsed = urlparse(self.path)
            path_operation = parsed.path.rstrip("/").split("/")[-1]
            fallback_operation = path_operation if path_operation in {"validate", "summary", "forecast", "sync"} else ""
            operation = payload.get("operation", payload.get("op", fallback_operation))
            if not isinstance(operation, str) or not operation.strip():
                raise ApiError(400, "missing_operation", "A supported operation is required.")
            result = dispatch(operation, payload)
            self._write_json(200, result)
        except ApiError as error:
            self._write_json(error.status, {"ok": False, "error": error.message, "code": error.code})
        except Exception:
            self._write_json(500, {"ok": False, "error": "The API could not complete this request.", "code": "internal_error"})

    def log_message(self, _format: str, *_args: Any) -> None:
        return
