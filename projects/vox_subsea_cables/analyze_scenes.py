import json
from pathlib import Path
from PIL import Image

root = Path(r"C:\Users\moh15\propaganda\projects\vox_subsea_cables")
out = {}
for s in ["scene1", "scene2"]:
    layers = []
    for p in sorted((root / "assets" / s / "layers").iterdir()):
        with Image.open(p) as img:
            w, h = img.size
            if p.suffix.lower() == ".png":
                a = img.convert("RGBA").getchannel("A").point(lambda v: 255 if v >= 12 else 0)
                bbox = a.getbbox() or (0, 0, w, h)
            else:
                bbox = (0, 0, w, h)
            x0, y0, x1, y1 = bbox
            layers.append({
                "file": p.name,
                "cx": round(((x0 + x1) / 2) / w * 100, 2),
                "cy": round(((y0 + y1) / 2) / h * 100, 2),
                "x": round(x0 / w * 100, 2),
                "y": round(y0 / h * 100, 2),
                "w": round((x1 - x0) / w * 100, 2),
                "h": round((y1 - y0) / h * 100, 2),
            })
    out[s] = layers
(root / "scenes_manifest.json").write_text(json.dumps(out, indent=2), encoding="utf-8")
print(json.dumps(out, indent=2))
