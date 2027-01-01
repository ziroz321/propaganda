"""
Generate restrained, taste-calibrated, peak-aligned SFX timelines (`zero_music: true`)
for all 7 chapters of Episode 01, honoring `docs/sound-taste-log.json`
(preferring `cam_air_pan_ov_01` over `cam_lens_move_ov_01`), and master every chapter
to -14.0 LUFS / -1.5 dBTP via `workers/python-media/cli/mix_sfx_master.py`.
Also outputs a unified `timeline/sfx_events_master.json` ready for `PROPAGANDA Audio Station`.
"""
import json
import subprocess
from pathlib import Path

ROOT = Path(r"C:\Users\moh15\propaganda")
PROJ = ROOT / "projects" / "ep_001_one_man_crisis"
PY = ROOT / "workers" / "python-media" / ".venv" / "Scripts" / "python.exe"
MIX_SCRIPT = ROOT / "workers" / "python-media" / "cli" / "mix_sfx_master.py"

BEATS = json.loads((PROJ / "timeline" / "chapter_beats.json").read_text(encoding="utf-8-sig"))


def build_chapter_events(ch: dict) -> list[dict]:
    cid = ch["chapterId"]
    dur_ms = int(ch["actualDurationMs"])
    scenes = ch["scenes"]
    events: list[dict] = []

    # Subtle ambient foundation at chapter opening (respecting zero_music: true)
    amb_id = "amb_window_rain_dsp_01" if cid in ("CH01", "CH05", "CH06") else "amb_crt_hum_dsp_01"
    events.append({
        "sfx_id": amb_id,
        "at_ms": 150,
        "gain_db": -20.0,
        "align_to_peak": False,
        "note": f"{cid} subtle room/weather ambience bed",
    })

    # Place disciplined, peak-aligned SFX on scene boundaries & key evidence reveals
    last_sfx_ms = -5000
    for idx, sc in enumerate(scenes):
        t_ms = int(sc["startMs"])
        st = sc["shotType"]
        mode = sc["pacingMode"]

        # Opening impact on chapter start
        if idx == 0:
            if cid in ("CH01", "CH05", "CH06"):
                events.append({
                    "sfx_id": "drama_sub_hit_dsp_01",
                    "at_ms": 180,
                    "gain_db": -7.0,
                    "align_to_peak": True,
                    "note": f"{sc['sceneId']} opening tension drop",
                })
            else:
                events.append({
                    "sfx_id": "drama_verdict_thud_dsp_01",
                    "at_ms": 220,
                    "gain_db": -8.5,
                    "align_to_peak": True,
                    "note": f"{sc['sceneId']} chapter title card hit",
                })
            last_sfx_ms = 220
            continue

        # Anti-crowding guard: keep >= 3.2s breathing space between cues
        if t_ms - last_sfx_ms < 3200:
            continue

        if st == "document":
            events.append({
                "sfx_id": "paper_turn_real_ov_01",
                "at_ms": t_ms,
                "gain_db": -9.5,
                "align_to_peak": True,
                "note": f"{sc['sceneId']} document reveal",
            })
            if sc["durationSec"] > 10:
                events.append({
                    "sfx_id": "ui_marker_sweep_dsp_01",
                    "at_ms": t_ms + 3600,
                    "gain_db": -10.5,
                    "align_to_peak": True,
                    "note": f"{sc['sceneId']} highlighter sweep",
                })
            last_sfx_ms = t_ms + 3600
        elif st in ("map", "scene_3d", "motion_graphics"):
            events.append({
                "sfx_id": "cam_air_pan_ov_01",  # Honoring sound-taste-log preference!
                "at_ms": t_ms,
                "gain_db": -11.5,
                "align_to_peak": True,
                "note": f"{sc['sceneId']} spatial camera arrival",
            })
            if mode == "tension_impact":
                events.append({
                    "sfx_id": "drama_sub_hit_dsp_01",
                    "at_ms": min(dur_ms - 1500, t_ms + 4200),
                    "gain_db": -7.5,
                    "align_to_peak": True,
                    "note": f"{sc['sceneId']} key reveal impact",
                })
            last_sfx_ms = t_ms + 4200
        elif st == "chart":
            events.append({
                "sfx_id": "ui_soft_lock_dsp_01",
                "at_ms": t_ms,
                "gain_db": -10.0,
                "align_to_peak": True,
                "note": f"{sc['sceneId']} data chart lock",
            })
            if cid in ("CH01", "CH05"):
                events.append({
                    "sfx_id": "clock_tick_real_ov_01",
                    "at_ms": min(dur_ms - 2500, t_ms + 4500),
                    "gain_db": -13.0,
                    "align_to_peak": False,
                    "note": f"{sc['sceneId']} countdown tension",
                })
            last_sfx_ms = t_ms + 4500
        elif st == "a_roll":
            events.append({
                "sfx_id": "cam_whoosh_soft_ov_01",
                "at_ms": t_ms,
                "gain_db": -11.5,
                "align_to_peak": True,
                "note": f"{sc['sceneId']} presenter return",
            })
            last_sfx_ms = t_ms
        elif st in ("video", "image", "kinetic_typography"):
            sfx_choice = "trans_cinematic_whoosh_dsp_01" if mode == "tension_impact" else "trans_swish_cut_ov_01"
            events.append({
                "sfx_id": sfx_choice,
                "at_ms": t_ms,
                "gain_db": -9.5,
                "align_to_peak": True,
                "note": f"{sc['sceneId']} visual cut",
            })
            last_sfx_ms = t_ms

        # Final chapter climax/turning-point thud near chapter close
        if idx == len(scenes) - 1 and dur_ms - t_ms > 5000:
            events.append({
                "sfx_id": "drama_verdict_thud_dsp_01",
                "at_ms": max(t_ms + 1500, dur_ms - 2600),
                "gain_db": -8.0,
                "align_to_peak": True,
                "note": f"{cid} closing turning-point punctuation",
            })

    return events


def main() -> int:
    sfx_dir = PROJ / "audio" / "sfx"
    sfx_dir.mkdir(parents=True, exist_ok=True)
    master_events = []
    offset_ms = 0

    for ch in BEATS["chapters"]:
        cid = ch["chapterId"]
        slug = cid.lower()
        vo_wav = PROJ / ch["audioPath"]
        events = build_chapter_events(ch)
        ev_path = sfx_dir / f"sfx_events_{slug}.json"
        ev_path.write_text(json.dumps(events, indent=2), encoding="utf-8")

        master_wav = sfx_dir / f"{slug}_master.wav"
        stem_wav = sfx_dir / f"{slug}_sfx_stem.wav"
        audit_json = sfx_dir / f"{slug}_sfx_audit.json"

        subprocess.run(
            [
                str(PY), str(MIX_SCRIPT),
                "--narration", str(vo_wav),
                "--events-json", str(ev_path),
                "--out", str(master_wav),
                "--sfx-stem-out", str(stem_wav),
                "--audit-out", str(audit_json),
            ],
            check=True,
        )
        for ev in events:
            master_events.append({
                **ev,
                "chapterId": cid,
                "at_ms": ev["at_ms"] + offset_ms,
            })
        offset_ms += int(ch["actualDurationMs"])
        print(f"[MIX-OK] {cid}: {len(events)} SFX cues -> {master_wav.name}", flush=True)

    (PROJ / "timeline" / "sfx_events_master.json").write_text(
        json.dumps({"projectId": "ep_001_one_man_crisis", "total_events": len(master_events), "events": master_events}, indent=2),
        encoding="utf-8",
    )
    print(f"ALL_7_CHAPTER_AUDIO_MASTERS_OK total_cues={len(master_events)}", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
