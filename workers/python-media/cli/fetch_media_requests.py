#!/usr/bin/env python3
"""
PROPAGANDA Stage 3 — Deterministic Media Prep & Hardlink Packager
=================================================================
Reads `requirements/media_requests.json` across a chapter's scene packets,
resolves local brand-kit / hero / stock assets, enforces FFmpeg GOP hygiene
(`-g 24 -keyint_min 24`), links assets into each packet's `assets/` folder via
NTFS hardlinks (`os.link`), and builds `stock_qa_sheet.jpg` for visual review.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import subprocess
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw

LEGACY_FORBIDDEN_FILES = {
    "STAND_01.png", "SIT_01.png", "SIT_02.png",
    *(f"SIT_{i:02d}.webm" for i in range(3, 17)),
}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def ensure_gop_hygiene(src: Path, cache_dir: Path) -> Path:
    """Normalizes MP4/MOV video clips to 24fps with strict GOP=24 for seek-safe HyperFrames rendering."""
    if src.suffix.lower() not in {".mp4", ".mov", ".mkv"}:
        return src
    cache_dir.mkdir(parents=True, exist_ok=True)
    out = cache_dir / f"{src.stem}_gop24.mp4"
    if out.exists() and out.stat().st_mtime >= src.stat().st_mtime:
        return out
    cmd = [
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-i", str(src),
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
        "-r", "24", "-g", "24", "-keyint_min", "24", "-sc_threshold", "0",
        "-pix_fmt", "yuv420p", "-an",
        str(out),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0 or not out.exists():
        return src
    return out


def safe_hardlink(src: Path, dst: Path) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    if dst.exists():
        dst.unlink()
    try:
        os.link(src, dst)
    except OSError:
        shutil.copy2(src, dst)


def extract_thumb(media_path: Path, thumb_size: tuple[int, int] = (320, 180)) -> Image.Image:
    if media_path.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp"}:
        img = Image.open(media_path).convert("RGB")
        img.thumbnail(thumb_size)
        canvas = Image.new("RGB", thumb_size, (18, 18, 22))
        canvas.paste(img, ((thumb_size[0] - img.width) // 2, (thumb_size[1] - img.height) // 2))
        return canvas

    tmp = media_path.parent / f".thumb_{media_path.stem}.jpg"
    subprocess.run(
        [
            "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
            "-ss", "0.5", "-i", str(media_path), "-frames:v", "1",
            "-vf", f"scale={thumb_size[0]}:{thumb_size[1]}:force_original_aspect_ratio=decrease",
            str(tmp),
        ],
        capture_output=True,
    )
    if tmp.exists():
        img = Image.open(tmp).convert("RGB")
        tmp.unlink(missing_ok=True)
        canvas = Image.new("RGB", thumb_size, (18, 18, 22))
        canvas.paste(img, ((thumb_size[0] - img.width) // 2, (thumb_size[1] - img.height) // 2))
        return canvas

    return Image.new("RGB", thumb_size, (32, 24, 28))


def build_qa_sheet(items: list[tuple[str, Path]], out_path: Path) -> None:
    if not items:
        return
    cols = 4
    tw, th = 320, 204
    rows = (len(items) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * tw, rows * th), (12, 12, 16))
    draw = ImageDraw.Draw(sheet)

    for idx, (label, path) in enumerate(items):
        r, c = divmod(idx, cols)
        thumb = extract_thumb(path, (320, 180))
        x, y = c * tw, r * th
        sheet.paste(thumb, (x, y))
        draw.rectangle([x, y + 180, x + tw, y + th], fill=(20, 20, 26))
        draw.text((x + 6, y + 184), label[:42], fill=(230, 230, 235))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path, quality=88)


def resolve_candidate_file(
    req: dict[str, Any],
    repo_root: Path,
    project_dir: Path,
    used_sources: set[str],
) -> Path | None:
    brand_ref = req.get("brandKitRef")
    if brand_ref:
        p = repo_root / "packages" / "brand-kit" / brand_ref
        if p.exists():
            return p

    local_ref = req.get("localRef")
    if local_ref:
        p = Path(local_ref)
        if not p.is_absolute():
            p = project_dir / local_ref
        if p.exists():
            return p

    # Fallback search in project assets/ by query keywords, excluding .gop24_cache & already-used files
    query = str(req.get("query", "")).lower().split()
    search_roots = [project_dir / "assets", project_dir / "scenes"]
    candidates: list[Path] = []
    seen_names: set[str] = set()
    for root in search_roots:
        if not root.exists():
            continue
        for ext in ("*.mp4", "*.webm", "*.jpg", "*.png", "*.webp"):
            for f in root.rglob(ext):
                if ".gop24_cache" in f.parts or "_gop24" in f.stem:
                    continue
                if f.name in LEGACY_FORBIDDEN_FILES or f.name in seen_names or f.name in used_sources:
                    continue
                seen_names.add(f.name)
                candidates.append(f)

    if query and candidates:
        scored = []
        for f in candidates:
            name_l = f.name.lower()
            score = sum(1 for tok in query if len(tok) > 2 and tok in name_l)
            if score > 0:
                scored.append((score, f))
        if scored:
            scored.sort(key=lambda x: -x[0])
            return scored[0][1]

    # NEVER grab an unrelated stock video when score == 0 (prevents London bus on Wall Street!)
    return None


def main() -> None:
    parser = argparse.ArgumentParser(description="PROPAGANDA Stage 3 Media Packager")
    parser.add_argument("--packets-dir", required=True)
    parser.add_argument("--project-dir", required=True)
    parser.add_argument("--repo-root", required=True)
    args = parser.parse_args()

    packets_dir = Path(args.packets_dir).resolve()
    project_dir = Path(args.project_dir).resolve()
    repo_root = Path(args.repo_root).resolve()
    gop_cache = project_dir / "assets" / ".gop24_cache"

    qa_items: list[tuple[str, Path]] = []
    linked_count = 0
    missing: list[dict[str, Any]] = []
    used_sources: set[str] = set()

    for req_file in sorted(packets_dir.glob("*/requirements/media_requests.json")):
        pkt_dir = req_file.parent.parent
        scene_id = pkt_dir.name
        data = json.loads(req_file.read_text(encoding="utf-8-sig"))
        resolved_manifest: list[dict[str, Any]] = []

        for req in data.get("requests", []):
            src = resolve_candidate_file(req, repo_root, project_dir, used_sources)
            if src is None:
                missing.append({"sceneId": scene_id, "requestId": req.get("requestId"), "query": req.get("query")})
                continue
            if src.name in LEGACY_FORBIDDEN_FILES:
                raise SystemExit(f"Forbidden legacy/opaque asset referenced in {scene_id}: {src.name}")

            if req.get("assetType") != "brand_kit_aroll":
                used_sources.add(src.name)

            clean_src = ensure_gop_hygiene(src, gop_cache)
            dst_name = f"{req.get('slotRole', 'asset')}_{clean_src.name}"
            dst = pkt_dir / "assets" / dst_name
            safe_hardlink(clean_src, dst)
            linked_count += 1
            qa_items.append((f"{scene_id} · {dst.name}", dst))
            resolved_manifest.append({
                "requestId": req.get("requestId"),
                "slotRole": req.get("slotRole"),
                "assetType": req.get("assetType"),
                "fileName": dst.name,
                "sourcePath": str(clean_src),
                "sha256": sha256_file(clean_src),
                "arollOffsetSec": req.get("arollOffsetSec"),
                "arollMirrored": req.get("arollMirrored"),
            })

        (pkt_dir / "assets" / "resolved_assets.json").write_text(
            json.dumps({"sceneId": scene_id, "assets": resolved_manifest}, indent=2) + "\n",
            encoding="utf-8",
        )

    qa_sheet = packets_dir / "stock_qa_sheet.jpg"
    build_qa_sheet(qa_items, qa_sheet)
    print(json.dumps({
        "ok": True,
        "linkedAssets": linked_count,
        "missingCount": len(missing),
        "missing": missing[:10],
        "qaSheet": str(qa_sheet) if qa_sheet.exists() else None,
    }))


if __name__ == "__main__":
    main()
