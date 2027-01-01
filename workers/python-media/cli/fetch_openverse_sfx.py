#!/usr/bin/env python3
"""Openverse CC0 Real SFX Fetcher for PROPAGANDA.

Queries the free Openverse Audio API (https://api.openverse.org/v1/audio/)
strictly filtered to `source=freesound` and `license=cc0` (commercial-safe,
zero attribution required), downloads selected real recordings, normalizes
them to 48kHz mono 16-bit PCM WAV via FFmpeg inside
`packages/brand-kit/assets/sfx/<category>/`, saves provenance metadata, and
automatically invokes `enrich_sfx_catalog.py` to compute `peak_offset_ms`
and update `sfx_catalog.json`.
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import tempfile
import urllib.parse
import urllib.request
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]
SFX_DIR = REPO_ROOT / "packages" / "brand-kit" / "assets" / "sfx"
ENRICH_SCRIPT = Path(__file__).resolve().parent / "enrich_sfx_catalog.py"
OPENVERSE_ENDPOINT = "https://api.openverse.org/v1/audio/"

ALLOWED_CATEGORIES = (
    "camera",
    "transitions",
    "ui_evidence",
    "drama_impact",
    "ambience_nature",
)


def slugify(text: str, max_len: int = 36) -> str:
    s = re.sub(r"[^a-zA-Z0-9]+", "_", text.lower()).strip("_")
    return (s[:max_len] or "sfx_clip").strip("_")


def search_openverse(
    query: str,
    max_duration_sec: float = 12.0,
    min_duration_sec: float = 0.15,
    page_size: int = 15,
) -> list[dict]:
    params = urllib.parse.urlencode({
        "q": query,
        "source": "freesound",
        "license": "cc0",
        "page_size": str(page_size),
        "format": "json",
    })
    url = f"{OPENVERSE_ENDPOINT}?{params}"
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "PROPAGANDA-Documentary-Studio/1.0 (CC0 SFX Fetcher)",
            "Accept": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        data = json.loads(resp.read().decode("utf-8"))

    results = []
    for item in data.get("results", []):
        dur_ms = item.get("duration") or 0
        dur_sec = dur_ms / 1000.0 if dur_ms else 0.0
        audio_url = item.get("url")
        if not audio_url:
            continue
        if dur_sec > 0 and (dur_sec < min_duration_sec or dur_sec > max_duration_sec):
            continue
        results.append({
            "id": item.get("id", ""),
            "title": item.get("title", "untitled"),
            "creator": item.get("creator", "unknown"),
            "license": item.get("license", "cc0"),
            "duration_sec": round(dur_sec, 2),
            "url": audio_url,
            "foreign_landing_url": item.get("foreign_landing_url", ""),
            "tags": [t.get("name", "") for t in item.get("tags", []) if isinstance(t, dict) and t.get("name")][:8],
        })
    return results


def download_and_convert_wav(
    audio_url: str,
    dest_wav: Path,
    trim_max_sec: float | None = None,
) -> None:
    dest_wav.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        raw_file = Path(tmp) / "raw_download"
        req = urllib.request.Request(
            audio_url,
            headers={"User-Agent": "PROPAGANDA-Documentary-Studio/1.0"},
        )
        with urllib.request.urlopen(req, timeout=30) as resp:
            raw_file.write_bytes(resp.read())

        cmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", str(raw_file)]
        if trim_max_sec and trim_max_sec > 0:
            cmd.extend(["-t", f"{trim_max_sec:.3f}"])
        # Trim leading/trailing pure silence (-55dB), normalize cleanly to -1.5 dBFS peak, 48kHz mono PCM16
        cmd.extend([
            "-af", "silenceremove=start_periods=1:start_silence=0.02:start_threshold=-55dB,dynaudnorm=p=0.84:m=12:s=0",
            "-ar", "48000",
            "-ac", "1",
            "-c:a", "pcm_s16le",
            str(dest_wav),
        ])
        subprocess.run(cmd, check=True)


def register_in_catalog(sfx_id: str, category: str, rel_path: str, tags: list[str], source_meta: dict) -> None:
    catalog_path = SFX_DIR / "sfx_catalog.json"
    catalog = json.loads(catalog_path.read_text(encoding="utf-8-sig"))
    items = [it for it in catalog.get("items", []) if it.get("sfx_id") != sfx_id]
    items.append({
        "sfx_id": sfx_id,
        "category": category,
        "narrative_category": category,
        "path": rel_path,
        "tags": sorted(set(tags + ["openverse", "freesound", "cc0"])),
        "source": {
            "provider": "openverse_freesound",
            "license": source_meta.get("license", "cc0"),
            "creator": source_meta.get("creator", "unknown"),
            "landing_url": source_meta.get("foreign_landing_url", ""),
        },
    })
    catalog["items"] = items
    catalog["count"] = len(items)
    catalog_path.write_text(json.dumps(catalog, indent=2) + "\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description="Search and fetch CC0 Freesound SFX via Openverse API.")
    parser.add_argument("--query", required=True, help="Search keywords (e.g. 'paper page turn', 'camera shutter')")
    parser.add_argument("--category", choices=ALLOWED_CATEGORIES, default="ui_evidence")
    parser.add_argument("--max-duration", type=float, default=8.0, help="Maximum clip duration in seconds")
    parser.add_argument("--min-duration", type=float, default=0.15, help="Minimum clip duration in seconds")
    parser.add_argument("--limit", type=int, default=1, help="Number of top matching SFX clips to download")
    parser.add_argument("--id-prefix", default="", help="Optional custom sfx_id prefix (defaults to slugified query)")
    parser.add_argument("--trim-max", type=float, default=0.0, help="Optional FFmpeg max trim duration (seconds)")
    parser.add_argument("--search-only", action="store_true", help="Print candidates without downloading")
    args = parser.parse_args()

    candidates = search_openverse(
        query=args.query,
        max_duration_sec=args.max_duration,
        min_duration_sec=args.min_duration,
    )
    if args.search_only:
        print(json.dumps({"query": args.query, "count": len(candidates), "results": candidates[:10]}, indent=2))
        return 0

    if not candidates:
        print(json.dumps({"query": args.query, "downloaded": [], "error": "No CC0 Freesound matches found"}), file=sys.stderr)
        return 1

    prefix = slugify(args.id_prefix or args.query, max_len=24)
    downloaded: list[dict] = []

    for idx, cand in enumerate(candidates):
        if len(downloaded) >= args.limit:
            break
        sfx_id = f"{prefix}_ov_{idx + 1:02d}"
        rel_path = f"{args.category}/{sfx_id}.wav"
        dest_wav = SFX_DIR / rel_path
        try:
            download_and_convert_wav(cand["url"], dest_wav, trim_max_sec=args.trim_max or None)
            register_in_catalog(sfx_id, args.category, rel_path, cand.get("tags", []), cand)
            downloaded.append({
                "sfx_id": sfx_id,
                "category": args.category,
                "path": str(dest_wav),
                "title": cand["title"],
                "creator": cand["creator"],
                "landing_url": cand["foreign_landing_url"],
            })
        except Exception as exc:
            print(f"[WARN] Skipped candidate '{cand['title']}': {exc}", file=sys.stderr)

    if not downloaded:
        print("ERROR: Failed to download any candidate.", file=sys.stderr)
        return 1

    # Re-run enrich_sfx_catalog.py to measure exact peak_offset_ms, duration_ms, peak_dbfs
    subprocess.run([sys.executable, str(ENRICH_SCRIPT)], check=True)
    print(json.dumps({"query": args.query, "downloaded": downloaded}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
