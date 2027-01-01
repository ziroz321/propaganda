#!/usr/bin/env python3
"""Deterministic SFX Catalog Enricher (100% Real Recorded CC0 Library — 5 Stem Groups).

Canonical 5 PROPAGANDA Stem Groups:
  - camera           (Camera motion, lens zoom air, smooth swooshes)
  - transitions      (Hard/soft scene whooshes, film splice, whip cuts)
  - ui_evidence      (Paper turns, typewriter, camera shutter, pen/marker, clicks)
  - drama_impact     (Deep cinematic impacts, risers, clock ticks, tension hits)
  - ambience_nature  (Real rain, server room hum, room tone, distant wind/city)

Scans every WAV in packages/brand-kit/assets/sfx/<group>/ to measure exact:
  - duration_ms
  - peak_offset_ms (8ms RMS impact peak for sfx_start = cut - peak_offset_ms)
  - peak_dbfs
  - preserves source provenance metadata
"""

from __future__ import annotations

import json
import math
import wave
from pathlib import Path

import numpy as np

REPO_ROOT = Path(__file__).resolve().parents[3]
SFX_DIR = REPO_ROOT / "packages" / "brand-kit" / "assets" / "sfx"
CATALOG_PATH = SFX_DIR / "sfx_catalog.json"

STEM_GROUPS = (
    "camera",
    "transitions",
    "ui_evidence",
    "drama_impact",
    "ambience_nature",
)


def measure_wav(wav_path: Path) -> dict:
    with wave.open(str(wav_path), "rb") as wf:
        channels = wf.getnchannels()
        sampwidth = wf.getsampwidth()
        sr = wf.getframerate()
        nframes = wf.getnframes()
        raw = wf.readframes(nframes)

    if sampwidth == 2:
        arr = np.frombuffer(raw, dtype=np.int16).astype(np.float64) / 32768.0
    elif sampwidth == 4:
        arr = np.frombuffer(raw, dtype=np.int32).astype(np.float64) / 2147483648.0
    else:
        arr = np.frombuffer(raw, dtype=np.uint8).astype(np.float64) / 128.0 - 1.0

    if channels > 1:
        arr = arr.reshape(-1, channels).mean(axis=1)

    duration_ms = int(round((len(arr) / max(1, sr)) * 1000.0))
    abs_arr = np.abs(arr)
    peak_amp = float(np.max(abs_arr)) if len(abs_arr) else 1e-6
    peak_dbfs = round(20.0 * math.log10(max(1e-6, peak_amp)), 2)

    win = max(1, int(sr * 0.008))
    if len(abs_arr) >= win:
        energy = np.convolve(arr * arr, np.ones(win) / win, mode="same")
        peak_idx = int(np.argmax(energy))
    else:
        peak_idx = int(np.argmax(abs_arr)) if len(abs_arr) else 0

    peak_offset_ms = int(round((peak_idx / max(1, sr)) * 1000.0))
    return {
        "duration_ms": duration_ms,
        "sample_rate": sr,
        "channels": channels,
        "peak_dbfs": peak_dbfs,
        "peak_offset_ms": peak_offset_ms,
    }


def main() -> int:
    existing_by_id: dict[str, dict] = {}
    if CATALOG_PATH.is_file():
        old = json.loads(CATALOG_PATH.read_text(encoding="utf-8-sig"))
        for it in old.get("items", []):
            existing_by_id[it["sfx_id"]] = it

    enriched_items: list[dict] = []
    for group in STEM_GROUPS:
        gdir = SFX_DIR / group
        if not gdir.is_dir():
            continue
        for wav_path in sorted(gdir.glob("*.wav")):
            sfx_id = wav_path.stem
            rel_path = f"{group}/{wav_path.name}"
            stats = measure_wav(wav_path)
            prev = existing_by_id.get(sfx_id, {})
            entry = {
                "sfx_id": sfx_id,
                "category": group,
                "narrative_category": group,
                "path": rel_path,
                "duration_ms": stats["duration_ms"],
                "peak_offset_ms": stats["peak_offset_ms"],
                "sample_rate": stats["sample_rate"],
                "channels": stats["channels"],
                "peak_dbfs": stats["peak_dbfs"],
                "tags": prev.get("tags", [group, "real", "cc0"]),
            }
            if "source" in prev:
                entry["source"] = prev["source"]
            enriched_items.append(entry)

    out_catalog = {
        "version": "3.0.0",
        "policy": {
            "zero_music": True,
            "real_recordings_only": True,
            "target_lufs": -14.0,
            "true_peak_dbtp": -1.5,
        },
        "groups": list(STEM_GROUPS),
        "count": len(enriched_items),
        "items": enriched_items,
    }
    CATALOG_PATH.write_text(json.dumps(out_catalog, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        "catalog": str(CATALOG_PATH),
        "count": len(enriched_items),
        "by_group": {g: sum(1 for it in enriched_items if it["category"] == g) for g in STEM_GROUPS},
    }, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
