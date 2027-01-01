#!/usr/bin/env python3
"""
PROPAGANDA Media Worker — Hero-First 2.5D Layer Centroid & Layout Analyzer
==========================================================================
Reads a folder of full-canvas layers produced by `flow image layers`
(e.g. `layer_00_background.jpg` + `layer_01_fg1.png` .. `layer_NN_fgN.png`)
and outputs a deterministic `layers_manifest.json` with:
  - Pixel dimensions & alpha bounding boxes (`bbox_pct`, `bbox_1920`)
  - Exact visual centroids in percentage (`cx_pct`, `cy_pct`) AND 1920x1080 pixels (`cx_1920`, `cy_1080`)
  - Suggested Z-depth plane (`z_plane`) ordered front-to-back by vertical footing (`y2_pct`)
  - Safe callout placement hint (`callout_side`: "left" | "right") so labels never collide with center mass

Usage:
    python workers/python-media/cli/analyze_layers.py --dir projects/<id>/assets/scene1/layers
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

from PIL import Image

IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp"}


def analyze_layer_image(path: Path, alpha_threshold: int = 16) -> dict[str, Any]:
    with Image.open(path) as img:
        w, h = img.size
        is_bg = "background" in path.stem.lower() or path.suffix.lower() in {".jpg", ".jpeg"}

        if not is_bg and path.suffix.lower() in {".png", ".webp"}:
            alpha = img.convert("RGBA").getchannel("A")
            mask = alpha.point(lambda v: 255 if v >= alpha_threshold else 0)
            bbox = mask.getbbox() or (0, 0, w, h)
        else:
            bbox = (0, 0, w, h)

        x0, y0, x1, y1 = bbox
        cx_pct = round(((x0 + x1) / 2.0) / w * 100.0, 2)
        cy_pct = round(((y0 + y1) / 2.0) / h * 100.0, 2)
        x_pct = round(x0 / w * 100.0, 2)
        y_pct = round(y0 / h * 100.0, 2)
        w_pct = round((x1 - x0) / w * 100.0, 2)
        h_pct = round((y1 - y0) / h * 100.0, 2)
        y2_pct = round(y1 / h * 100.0, 2)

        # Place callouts away from screen center to avoid colliding with neighboring hero layers
        callout_side = "left" if cx_pct < 42.0 else ("right" if cx_pct > 58.0 else "top")

        return {
            "file": path.name,
            "is_background": is_bg,
            "w_px": w,
            "h_px": h,
            "cx_pct": cx_pct,
            "cy_pct": cy_pct,
            "cx_1920": round(cx_pct * 19.2, 1),
            "cy_1080": round(cy_pct * 10.8, 1),
            "bbox_pct": {
                "x": x_pct,
                "y": y_pct,
                "w": w_pct,
                "h": h_pct,
                "y2": y2_pct,
            },
            "area_pct": round((w_pct * h_pct) / 100.0, 2),
            "callout_side": callout_side,
        }


def analyze_directory(layers_dir: Path, alpha_threshold: int = 16) -> dict[str, Any]:
    files = sorted(
        p for p in layers_dir.iterdir()
        if p.is_file() and p.suffix.lower() in IMAGE_EXTS
    )
    if not files:
        raise FileNotFoundError(f"No image files found in {layers_dir}")

    items = [analyze_layer_image(p, alpha_threshold=alpha_threshold) for p in files]

    # Assign suggested 2.5D Z-planes: background at -60px, foregrounds ordered by lower edge (closer to camera = higher y2)
    fg_items = [it for it in items if not it["is_background"]]
    fg_sorted = sorted(fg_items, key=lambda it: it["bbox_pct"]["y2"])
    z_step = 20
    for idx, it in enumerate(fg_sorted):
        it["z_plane"] = 18 + idx * z_step
    for it in items:
        if it["is_background"]:
            it["z_plane"] = -60

    return {
        "schema": "propaganda.layers-manifest.v1",
        "layers_dir": str(layers_dir),
        "layer_count": len(items),
        "layers": items,
    }


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Extract exact bounding boxes, centroids, and 2.5D Z-planes from `flow image layers` output."
    )
    parser.add_argument("--dir", type=Path, required=True, help="Directory containing decomposed layer images.")
    parser.add_argument("--out", type=Path, default=None, help="Output JSON path (default: <dir>/../layers_manifest.json).")
    parser.add_argument("--alpha-threshold", type=int, default=16, help="Alpha cutoff (0-255, default: 16).")
    parser.add_argument("--json", action="store_true", help="Print JSON manifest to stdout.")
    args = parser.parse_args()

    layers_dir = args.dir.resolve()
    manifest = analyze_directory(layers_dir, alpha_threshold=args.alpha_threshold)
    out_path = args.out.resolve() if args.out else (layers_dir.parent / "layers_manifest.json")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    if args.json:
        print(json.dumps(manifest, indent=2))
    else:
        print(f"[OK] Analyzed {manifest['layer_count']} layers -> {out_path}")
        for lyr in manifest["layers"]:
            role = "BG" if lyr["is_background"] else f"FG z={lyr['z_plane']}"
            print(f"  - {lyr['file']:26s} | {role:10s} | center=({lyr['cx_pct']:5.1f}%, {lyr['cy_pct']:5.1f}%) | side={lyr['callout_side']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
