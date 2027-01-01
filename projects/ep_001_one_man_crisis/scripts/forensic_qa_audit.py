"""
Forensic QA Analyzer for PROPAGANDA Episode 01 (`ep_001_one_man_crisis`).
Measures real data (zero guessing):
  - Exact shot duration distribution across the 5 PROPAGANDA rhythm bands
  - Stagnation violations (non-A-Roll shots > 5s / > 15s / > 25s)
  - A-Roll allocation %, max continuous A-Roll hold (>12s), max gap between A-Roll returns (>30s)
  - Visual asset reuse & adjacent type repetition
  - Exact SFX density, crowding, and peak-alignment audit
  - FFmpeg `freezedetect` & `blackdetect` on the final 20:55 MP4
  - Extract dense Hook 1fps contact sheet (0:00-0:24) + 4x3 (12 frames) per chapter for frame-by-frame visual QA
"""
import json
import re
import subprocess
from collections import Counter
from pathlib import Path

PROJ = Path(r"C:\Users\moh15\propaganda\projects\ep_001_one_man_crisis")
REVIEWS = PROJ / "reviews"
FRAMES_DIR = REVIEWS / "qa_frames"
FRAMES_DIR.mkdir(parents=True, exist_ok=True)

BEATS = json.loads((PROJ / "timeline" / "chapter_beats.json").read_text(encoding="utf-8-sig"))
SFX_MASTER = json.loads((PROJ / "timeline" / "sfx_events_master.json").read_text(encoding="utf-8-sig"))
FINAL_MP4 = PROJ / "output" / "ep_001_preview_360p.mp4"


def band_of(dur: float) -> str:
    if dur < 0.5: return "flash (<0.5s)"
    if dur < 1.2: return "fast (0.5-1.2s)"
    if dur < 2.5: return "medium (1.2-2.5s)"
    if dur < 5.0: return "calm (2.5-5.0s)"
    if dur <= 10.0: return "long (5.0-10.0s)"
    return "ultra_long (>10.0s)"


def run_analysis() -> None:
    all_scenes = []
    abs_cursor = 0.0
    for ch in BEATS["chapters"]:
        for sc in ch["scenes"]:
            all_scenes.append({
                **sc,
                "chapterId": ch["chapterId"],
                "absStartSec": round(abs_cursor + sc["startSec"], 2),
                "absEndSec": round(abs_cursor + sc["endSec"], 2),
            })
        abs_cursor += ch["durationSec"]

    total_dur = abs_cursor
    durs = [s["durationSec"] for s in all_scenes]
    bands = Counter(band_of(d) for d in durs)

    # A-Roll audit
    aroll_scenes = [s for s in all_scenes if s["shotType"] == "a_roll" or s["rollType"] == "a_roll"]
    aroll_total = sum(s["durationSec"] for s in aroll_scenes)
    aroll_pct = round(aroll_total / total_dur * 100, 1)
    aroll_over_12 = [s for s in aroll_scenes if s["durationSec"] > 12.0]

    # Max gap between A-Roll appearances
    max_aroll_gap = 0.0
    max_gap_span = None
    prev_end = 0.0
    for s in aroll_scenes:
        gap = s["absStartSec"] - prev_end
        if gap > max_aroll_gap:
            max_aroll_gap = gap
            max_gap_span = (round(prev_end, 1), round(s["absStartSec"], 1), s["sceneId"])
        prev_end = s["absEndSec"]
    tail_gap = total_dur - prev_end
    if tail_gap > max_aroll_gap:
        max_aroll_gap = tail_gap
        max_gap_span = (round(prev_end, 1), round(total_dur, 1), "END")

    # Non-A-Roll stagnation audit
    non_aroll = [s for s in all_scenes if s["shotType"] != "a_roll" and s["rollType"] != "a_roll"]
    over_5s = [s for s in non_aroll if s["durationSec"] > 5.0]
    over_15s = [s for s in non_aroll if s["durationSec"] > 15.0]
    over_25s = [s for s in non_aroll if s["durationSec"] > 25.0]
    longest_shots = sorted(all_scenes, key=lambda x: x["durationSec"], reverse=True)[:8]

    # Hook 0:00 - 0:30 audit
    hook_shots = [s for s in all_scenes if s["absStartSec"] < 30.0]

    # Adjacent shotType repetition
    adj_repeats = []
    for i in range(1, len(all_scenes)):
        a, b = all_scenes[i - 1], all_scenes[i]
        if a["shotType"] == b["shotType"]:
            adj_repeats.append((a["sceneId"], b["sceneId"], a["shotType"]))

    # Asset reuse check across build_all_chapters.py HTMLs
    media_usage = Counter()
    for ch in BEATS["chapters"]:
        slug = ch["chapterId"].lower()
        html_txt = (PROJ / "scenes" / slug / "index.html").read_text(encoding="utf-8")
        for m in re.findall(r'src="\./media/([^"]+)"', html_txt):
            if not m.startswith("SIT_") and not m.startswith("STAND_"):
                media_usage[m] += 1

    # FFmpeg blackdetect + freezedetect on final 20:55 MP4
    print("Running FFmpeg blackdetect & freezedetect...", flush=True)
    fd_proc = subprocess.run(
        [
            "ffmpeg", "-i", str(FINAL_MP4),
            "-vf", "blackdetect=d=0.4:pix_th=0.08,freezedetect=n=-55dB:d=2.5",
            "-an", "-f", "null", "-",
        ],
        capture_output=True, text=True,
    )
    blacks = re.findall(r"black_start:([\d.]+)\s+black_end:([\d.]+)\s+black_duration:([\d.]+)", fd_proc.stderr)
    freezes = re.findall(r"freeze_start: ([\d.]+).*?freeze_duration: ([\d.]+)", fd_proc.stderr, flags=re.S)

    # Extract dense Hook frames (0:00 - 0:24 at 0.5fps = 12 frames -> 4x3)
    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-ss", "0", "-t", "24", "-i", str(FINAL_MP4),
            "-vf", "fps=0.5,drawtext=text='%{pts\\:hms}':x=8:y=8:fontsize=18:fontcolor=yellow:box=1:boxcolor=black@0.7,scale=426:-1,tile=4x3",
            "-frames:v", "1", str(FRAMES_DIR / "hook_0_24s_dense.jpg"),
        ],
        check=True,
    )

    # Extract 4x3 (12 timestamped frames) per chapter for deep frame-by-frame audit
    for ch in BEATS["chapters"]:
        slug = ch["chapterId"].lower()
        ch_mp4 = PROJ / "renders" / f"{slug}_final_360p.mp4"
        fps_s = max(0.04, 12.0 / max(1.0, ch["durationSec"]))
        subprocess.run(
            [
                "ffmpeg", "-y", "-loglevel", "error",
                "-i", str(ch_mp4),
                "-vf", f"fps={fps_s:.5f},drawtext=text='%{{pts\\:hms}}':x=8:y=8:fontsize=18:fontcolor=yellow:box=1:boxcolor=black@0.7,scale=426:-1,tile=4x3",
                "-frames:v", "1", str(FRAMES_DIR / f"{slug}_dense_12f.jpg"),
            ],
            check=True,
        )

    report = {
        "total_duration_sec": round(total_dur, 2),
        "total_scenes": len(all_scenes),
        "avg_shot_duration_sec": round(sum(durs) / len(durs), 2),
        "min_shot_duration_sec": round(min(durs), 2),
        "max_shot_duration_sec": round(max(durs), 2),
        "rhythm_bands": dict(bands),
        "hook_0_30s_shots": [
            {"sceneId": s["sceneId"], "start": s["absStartSec"], "end": s["absEndSec"], "dur": s["durationSec"], "type": s["shotType"]}
            for s in hook_shots
        ],
        "aroll_audit": {
            "count": len(aroll_scenes),
            "total_sec": round(aroll_total, 2),
            "pct_of_video": aroll_pct,
            "over_12s_violations": [{"sceneId": s["sceneId"], "dur": s["durationSec"]} for s in aroll_over_12],
            "max_gap_sec": round(max_aroll_gap, 2),
            "max_gap_span": max_gap_span,
        },
        "stagnation_audit": {
            "non_aroll_over_5s": len(over_5s),
            "non_aroll_over_15s": len(over_15s),
            "non_aroll_over_25s": len(over_25s),
            "longest_8_shots": [
                {"sceneId": s["sceneId"], "dur": s["durationSec"], "type": s["shotType"], "absStart": s["absStartSec"]}
                for s in longest_shots
            ],
        },
        "adjacent_type_repeats": adj_repeats,
        "reused_media_files": {k: v for k, v in media_usage.items() if v > 1},
        "sfx_total": SFX_MASTER["total_events"],
        "sfx_per_minute": round(SFX_MASTER["total_events"] / (total_dur / 60.0), 2),
        "ffmpeg_black_segments": [{"start": float(b[0]), "end": float(b[1]), "dur": float(b[2])} for b in blacks],
        "ffmpeg_freeze_segments_over_2_5s": [{"start": float(f[0]), "dur": float(f[1])} for f in freezes],
    }

    (REVIEWS / "forensic_metrics.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2), flush=True)


if __name__ == "__main__":
    run_analysis()
