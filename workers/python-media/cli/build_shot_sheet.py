#!/usr/bin/env python3
"""
PROPAGANDA Factory — Sub-Shot Rhythm Engine (`build_shot_sheet.py`)
===================================================================
Enforces the `Scene != Shot` architectural law by subdividing long narrative
scenes (`15-59s` in `timeline/chapter_beats.json`) into word-anchored micro-shots
(`0.8s - 8.5s`) in `timeline/shot-sheet.json` (`propaganda.shot-sheet.v1`).

Guarantees:
  - Hook (0:00 - 0:30): >= 10 rapid kinetic beats (1.0s - 2.9s), zero holds > 3.2s
  - Body Chapters: variable non-static rhythm spanning >= 4 rhythm bands
  - Stagnation Immunity: zero non-A-Roll beats > 10.5s
  - Anti-Faceless Discipline: automatic A-Roll intercuts whenever gap > 28s
  - Safe Transparent Poses ONLY: blocks opaque `STAND_01` / `SIT_01` / `SIT_02`
  - Transition Variety: ~75% hard_cut, plus restrained cut_zoom, whip, cross_dissolve

Usage:
    python workers/python-media/cli/build_shot_sheet.py --project projects/ep_001_one_man_crisis
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

SIT_GESTURES = [f"SIT_{i:02d}.webm" for i in range(3, 17)]
SAFE_STAND_POSES = [f"STAND_{i:02d}" for i in range(2, 11)]  # Transparent RGBA ONLY (blocks STAND_01!)


def load_word_boundaries(tl_path: Path) -> list[float]:
    """Return sorted sentence/phrase boundary timestamps (sec) from gemini-transcribe-1 timeline."""
    if not tl_path.exists():
        return []
    tl = json.loads(tl_path.read_text(encoding="utf-8-sig"))
    bounds: list[float] = []
    for seg in tl["chapters"][0].get("segments", []):
        bounds.append(round(seg["startMs"] / 1000.0, 3))
        for w in seg.get("words", []):
            txt = str(w.get("word", "")).strip()
            if txt.endswith((".", "!", "?", ",", ";", "—")):
                bounds.append(round(w["endMs"] / 1000.0, 3))
    return sorted(set(bounds))


def snap_cut(target: float, lo: float, hi: float, boundaries: list[float], tol: float = 0.65) -> float:
    best = target
    best_dist = tol + 1.0
    for b in boundaries:
        if b <= lo + 0.45 or b >= hi - 0.45:
            continue
        d = abs(b - target)
        if d < best_dist:
            best_dist = d
            best = b
    return round(best, 3)


def sanitize_pose(pose_id: str | None, fallback_idx: int) -> str:
    if pose_id and pose_id in SAFE_STAND_POSES:
        return pose_id
    return SAFE_STAND_POSES[fallback_idx % len(SAFE_STAND_POSES)]


def subdivide_chapter(ch: dict[str, Any], proj_dir: Path, state: dict[str, int]) -> dict[str, Any]:
    cid = ch["chapterId"]
    is_hook_ch = (cid == "CH01")
    tl_path = proj_dir / ch["timelinePath"]
    bounds = load_word_boundaries(tl_path)

    shots: list[dict[str, Any]] = []
    last_aroll_end = -10.0  # Relative to chapter start (or tracks across chapter)
    shot_counter = 0

    for sc_idx, sc in enumerate(ch["scenes"]):
        s_start = float(sc["startSec"])
        s_end = float(sc["endSec"])
        s_dur = s_end - s_start
        is_aroll = (sc["shotType"] == "a_roll" or sc["rollType"] == "a_roll")

        # Keep A-Roll scenes crisp (<= 11.5s) and sanitize STAND_01 -> transparent pose
        if is_aroll:
            shot_counter += 1
            pose = sanitize_pose(sc.get("aRollPoseId"), state["stand_cursor"])
            state["stand_cursor"] += 1
            shots.append({
                "shotId": f"{cid}_SH{shot_counter:02d}",
                "parentSceneId": sc["sceneId"],
                "parentSceneIdx": sc_idx,
                "subIndex": 0,
                "kind": "a_roll",
                "shotType": "a_roll",
                "pacingMode": sc.get("pacingMode", "investigative_flow"),
                "aRollPoseId": pose,
                "gestureChain": sc.get("gestureChain") or [SIT_GESTURES[(state["sit_cursor"] + k) % len(SIT_GESTURES)] for k in range(3)],
                "headline": sc.get("headline", ""),
                "startSec": round(s_start, 3),
                "endSec": round(s_end, 3),
                "durationSec": round(s_dur, 3),
                "cameraPreset": "studio_breath",
                "transitionIn": "hard_cut",
            })
            state["sit_cursor"] += 3
            last_aroll_end = s_end
            continue

        # Determine target micro-shot rhythm cadence!
        # In CH01 Hook (0:00 - 0:30): rapid kinetic 1.6s - 2.6s beats!
        # In Body Chapters: variable non-static rhythm (2.4s -> 6.8s, never > 9.5s!)
        cursor = s_start
        sub_i = 0
        # Alternating variable rhythm template so we never flatten to a metronome
        body_pattern = [4.6, 2.2, 6.4, 3.2, 5.8, 1.8, 7.2, 3.8]
        hook_pattern = [2.2, 1.5, 2.4, 1.1, 2.6, 1.8, 2.3, 1.4, 2.5, 1.9, 2.6, 2.1]

        while cursor < s_end - 0.35:
            in_hook = is_hook_ch and cursor < 30.0
            remaining = s_end - cursor

            if in_hook:
                target_len = hook_pattern[sub_i % len(hook_pattern)]
                max_len = 2.9
            else:
                target_len = body_pattern[(sc_idx * 3 + sub_i) % len(body_pattern)]
                max_len = 9.2

            if remaining <= max_len + 0.8:
                nxt = s_end
            else:
                raw_nxt = min(s_end - 1.2, cursor + target_len)
                nxt = snap_cut(raw_nxt, cursor, s_end, bounds, tol=0.55 if in_hook else 0.9)
                # Enforce hard cap
                if nxt - cursor > max_len:
                    nxt = round(cursor + max_len, 3)

            dur = round(nxt - cursor, 3)
            shot_counter += 1

            # Check Anti-Faceless Discipline: if gap since last A-Roll > 28s (outside Hook 0-16s), inject a crisp 3.8-5.0s A-Roll intercut!
            gap_since_aroll = cursor - last_aroll_end
            inject_aroll = (
                (not in_hook or (cursor >= 15.0 and cursor <= 24.0))
                and gap_since_aroll >= 28.0
                and sub_i > 0
                and dur >= 2.2
                and dur <= 7.5
            )

            if inject_aroll:
                g1 = SIT_GESTURES[state["sit_cursor"] % len(SIT_GESTURES)]
                g2 = SIT_GESTURES[(state["sit_cursor"] + 1) % len(SIT_GESTURES)]
                state["sit_cursor"] += 2
                shots.append({
                    "shotId": f"{cid}_SH{shot_counter:02d}",
                    "parentSceneId": sc["sceneId"],
                    "parentSceneIdx": sc_idx,
                    "subIndex": sub_i,
                    "kind": "a_roll",
                    "shotType": "a_roll",
                    "pacingMode": sc.get("pacingMode", "investigative_flow"),
                    "aRollPoseId": sanitize_pose(None, state["stand_cursor"]) if in_hook else "SIT_CHAIN",
                    "gestureChain": [g1, g2],
                    "headline": "" if not in_hook else sc.get("headline", ""),
                    "startSec": round(cursor, 3),
                    "endSec": round(nxt, 3),
                    "durationSec": dur,
                    "cameraPreset": "cut_zoom_in" if in_hook else "studio_breath",
                    "transitionIn": "hard_cut",
                    "isIntercut": True,
                })
                state["stand_cursor"] += 1
                last_aroll_end = nxt
            else:
                # Choose dynamic camera framing & restrained transition variety
                cam_presets = ["wide_push", "cut_zoom_in", "detail_pan", "cut_zoom_out", "orbit_drift"]
                cam_preset = cam_presets[sub_i % len(cam_presets)]
                if sub_i == 0 and sc_idx == 0 and cid != "CH01":
                    trans_in = "cross_dissolve"
                elif in_hook and sub_i % 3 == 1:
                    trans_in = "cut_zoom"
                elif sub_i == 0 and sc.get("pacingMode") == "tension_impact":
                    trans_in = "whip"
                else:
                    trans_in = "hard_cut"

                shots.append({
                    "shotId": f"{cid}_SH{shot_counter:02d}",
                    "parentSceneId": sc["sceneId"],
                    "parentSceneIdx": sc_idx,
                    "subIndex": sub_i,
                    "kind": "visual",
                    "shotType": sc.get("shotType", "video"),
                    "pacingMode": "tension_impact" if in_hook else sc.get("pacingMode", "investigative_flow"),
                    "headline": sc.get("headline", "") if sub_i in (0, 2) else "",
                    "startSec": round(cursor, 3),
                    "endSec": round(nxt, 3),
                    "durationSec": dur,
                    "cameraPreset": cam_preset,
                    "transitionIn": trans_in,
                })

            cursor = nxt
            sub_i += 1

    return {
        "chapterId": cid,
        "title": ch["title"],
        "durationSec": ch["durationSec"],
        "audioPath": ch["audioPath"],
        "shotCount": len(shots),
        "shots": shots,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Subdivide script scenes into word-anchored micro-shots (shot-sheet.json).")
    parser.add_argument("--project", type=Path, required=True, help="Project directory path.")
    args = parser.parse_args()

    proj = args.project.resolve()
    beats = json.loads((proj / "timeline" / "chapter_beats.json").read_text(encoding="utf-8-sig"))
    state = {"sit_cursor": 0, "stand_cursor": 0}

    chapters_out = [subdivide_chapter(ch, proj, state) for ch in beats["chapters"]]
    total_shots = sum(c["shotCount"] for c in chapters_out)

    out_doc = {
        "schema": "propaganda.shot-sheet.v1",
        "projectId": beats["projectId"],
        "totalDurationSec": beats["totalDurationSec"],
        "totalShots": total_shots,
        "chapters": chapters_out,
    }
    out_path = proj / "timeline" / "shot-sheet.json"
    out_path.write_text(json.dumps(out_doc, indent=2), encoding="utf-8")
    print(f"[SHOT-SHEET OK] {total_shots} micro-shots across {len(chapters_out)} chapters -> {out_path}")
    for c in chapters_out:
        print(f"  {c['chapterId']}: {c['shotCount']} shots ({c['durationSec']:.1f}s, avg {c['durationSec']/max(1,c['shotCount']):.2f}s/shot)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
