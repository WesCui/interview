#!/usr/bin/env python3
"""Standalone desktop backend entrypoint for PyInstaller packaging."""

from __future__ import annotations

import argparse
import multiprocessing
import os
import sys


def _ensure_backend_on_path() -> None:
    backend_dir = os.path.dirname(os.path.abspath(__file__))
    if backend_dir not in sys.path:
        sys.path.insert(0, backend_dir)


def _ensure_std_streams() -> None:
    if sys.stdout is None:
        sys.stdout = open(os.devnull, "w", encoding="utf-8")
    if sys.stderr is None:
        sys.stderr = open(os.devnull, "w", encoding="utf-8")


def main() -> int:
    multiprocessing.freeze_support()
    _ensure_backend_on_path()
    _ensure_std_streams()

    if len(sys.argv) > 1 and sys.argv[1] == "--screen-capture-worker":
        sys.argv = [sys.argv[0], *sys.argv[2:]]
        from services.capture._screen_capture_worker import main as capture_worker_main

        capture_worker_main()
        return 0

    parser = argparse.ArgumentParser(description="Interview Assistant Backend Server")
    parser.add_argument("--host", default="0.0.0.0")
    parser.add_argument("--port", type=int, default=int(os.environ.get("PORT", "18080")))
    args = parser.parse_args()

    import uvicorn
    import main as app_module

    access_log = os.environ.get("IA_ACCESS_LOG", "1").strip().lower() not in ("0", "false", "no")
    uvicorn.run(
        app_module.app,
        host=args.host,
        port=args.port,
        log_level="info",
        reload=False,
        access_log=access_log,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
