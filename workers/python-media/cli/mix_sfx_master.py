#!/usr/bin/env python3
"""Zero-Music SFX Mastering CLI via FFmpeg (2-Pass EBU R128 Loudnorm).

Mixes narration audio with precision sfx_events (validated against
packages/brand-kit/assets/sfx/sfx_catalog.json), supports automatic internal-peak
alignment (`sfx_start = target_cut - peak_offset_ms`), applies subtle sidechain
ducking, and normalizes to -14 LUFS / -1.5 dBTP true peak. Zero background music.
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_CATALOG = REPO_ROOT / "packages" / "brand-kit" / "assets" / "sfx" / "sfx_catalog.json"


def load_sfx_catalog(catalog_path: Path) -> dict[str, dict]:
    data = json.loads(catalog_path.read_text(encoding="utf-8"))
    if data.get("policy", {}).get("zero_music") is not True:
        raise ValueError("sfx_catalog.json must enforce policy.zero_music === true")
    sfx_root = catalog_path.parent
    return {
        item["sfx_id"]: {
            "wav_path": sfx_root / item["path"],
            "peak_offset_ms": int(item.get("peak_offset_ms", 0)),
        }
        for item in data.get("items", [])
    }


def collect_sfx_events(
    scene_files: list[Path],
    catalog: dict[str, dict],
    time_offset_ms: int = 0,
    align_to_peak: bool = True,
) -> list[dict]:
    events: list[dict] = []
    for sf in sorted(scene_files):
        scene = json.loads(sf.read_text(encoding="utf-8"))
        scene_start_ms = int(scene.get("timing", {}).get("start_ms", scene.get("startMs", 0)))
        for ev in scene.get("sfx_events", []):
            sfx_id = ev["sfx_id"]
            if sfx_id not in catalog:
                raise KeyError(f"{sf.name}: Unknown sfx_id '{sfx_id}' (not in sfx_catalog.json)")
            entry = catalog[sfx_id]
            wav_path: Path = entry["wav_path"]
            if not wav_path.is_file():
                raise FileNotFoundError(f"Missing SFX WAV file for '{sfx_id}': {wav_path}")
            use_peak = ev.get("align_to_peak", align_to_peak)
            peak_shift = entry["peak_offset_ms"] if use_peak else 0
            abs_ms = max(0, scene_start_ms + int(ev["at_ms"]) - time_offset_ms - peak_shift)
            events.append({
                "sfx_id": sfx_id,
                "wav_path": wav_path,
                "abs_ms": abs_ms,
                "peak_offset_ms": peak_shift,
                "gain_db": float(ev.get("gain_db", -10.0)),
            })
    return events


def parse_loudnorm_json(stderr_text: str) -> dict:
    matches = re.findall(r"\{\s*\"input_i\".*?\}", stderr_text, re.DOTALL)
    if not matches:
        return {}
    try:
        return json.loads(matches[-1])
    except json.JSONDecodeError:
        return {}


def main() -> int:
    parser = argparse.ArgumentParser(description="Mix narration + precision peak-aligned SFX (zero music) to -14 LUFS.")
    parser.add_argument("--narration", required=True, help="Master narration WAV path")
    parser.add_argument("--scenes-dir", default="", help="Directory of scene_*.json files")
    parser.add_argument("--scene", action="append", default=[], help="Specific scene JSON path (repeatable)")
    parser.add_argument("--events-json", default="", help="Optional direct JSON array of {sfx_id, at_ms, gain_db, align_to_peak}")
    parser.add_argument("--catalog", default=str(DEFAULT_CATALOG), help="Path to sfx_catalog.json")
    parser.add_argument("--time-offset-ms", type=int, default=0, help="Chapter start offset subtracted from scene start_ms")
    parser.add_argument("--no-peak-align", action="store_true", help="Disable automatic peak_offset_ms subtraction")
    parser.add_argument("--sfx-stem-out", default="", help="Optional path to export isolated sidechain-ducked SFX stem WAV")
    parser.add_argument("--audit-out", default="", help="Optional JSON path for 5-checkpoint audio QA listening report")
    parser.add_argument("--out", required=True, help="Output mastered WAV path")
    args = parser.parse_args()

    narration = Path(args.narration)
    if not narration.is_file():
        print(f"ERROR: Narration file not found: {narration}", file=sys.stderr)
        return 2

    catalog = load_sfx_catalog(Path(args.catalog))
    align_to_peak = not args.no_peak_align

    events: list[dict] = []
    if args.events_json:
        raw_events = json.loads(Path(args.events_json).read_text(encoding="utf-8"))
        for ev in raw_events:
            sfx_id = ev["sfx_id"]
            if sfx_id not in catalog:
                raise KeyError(f"Unknown sfx_id '{sfx_id}'")
            entry = catalog[sfx_id]
            use_peak = ev.get("align_to_peak", align_to_peak)
            peak_shift = entry["peak_offset_ms"] if use_peak else 0
            events.append({
                "sfx_id": sfx_id,
                "wav_path": entry["wav_path"],
                "target_ms": int(ev["at_ms"]) - args.time_offset_ms,
                "abs_ms": max(0, int(ev["at_ms"]) - args.time_offset_ms - peak_shift),
                "peak_offset_ms": peak_shift,
                "gain_db": float(ev.get("gain_db", -10.0)),
            })
    else:
        scene_files: list[Path] = [Path(p) for p in args.scene]
        if args.scenes_dir:
            scene_files.extend(sorted(Path(args.scenes_dir).glob("scene_*.json")))
        if scene_files:
            events = collect_sfx_events(scene_files, catalog, time_offset_ms=args.time_offset_ms, align_to_peak=align_to_peak)

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory() as tmp:
        pre_norm_wav = Path(tmp) / "pre_norm.wav"

        cmd_mix = ["ffmpeg", "-y", "-loglevel", "error", "-i", str(narration)]
        for ev in events:
            cmd_mix.extend(["-i", str(ev["wav_path"])])

        filter_parts = [
            "[0:a]aformat=sample_rates=48000:channel_layouts=stereo,apad=pad_dur=0.1[narr_pad]",
            "[narr_pad]asplit=2[narr_sc][narr_mix]",
        ]
        if events:
            sfx_labels = []
            for idx, ev in enumerate(events, start=1):
                lbl = f"sfx_{idx}"
                filter_parts.append(
                    f"[{idx}:a]aformat=sample_rates=48000:channel_layouts=stereo,"
                    f"volume={ev['gain_db']:.2f}dB,adelay={ev['abs_ms']}:all=1[{lbl}]"
                )
                sfx_labels.append(f"[{lbl}]")
            filter_parts.append(
                f"{''.join(sfx_labels)}amix=inputs={len(events)}:duration=longest:dropout_transition=0:normalize=0[sfx_raw]"
            )
            filter_parts.append(
                "[sfx_raw][narr_sc]sidechaincompress=threshold=0.03:ratio=4:attack=15:release=180[sfx_ducked]"
            )
            if args.sfx_stem_out:
                filter_parts.append("[sfx_ducked]asplit=2[sfx_for_mix][sfx_stem]")
                filter_parts.append(
                    "[narr_mix][sfx_for_mix]amix=inputs=2:duration=first:dropout_transition=0:normalize=0[pre_norm]"
                )
            else:
                filter_parts.append(
                    "[narr_mix][sfx_ducked]amix=inputs=2:duration=first:dropout_transition=0:normalize=0[pre_norm]"
                )
        else:
            filter_parts.append("[narr_mix]acopy[pre_norm]")

        cmd_mix.extend([
            "-filter_complex", ";".join(filter_parts),
            "-map", "[pre_norm]",
            "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le",
            str(pre_norm_wav),
        ])
        if events and args.sfx_stem_out:
            stem_path = Path(args.sfx_stem_out)
            stem_path.parent.mkdir(parents=True, exist_ok=True)
            cmd_mix.extend([
                "-map", "[sfx_stem]",
                "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le",
                str(stem_path),
            ])
        subprocess.run(cmd_mix, check=True)

        p1 = subprocess.run(
            [
                "ffmpeg", "-y", "-i", str(pre_norm_wav),
                "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json",
                "-f", "null", "NUL" if sys.platform == "win32" else "/dev/null",
            ],
            capture_output=True,
            text=True,
            check=True,
        )
        m = parse_loudnorm_json(p1.stderr)
        if not m:
            print("ERROR: Failed to parse loudnorm pass-1 measurements.", file=sys.stderr)
            return 1

        ln_filter = (
            f"loudnorm=I=-14:TP=-1.5:LRA=11"
            f":measured_I={m['input_i']}"
            f":measured_LRA={m['input_lra']}"
            f":measured_TP={m['input_tp']}"
            f":measured_thresh={m['input_thresh']}"
            f":offset={m['target_offset']}"
            f":linear=true:print_format=json"
        )
        p2 = subprocess.run(
            [
                "ffmpeg", "-y", "-i", str(pre_norm_wav),
                "-af", ln_filter,
                "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le",
                str(out_path),
            ],
            capture_output=True,
            text=True,
            check=True,
        )
        out_m = parse_loudnorm_json(p2.stderr)

    # Build Real-SFX-inspired Top 5 Critical Listening Checkpoints for fast human/agent QA
    checkpoints: list[dict] = []
    if events:
        sorted_by_gain = sorted(events, key=lambda e: e["gain_db"], reverse=True)
        loudest = sorted_by_gain[0]
        checkpoints.append({
            "rank": 1,
            "reason": "loudest_impact_peak",
            "timestamp_sec": round(loudest.get("target_ms", loudest["abs_ms"]) / 1000.0, 2),
            "sfx_id": loudest["sfx_id"],
            "note": f"Verify punch clarity & no clipping at {loudest['gain_db']} dB (peak-shifted {loudest['peak_offset_ms']}ms)",
        })

        # Densest 3-second SFX cluster (catches SFX crowding)
        best_cluster = (0, events[0])
        for ev in events:
            t0 = ev["abs_ms"]
            cnt = sum(1 for other in events if 0 <= other["abs_ms"] - t0 <= 3000)
            if cnt > best_cluster[0]:
                best_cluster = (cnt, ev)
        checkpoints.append({
            "rank": 2,
            "reason": "densest_sfx_cluster",
            "timestamp_sec": round(best_cluster[1]["abs_ms"] / 1000.0, 2),
            "sfx_id": best_cluster[1]["sfx_id"],
            "note": f"{best_cluster[0]} SFX cues within a 3.0s window — check that narration stays clean",
        })

        # Largest internal-peak pre-roll alignment check
        largest_shift = max(events, key=lambda e: e["peak_offset_ms"])
        checkpoints.append({
            "rank": 3,
            "reason": "largest_peak_alignment_shift",
            "timestamp_sec": round(largest_shift.get("target_ms", largest_shift["abs_ms"]) / 1000.0, 2),
            "sfx_id": largest_shift["sfx_id"],
            "note": f"SFX pre-rolled by -{largest_shift['peak_offset_ms']}ms so peak hits visual cut frame",
        })

        # First & last SFX boundaries
        first_ev = min(events, key=lambda e: e["abs_ms"])
        last_ev = max(events, key=lambda e: e["abs_ms"])
        checkpoints.append({
            "rank": 4,
            "reason": "opening_sfx_entry",
            "timestamp_sec": round(first_ev["abs_ms"] / 1000.0, 2),
            "sfx_id": first_ev["sfx_id"],
            "note": "Check clean hook entry & ambient floor transition",
        })
        checkpoints.append({
            "rank": 5,
            "reason": "closing_sfx_tail",
            "timestamp_sec": round(last_ev.get("target_ms", last_ev["abs_ms"]) / 1000.0, 2),
            "sfx_id": last_ev["sfx_id"],
            "note": "Verify clean ending tail without abrupt cutoff",
        })

    result_payload = {
        "output": str(out_path),
        "sfx_stem": str(Path(args.sfx_stem_out)) if (events and args.sfx_stem_out) else None,
        "sfx_events_mixed": len(events),
        "align_to_peak": align_to_peak,
        "zero_music": True,
        "loudnorm": {
            "output_i": out_m.get("output_i"),
            "output_tp": out_m.get("output_tp"),
            "output_lra": out_m.get("output_lra"),
        },
        "listening_checkpoints_top5": checkpoints,
    }
    if args.audit_out:
        audit_path = Path(args.audit_out)
        audit_path.parent.mkdir(parents=True, exist_ok=True)
        audit_path.write_text(json.dumps(result_payload, indent=2) + "\n", encoding="utf-8")

    print(json.dumps(result_payload, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
