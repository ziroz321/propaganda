#!/usr/bin/env python3
"""Verify downloaded/local media files via ffprobe (integrity, resolution, 16:9 aspect ratio)."""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

MEDIA_EXTS = {".mp4", ".mov", ".webm", ".mkv", ".jpg", ".jpeg", ".png", ".webp"}


def verify_file(file_path: Path, min_width: int, min_ratio: float, max_ratio: float) -> dict:
    proc = subprocess.run(
        ["ffprobe", "-v", "quiet", "-print_format", "json", "-show_streams", "-show_format", str(file_path)],
        capture_output=True,
        text=True,
    )
    if proc.returncode != 0:
        return {"path": str(file_path), "valid": False, "reason": "ffprobe_failed"}

    data = json.loads(proc.stdout)
    v = next((s for s in data.get("streams", []) if s.get("codec_type") == "video"), None)
    if not v:
        return {"path": str(file_path), "valid": False, "reason": "no_video_or_image_stream"}

    width = int(v.get("width") or 0)
    height = int(v.get("height") or 0)
    if width <= 0 or height <= 0:
        return {"path": str(file_path), "valid": False, "reason": "zero_dimensions"}

    ratio = width / height
    aspect_ok = min_ratio <= ratio <= max_ratio
    res_ok = width >= min_width
    return {
        "path": str(file_path),
        "valid": aspect_ok and res_ok,
        "codec": v.get("codec_name"),
        "width": width,
        "height": height,
        "aspect_ratio": round(ratio, 3),
        "aspect_16_9_ok": aspect_ok,
        "resolution_ok": res_ok,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Verify media files via ffprobe.")
    target = parser.add_mutually_exclusive_group(required=True)
    target.add_argument("--file", help="Single media file")
    target.add_argument("--dir", help="Directory to scan recursively")
    parser.add_argument("--min-width", type=int, default=640)
    parser.add_argument("--min-ratio", type=float, default=1.60)
    parser.add_argument("--max-ratio", type=float, default=1.90)
    args = parser.parse_args()

    files = [Path(args.file)] if args.file else [
        p for p in sorted(Path(args.dir).rglob("*"))
        if p.is_file() and p.suffix.lower() in MEDIA_EXTS
    ]
    if not files:
        print("ERROR: No media files found to verify.", file=sys.stderr)
        return 2

    reports = [verify_file(f, args.min_width, args.min_ratio, args.max_ratio) for f in files]
    all_ok = all(r["valid"] for r in reports)
    print(json.dumps({"all_valid": all_ok, "count": len(reports), "files": reports}, indent=2))
    return 0 if all_ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
