#!/usr/bin/env python3
"""Run the Vercel API handler locally on a requested host/port."""
from __future__ import annotations

import argparse
from http.server import ThreadingHTTPServer
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from api.castaway_island import handler  # noqa: E402

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--host", default="0.0.0.0")
parser.add_argument("--port", type=int, default=8787)
args = parser.parse_args()
server = ThreadingHTTPServer((args.host, args.port), handler)
print(f"Castaway Isle Python API listening on http://{args.host}:{args.port}", flush=True)
try:
    server.serve_forever()
except KeyboardInterrupt:
    pass
finally:
    server.server_close()
