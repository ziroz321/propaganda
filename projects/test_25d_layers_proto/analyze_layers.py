"""Auto-manifest generator for gflow image layers.

Scans full-canvas layer PNG/JPG files, extracts each foreground layer's
alpha bounding box and visual centroid (for accurate CSS transform-origin
and callout anchors), and writes layers.json.
"""
from __future__ import annotations

import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / "assets"

LAYER_META = {
    "layer_00_background.jpg": {"label": "Background (Desk & Window)", "z": 0, "depth": -140, "enter_s": 0.0},
    "layer_01_fg1.png": {"label": "Linen Napkin", "z": 1, "depth": 20, "enter_s": 0.9},
    "layer_02_fg2.png": {"label": "Open Notebook", "z": 2, "depth": 55, "enter_s": 1.45},
    "layer_03_fg3.png": {"label": "Ceramic Saucer", "z": 3, "depth": 85, "enter_s": 2.05},
    "layer_04_fg4.png": {"label": "Coffee Cup", "z": 4, "depth": 135, "enter_s": 2.65},
}


def analyze() -> dict:
    layers = []
    canvas_w = canvas_h = 0

    for filename, meta in LAYER_META.items():
        path = ASSETS / filename
        if not path.exists():
            continue
        with Image.open(path) as img:
            w, h = img.size
            canvas_w, canvas_h = w, h
            if img.mode in ("RGBA", "LA") or "transparency" in img.info:
                rgba = img.convert("RGBA")
                alpha = rgba.getchannel("A")
                # Threshold very faint anti-aliasing noise (< 12) for clean bbox
                mask = alpha.point(lambda p: 255 if p >= 12 else 0)
                bbox = mask.getbbox() or (0, 0, w, h)
            else:
                bbox = (0, 0, w, h)

            x0, y0, x1, y1 = bbox
            cx_pct = round(((x0 + x1) / 2) / w * 100, 2)
            cy_pct = round(((y0 + y1) / 2) / h * 100, 2)
            layers.append(
                {
                    "id": path.stem,
                    "file": f"assets/{filename}",
                    "label": meta["label"],
                    "z": meta["z"],
                    "depth": meta["depth"],
                    "enter_s": meta["enter_s"],
                    "is_background": meta["z"] == 0,
                    "bbox_px": [x0, y0, x1, y1],
                    "bbox_pct": {
                        "x": round(x0 / w * 100, 2),
                        "y": round(y0 / h * 100, 2),
                        "w": round((x1 - x0) / w * 100, 2),
                        "h": round((y1 - y0) / h * 100, 2),
                    },
                    "centroid_pct": {"x": cx_pct, "y": cy_pct},
                }
            )

    manifest = {
        "canvas": {"width": canvas_w, "height": canvas_h, "aspect": "16:9"},
        "duration_s": 8.0,
        "layers": layers,
    }
    out_path = ROOT / "layers.json"
    out_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return manifest


if __name__ == "__main__":
    data = analyze()
    print(json.dumps(data, indent=2))
