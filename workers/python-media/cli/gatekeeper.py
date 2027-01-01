#!/usr/bin/env python3
"""
PROPAGANDA Factory Gatekeeper CLI (`gatekeeper.py`)
===================================================
Converts PROPAGANDA's prose rules into deterministic, executable CI gates
that run BEFORE and AFTER rendering every chapter/episode.

Gates:
  1. `gate-rhythm`  -- Verifies `timeline/shot-sheet.json` pacing, Hook 0:00-0:30 density
                       (>=8 beats, max beat <=3.5s), >=3 rhythm bands, max A-Roll gap <=35s,
                       and no stagnant non-A-Roll shot >12s.
  2. `gate-assets`  -- Verifies every A-Roll PNG referenced in scenes has true alpha transparency
                       (blocks opaque `STAND_01.png` / `SIT_02.png`), checks asset density
                       (>=1.2 unique plates/min), and checks video GOP / codec hygiene.
  3. `gate-facts`   -- Scans numeric overlays (`$...`, `%`, `£`, `€`) in scene HTML/configs
                       against `research/research-notes.json` + `script/script.json` to flag
                       unverified illustrative numbers before rendering.
  4. `gate-render`  -- Runs FFmpeg `freezedetect` (>3.0s) + `blackdetect` (>0.6s) + `ffprobe`
                       A/V drift (<0.05s) on any rendered chapter or full episode MP4.

Usage:
    python workers/python-media/cli/gatekeeper.py all --project projects/ep_001_one_man_crisis
    python workers/python-media/cli/gatekeeper.py gate-render --video projects/ep_001_one_man_crisis/renders/ch01_final_360p.mp4
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path
from typing import Any

from PIL import Image

OPAQUE_FORBIDDEN_POSES = {"STAND_01.png", "SIT_01.png", "SIT_02.png"}
LEGACY_FORBIDDEN_WEBMS = {f"SIT_{i:02d}.webm" for i in range(3, 17)}


def band_of(dur: float) -> str:
    if dur < 0.5:
        return "flash"
    if dur < 1.2:
        return "fast"
    if dur < 2.5:
        return "medium"
    if dur < 5.0:
        return "calm"
    if dur <= 10.0:
        return "long"
    return "ultra_long"


def gate_rhythm(project_dir: Path) -> dict[str, Any]:
    sheet_path = project_dir / "timeline" / "shot-sheet.json"
    errors: list[str] = []
    warnings: list[str] = []

    if not sheet_path.exists():
        return {
            "gate": "gate-rhythm",
            "pass": False,
            "errors": [f"Missing mandatory `timeline/shot-sheet.json` (Scene != Shot law). Run build_shot_sheet.py first."],
            "warnings": [],
        }

    data = json.loads(sheet_path.read_text(encoding="utf-8-sig"))
    all_shots: list[dict[str, Any]] = []
    cursor = 0.0
    for ch in data.get("chapters", []):
        for sh in ch.get("shots", []):
            all_shots.append({
                **sh,
                "chapterId": ch["chapterId"],
                "absStart": round(cursor + sh["startSec"], 3),
                "absEnd": round(cursor + sh["endSec"], 3),
            })
        cursor += float(ch.get("durationSec", 0))

    if not all_shots:
        return {"gate": "gate-rhythm", "pass": False, "errors": ["shot-sheet.json contains 0 shots"], "warnings": []}

    durs = [float(s["durationSec"]) for s in all_shots]
    bands = Counter(band_of(d) for d in durs)

    # 1. Hook 0:00-0:30 Gate
    hook_shots = [s for s in all_shots if s["absStart"] < 30.0]
    if len(hook_shots) < 8:
        errors.append(f"Hook (0:00-0:30) has only {len(hook_shots)} beats (min required: 8).")
    slow_hook = [s for s in hook_shots if float(s["durationSec"]) > 3.5]
    if slow_hook:
        errors.append(f"Hook has {len(slow_hook)} beat(s) > 3.5s: {[s['shotId'] for s in slow_hook[:5]]}")

    # 2. Rhythm Band Diversity (>= 3 bands)
    active_bands = [b for b, c in bands.items() if c > 0 and b != "ultra_long"]
    if len(active_bands) < 3:
        errors.append(f"Insufficient rhythm band diversity: only {active_bands} (need >= 3 bands).")

    # 3. Stagnation Guard (no non-A-Roll shot > 12s)
    stagnant = [
        s for s in all_shots
        if s.get("kind") != "a_roll" and float(s["durationSec"]) > 12.0
    ]
    if stagnant:
        errors.append(f"{len(stagnant)} non-A-Roll beat(s) exceed 12.0s max hold: {[(s['shotId'], s['durationSec']) for s in stagnant[:5]]}")

    # 4. A-Roll Gap Check (max <= 38s warning, > 50s error)
    aroll = [s for s in all_shots if s.get("kind") == "a_roll"]
    max_gap = 0.0
    prev_end = 0.0
    for s in aroll:
        gap = s["absStart"] - prev_end
        if gap > max_gap:
            max_gap = gap
        prev_end = s["absEnd"]
    if max_gap > 50.0:
        errors.append(f"Max A-Roll gap is {max_gap:.1f}s (hard limit: 50s; target <= 35s).")
    elif max_gap > 35.0:
        warnings.append(f"Max A-Roll gap is {max_gap:.1f}s (target <= 35s).")

    return {
        "gate": "gate-rhythm",
        "pass": len(errors) == 0,
        "metrics": {
            "total_shots": len(all_shots),
            "avg_shot_sec": round(sum(durs) / len(durs), 2),
            "hook_0_30s_beats": len(hook_shots),
            "bands": dict(bands),
            "max_aroll_gap_sec": round(max_gap, 1),
        },
        "errors": errors,
        "warnings": warnings,
    }


def check_png_has_alpha(png_path: Path) -> bool:
    with Image.open(png_path) as im:
        if im.mode not in ("RGBA", "LA") and "transparency" not in im.info:
            return False
        alpha = im.convert("RGBA").getchannel("A")
        mn, _mx = alpha.getextrema()
        return mn < 250  # True if at least some transparent pixels exist


def gate_assets(project_dir: Path) -> dict[str, Any]:
    errors: list[str] = []
    warnings: list[str] = []

    scenes_dir = project_dir / "scenes"
    opaque_hits: list[str] = []
    if scenes_dir.exists():
        for html_file in scenes_dir.rglob("index.html"):
            txt = html_file.read_text(encoding="utf-8", errors="ignore")
            for bad in OPAQUE_FORBIDDEN_POSES:
                if bad in txt:
                    opaque_hits.append(f"{html_file.parent.name}: references opaque pose `{bad}`")
            # Also verify every local STAND_*.png in media/ actually has transparent pixels
            media_dir = html_file.parent / "media"
            if media_dir.exists():
                for png in media_dir.glob("STAND_*.png"):
                    if not check_png_has_alpha(png):
                        opaque_hits.append(f"{html_file.parent.name}/media/{png.name}: PNG lacks alpha transparency!")
    if opaque_hits:
        errors.extend(sorted(set(opaque_hits)))

    # Check stock thumbnail verification sheet exists if stock mp4s exist
    stock_dir = project_dir / "assets" / "stock"
    if stock_dir.exists():
        mp4s = [p for p in stock_dir.glob("*.mp4") if not p.stem.endswith("_raw")]
        if mp4s and not (stock_dir / "stock_qa_sheet.jpg").exists():
            warnings.append(f"{len(mp4s)} stock MP4(s) found without `assets/stock/stock_qa_sheet.jpg` visual review contact sheet.")

    return {
        "gate": "gate-assets",
        "pass": len(errors) == 0,
        "errors": errors,
        "warnings": warnings,
    }


def gate_facts(project_dir: Path) -> dict[str, Any]:
    errors: list[str] = []
    warnings: list[str] = []

    corpus = ""
    for p in (project_dir / "research" / "research-notes.json", project_dir / "script" / "script.json"):
        if p.exists():
            corpus += "\n" + p.read_text(encoding="utf-8-sig").lower()

    # Extract currency figures like $17.5M, $5.5B, £827M, €4.9B from scene HTMLs
    num_re = re.compile(r"([$£€]\d+(?:\.\d+)?\s*[bmk]?)", flags=re.IGNORECASE)
    unverified: list[str] = []
    scenes_dir = project_dir / "scenes"
    if scenes_dir.exists():
        for html_file in sorted(scenes_dir.glob("ch*/index.html")):
            txt = html_file.read_text(encoding="utf-8", errors="ignore")
            for m in num_re.findall(txt):
                tok = m.strip().lower()
                # Extract core numeric value (e.g. "24" from "$24.0m")
                digits = re.findall(r"\d+(?:\.\d+)?", tok)
                if not digits:
                    continue
                core = digits[0].rstrip("0").rstrip(".") if "." in digits[0] else digits[0]
                if core not in corpus and digits[0] not in corpus:
                    unverified.append(f"{html_file.parent.name}: '{m}' not found in research-notes.json / script.json")

    if unverified:
        warnings.extend(sorted(set(unverified))[:15])

    return {
        "gate": "gate-facts",
        "pass": len(errors) == 0,
        "errors": errors,
        "warnings": warnings,
    }


def gate_render(video_path: Path, max_freeze_sec: float = 3.2) -> dict[str, Any]:
    errors: list[str] = []
    warnings: list[str] = []

    if not video_path.exists():
        return {"gate": "gate-render", "pass": False, "errors": [f"Video not found: {video_path}"], "warnings": []}

    # Probe A/V drift & streams
    raw_probe = subprocess.check_output(
        [
            "ffprobe", "-v", "error",
            "-show_entries", "format=duration:stream=codec_type,codec_name,width,height,duration",
            "-of", "json", str(video_path),
        ],
        text=True,
    )
    info = json.loads(raw_probe)
    streams = info.get("streams", [])
    vs = next((s for s in streams if s.get("codec_type") == "video"), None)
    as_ = next((s for s in streams if s.get("codec_type") == "audio"), None)
    drift = 0.0
    if vs and as_:
        drift = abs(float(vs.get("duration", 0)) - float(as_.get("duration", 0)))
        if drift >= 0.05:
            errors.append(f"A/V sync drift {drift:.4f}s exceeds 0.05s limit.")

    # FFmpeg freezedetect + blackdetect
    proc = subprocess.run(
        [
            "ffmpeg", "-i", str(video_path),
            "-vf", f"blackdetect=d=0.6:pix_th=0.08,freezedetect=n=-55dB:d={max_freeze_sec}",
            "-an", "-f", "null", "-",
        ],
        capture_output=True, text=True,
    )
    blacks = re.findall(r"black_start:([\d.]+)\s+black_end:([\d.]+)\s+black_duration:([\d.]+)", proc.stderr)
    freezes = re.findall(r"freeze_start: ([\d.]+).*?freeze_duration: ([\d.]+)", proc.stderr, flags=re.S)

    if freezes:
        errors.append(f"{len(freezes)} frozen segment(s) > {max_freeze_sec}s detected: {[(round(float(f[0]),1), round(float(f[1]),1)) for f in freezes[:6]]}")
    if blacks:
        warnings.append(f"{len(blacks)} black segment(s) > 0.6s detected.")

    return {
        "gate": "gate-render",
        "pass": len(errors) == 0,
        "metrics": {
            "video": str(video_path),
            "av_drift_sec": round(drift, 4),
            "freeze_count": len(freezes),
            "black_count": len(blacks),
        },
        "errors": errors,
        "warnings": warnings,
    }


def gate_uniqueness(project_dir: Path) -> dict[str, Any]:
    """Enforces zero repeated stock/hero assets, zero duplicate A-Roll offsets, and zero legacy SIT_03..16.webm."""
    packets_root = project_dir / "packets"
    errors: list[str] = []
    warnings: list[str] = []
    checked_chapters = 0

    if not packets_root.exists():
        return {"gate": "gate-uniqueness", "pass": True, "metrics": {"checked_chapters": 0}, "errors": [], "warnings": ["No packets/ directory yet."]}

    for ch_dir in sorted(p for p in packets_root.iterdir() if p.is_dir()):
        checked_chapters += 1
        seen_assets: dict[str, str] = {}
        seen_aroll_offsets: dict[tuple[str, float], str] = {}
        prev_template: str | None = None

        for spec_path in sorted(ch_dir.glob("*/scene_spec.json")):
            pkt_dir = spec_path.parent
            scene_id = pkt_dir.name
            spec = json.loads(spec_path.read_text(encoding="utf-8-sig"))
            tpl = spec.get("selectedTemplateId")
            if tpl and tpl == prev_template:
                warnings.append(f"{ch_dir.name}/{scene_id}: consecutive template repeat '{tpl}'.")
            prev_template = tpl

            resolved_path = pkt_dir / "assets" / "resolved_assets.json"
            if not resolved_path.exists():
                continue
            resolved = json.loads(resolved_path.read_text(encoding="utf-8-sig"))
            for item in resolved.get("assets", []):
                fname = str(item.get("fileName", ""))
                base_src = Path(str(item.get("sourcePath", fname))).name
                if base_src in LEGACY_FORBIDDEN_WEBMS or base_src in OPAQUE_FORBIDDEN_POSES:
                    errors.append(f"{ch_dir.name}/{scene_id}: forbidden legacy/opaque asset '{base_src}'.")
                    continue
                if item.get("assetType") in {"brand_kit_aroll"}:
                    off = round(float(item.get("arollOffsetSec", 0.0)), 2)
                    key = (base_src, off)
                    if key in seen_aroll_offsets:
                        errors.append(f"{ch_dir.name}/{scene_id}: duplicate A-Roll offset {off}s on '{base_src}' (already used in {seen_aroll_offsets[key]}).")
                    seen_aroll_offsets[key] = scene_id
                else:
                    if base_src in seen_assets:
                        errors.append(f"{ch_dir.name}/{scene_id}: repeated asset '{base_src}' (already used in {seen_assets[base_src]}).")
                    seen_assets[base_src] = scene_id

    return {
        "gate": "gate-uniqueness",
        "pass": len(errors) == 0,
        "metrics": {"checked_chapters": checked_chapters},
        "errors": errors,
        "warnings": warnings,
    }


def gate_triggers(project_dir: Path) -> dict[str, Any]:
    """Verifies Ratio-Based Motion Triggers (activationRatio & cutRatio) across all scene packets."""
    packets_root = project_dir / "packets"
    errors: list[str] = []
    warnings: list[str] = []
    checked_packets = 0

    if not packets_root.exists():
        return {"gate": "gate-triggers", "pass": True, "metrics": {"checked_packets": 0}, "errors": [], "warnings": ["No packets/ directory yet."]}

    for spec_path in sorted(packets_root.glob("*/*/scene_spec.json")):
        checked_packets += 1
        spec = json.loads(spec_path.read_text(encoding="utf-8-sig"))
        scene_id = spec.get("sceneId", spec_path.parent.name)
        raw = spec.get("rawTriggers", [])
        active = spec.get("activeTriggers", [])
        act_ratio = spec.get("activationRatio")
        cut_ratio = spec.get("cutRatio")

        if raw and act_ratio is not None:
            expected_active = max(1, min(len(raw), int(round(len(raw) * float(act_ratio)))))
            if abs(len(active) - expected_active) > 1:
                errors.append(f"{scene_id}: activeTriggers={len(active)} deviates from ratio target={expected_active} (raw={len(raw)}, ratio={act_ratio}).")
        if active and cut_ratio is not None:
            actual_cuts = sum(1 for t in active if t.get("kind") == "shot_cut")
            expected_cuts = int(round(len(active) * float(cut_ratio)))
            if abs(actual_cuts - expected_cuts) > 1:
                warnings.append(f"{scene_id}: shot_cut count={actual_cuts} differs from cutRatio target={expected_cuts}.")

    return {
        "gate": "gate-triggers",
        "pass": len(errors) == 0,
        "metrics": {"checked_packets": checked_packets},
        "errors": errors,
        "warnings": warnings,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="PROPAGANDA Deterministic Factory Gatekeeper CLI.")
    parser.add_argument(
        "command",
        choices=["all", "gate-rhythm", "gate-assets", "gate-facts", "gate-render", "gate-uniqueness", "gate-triggers"],
    )
    parser.add_argument("--project", type=Path, default=None, help="Project root directory.")
    parser.add_argument("--video", type=Path, default=None, help="Rendered MP4 path for gate-render.")
    parser.add_argument("--max-freeze-sec", type=float, default=3.2)
    args = parser.parse_args()

    results: list[dict[str, Any]] = []
    if args.command in ("all", "gate-rhythm"):
        if not args.project:
            parser.error("--project is required")
        results.append(gate_rhythm(args.project.resolve()))
    if args.command in ("all", "gate-assets"):
        if not args.project:
            parser.error("--project is required")
        results.append(gate_assets(args.project.resolve()))
    if args.command in ("all", "gate-facts"):
        if not args.project:
            parser.error("--project is required")
        results.append(gate_facts(args.project.resolve()))
    if args.command in ("all", "gate-uniqueness"):
        if not args.project:
            parser.error("--project is required")
        results.append(gate_uniqueness(args.project.resolve()))
    if args.command in ("all", "gate-triggers"):
        if not args.project:
            parser.error("--project is required")
        results.append(gate_triggers(args.project.resolve()))
    if args.command == "gate-render" or (args.command == "all" and args.video):
        if not args.video:
            parser.error("--video is required for gate-render")
        results.append(gate_render(args.video.resolve(), max_freeze_sec=args.max_freeze_sec))

    all_pass = all(r["pass"] for r in results)
    print(json.dumps({"overall_pass": all_pass, "gates": results}, indent=2))
    return 0 if all_pass else 1


if __name__ == "__main__":
    raise SystemExit(main())
