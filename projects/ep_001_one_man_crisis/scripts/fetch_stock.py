import json
import subprocess
from pathlib import Path
import httpx

MCP_CFG = Path(r"C:\Users\moh15\.gemini\antigravity\mcp_config.json")
cfg = json.loads(MCP_CFG.read_text(encoding="utf-8-sig"))
PIXABAY_KEY = cfg["mcpServers"]["pixabay"]["env"]["PIXABAY_API_KEY"]

OUT_DIR = Path(r"C:\Users\moh15\propaganda\projects\ep_001_one_man_crisis\assets\stock")
OUT_DIR.mkdir(parents=True, exist_ok=True)

QUERIES = [
    ("ny_skyline_night", "new york night skyline"),
    ("wall_street_city", "financial district night"),
    ("stock_market_chart", "stock market chart screen"),
    ("tokyo_night", "tokyo night city traffic"),
    ("zurich_architecture", "european city architecture dark"),
    ("office_night_window", "city night rain window"),
    ("server_data_center", "modern skyscraper glass night"),
    ("london_financial", "london skyline night"),
]

manifest = []
with httpx.Client(timeout=httpx.Timeout(20.0, connect=10.0), follow_redirects=True) as client:
    for slug, q in QUERIES:
        out_mp4 = OUT_DIR / f"{slug}.mp4"
        if out_mp4.exists() and out_mp4.stat().st_size > 100000:
            print(f"[SKIP] {slug}.mp4 exists", flush=True)
            continue
        try:
            r = client.get(
                "https://pixabay.com/api/videos/",
                params={"key": PIXABAY_KEY, "q": q, "per_page": 5, "safesearch": "true"},
            )
            r.raise_for_status()
            hits = r.json().get("hits") or []
            chosen = None
            for h in hits:
                vids = h.get("videos") or {}
                cand = vids.get("small") or vids.get("medium") or vids.get("tiny")
                if cand and cand.get("url") and h.get("duration", 0) >= 6:
                    chosen = (h, cand)
                    break
            if not chosen and hits:
                vids = hits[0].get("videos") or {}
                cand = vids.get("small") or vids.get("tiny") or vids.get("medium")
                if cand and cand.get("url"):
                    chosen = (hits[0], cand)
            if not chosen:
                print(f"[MISS] {slug} ({q})", flush=True)
                continue
            h, cand = chosen
            raw_mp4 = OUT_DIR / f"{slug}_raw.mp4"
            with client.stream("GET", cand["url"]) as resp:
                resp.raise_for_status()
                with raw_mp4.open("wb") as f:
                    for chunk in resp.iter_bytes(65536):
                        f.write(chunk)
            subprocess.run(
                [
                    "ffmpeg", "-y", "-loglevel", "error",
                    "-i", str(raw_mp4),
                    "-t", "10",
                    "-vf", "scale=960:540:force_original_aspect_ratio=increase,crop=960:540,fps=24",
                    "-an", "-c:v", "libx264", "-g", "24", "-keyint_min", "24", "-preset", "ultrafast", "-crf", "24", "-pix_fmt", "yuv420p",
                    "-movflags", "+faststart",
                    str(out_mp4),
                ],
                check=True,
            )
            raw_mp4.unlink(missing_ok=True)
            manifest.append({
                "slug": slug,
                "query": q,
                "pixabay_id": h.get("id"),
                "user": h.get("user"),
                "pageURL": h.get("pageURL"),
                "file": out_mp4.name,
                "license": "Pixabay Content License (commercial-safe)",
            })
            print(f"[OK] {slug}.mp4 (id={h.get('id')})", flush=True)
        except Exception as exc:
            print(f"[ERR] {slug}: {exc}", flush=True)

(OUT_DIR / "stock_manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")

# Mandatory Stock Visual QA Contact Sheet (prevents off-tone clips like neon hacker masks!)
from PIL import Image, ImageDraw
thumbs = []
for slug, _ in QUERIES:
    mp4 = OUT_DIR / f"{slug}.mp4"
    if not mp4.exists():
        continue
    jpg = OUT_DIR / f"{slug}_thumb.jpg"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", "2", "-i", str(mp4), "-frames:v", "1", "-vf", "scale=480:270", str(jpg)], check=False)
    if jpg.exists():
        im = Image.open(jpg).convert("RGB")
        dr = ImageDraw.Draw(im)
        dr.rectangle([(0, 0), (480, 28)], fill=(10, 11, 15))
        dr.text((10, 6), slug, fill=(245, 166, 35))
        thumbs.append(im)
        jpg.unlink(missing_ok=True)
if thumbs:
    cols = 4
    rows = (len(thumbs) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * 480, rows * 270), (8, 9, 12))
    for i, im in enumerate(thumbs):
        sheet.paste(im, ((i % cols) * 480, (i // cols) * 270))
    sheet.save(OUT_DIR / "stock_qa_sheet.jpg", quality=88)
    print(f"[STOCK-QA] Saved {OUT_DIR / 'stock_qa_sheet.jpg'} ({len(thumbs)} clips)", flush=True)

print(f"STOCK_FETCH_DONE count={len(manifest)}", flush=True)
