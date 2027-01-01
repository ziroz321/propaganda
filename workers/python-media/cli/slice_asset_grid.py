#!/usr/bin/env python3
"""
PROPAGANDA Media Worker — Asset Grid / Sprite Sheet Slicer
==========================================================
Slices a single high-resolution `flow image t2i --model nano3` grid image
(e.g., 3x2 or 4x2 editorial props/icons/documents on a uniform background)
into trimmed, transparent RGBA PNG cutouts + `grid_manifest.json`.

One 0-credit 2K `nano3` call -> 6 to 12 style-locked documentary assets.

Usage:
    python workers/python-media/cli/slice_asset_grid.py \
      --input assets/props_grid.jpg --rows 2 --cols 3 --out-dir assets/props_cutouts
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image


def remove_uniform_background(
    cell_rgba: Image.Image,
    tolerance: float = 28.0,
    feather: float = 12.0,
) -> Image.Image:
    """Estimate background color from cell corners and smoothly key it out."""
    arr = np.asarray(cell_rgba, dtype=np.float32)
    h, w, _ = arr.shape
    pad = max(2, min(8, min(h, w) // 20))

    corners = np.concatenate([
        arr[:pad, :pad, :3].reshape(-1, 3),
        arr[:pad, -pad:, :3].reshape(-1, 3),
        arr[-pad:, :pad, :3].reshape(-1, 3),
        arr[-pad:, -pad:, :3].reshape(-1, 3),
    ], axis=0)
    bg_rgb = np.median(corners, axis=0)

    diff = np.linalg.norm(arr[:, :, :3] - bg_rgb[None, None, :], axis=2)
    alpha_scale = np.clip((diff - tolerance) / max(1.0, feather), 0.0, 1.0)

    out = arr.copy()
    out[:, :, 3] = np.clip(out[:, :, 3] * alpha_scale, 0.0, 255.0)
    return Image.fromarray(out.astype(np.uint8), mode="RGBA")


def slice_grid(
    input_path: Path,
    rows: int,
    cols: int,
    out_dir: Path,
    prefix: str = "asset",
    remove_bg: bool = True,
    tolerance: float = 28.0,
    feather: float = 12.0,
    trim_padding: int = 8,
    min_fill_ratio: float = 0.005,
) -> dict[str, Any]:
    out_dir.mkdir(parents=True, exist_ok=True)
    items: list[dict[str, Any]] = []

    with Image.open(input_path) as src:
        rgba = src.convert("RGBA")
        w, h = rgba.size
        cell_w = w / float(cols)
        cell_h = h / float(rows)

        idx = 1
        for r in range(rows):
            for c in range(cols):
                x0 = int(round(c * cell_w))
                y0 = int(round(r * cell_h))
                x1 = int(round((c + 1) * cell_w))
                y1 = int(round((r + 1) * cell_h))
                cell = rgba.crop((x0, y0, x1, y1))

                if remove_bg:
                    cell = remove_uniform_background(cell, tolerance=tolerance, feather=feather)

                alpha = cell.getchannel("A")
                bbox = alpha.point(lambda v: 255 if v >= 16 else 0).getbbox()
                if not bbox:
                    continue

                bx0, by0, bx1, by1 = bbox
                fill_ratio = ((bx1 - bx0) * (by1 - by0)) / float(max(1, cell.width * cell.height))
                if fill_ratio < min_fill_ratio:
                    continue

                tx0 = max(0, bx0 - trim_padding)
                ty0 = max(0, by0 - trim_padding)
                tx1 = min(cell.width, bx1 + trim_padding)
                ty1 = min(cell.height, by1 + trim_padding)
                trimmed = cell.crop((tx0, ty0, tx1, ty1))

                fname = f"{prefix}_{idx:02d}.png"
                out_file = out_dir / fname
                trimmed.save(out_file, format="PNG", optimize=True)

                items.append({
                    "index": idx,
                    "row": r,
                    "col": c,
                    "file": fname,
                    "width": trimmed.width,
                    "height": trimmed.height,
                    "aspect": round(trimmed.width / float(max(1, trimmed.height)), 3),
                })
                idx += 1

    manifest = {
        "schema": "propaganda.asset-grid.v1",
        "source": str(input_path),
        "grid": {"rows": rows, "cols": cols},
        "remove_bg": remove_bg,
        "count": len(items),
        "items": items,
    }
    (out_dir / "grid_manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return manifest


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Slice a single 2K nano3 asset grid / sprite sheet into trimmed RGBA PNGs."
    )
    parser.add_argument("-i", "--input", type=Path, required=True, help="Source grid image path.")
    parser.add_argument("--rows", type=int, required=True, help="Number of grid rows.")
    parser.add_argument("--cols", type=int, required=True, help="Number of grid columns.")
    parser.add_argument("-o", "--out-dir", type=Path, required=True, help="Output directory for PNG cutouts.")
    parser.add_argument("--prefix", type=str, default="asset", help="Filename prefix (default: asset).")
    parser.add_argument("--no-remove-bg", action="store_true", help="Skip automatic corner-color chroma keying.")
    parser.add_argument("--tolerance", type=float, default=28.0, help="RGB distance cutoff for background removal (default: 28).")
    parser.add_argument("--feather", type=float, default=12.0, help="Edge feather width in RGB distance (default: 12).")
    parser.add_argument("--padding", type=int, default=8, help="Transparent padding around trimmed object in px (default: 8).")
    parser.add_argument("--json", action="store_true", help="Print JSON manifest to stdout.")
    args = parser.parse_args()

    manifest = slice_grid(
        input_path=args.input.resolve(),
        rows=args.rows,
        cols=args.cols,
        out_dir=args.out_dir.resolve(),
        prefix=args.prefix,
        remove_bg=not args.no_remove_bg,
        tolerance=args.tolerance,
        feather=args.feather,
        trim_padding=args.padding,
    )
    if args.json:
        print(json.dumps(manifest, indent=2))
    else:
        print(f"[OK] Sliced {manifest['count']} assets ({args.rows}x{args.cols}) -> {args.out_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
