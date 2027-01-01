#!/usr/bin/env python3
"""Deterministic FFmpeg concat assembly & ffprobe A/V sync QA verifier."""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
import tempfile
from pathlib import Path


def probe_av(path: Path) -> dict:
    proc = subprocess.run(
        ["ffprobe", "-v", "quiet", "-print_format", "json", "-show_format", "-show_streams", str(path)],
        capture_output=True,
        text=True,
        check=True,
    )
    data = json.loads(proc.stdout)
    video = next((s for s in data.get("streams", []) if s.get("codec_type") == "video"), None)
    audio = next((s for s in data.get("streams", []) if s.get("codec_type") == "audio"), None)
    return {
        "duration_sec": float(data.get("format", {}).get("duration") or 0.0),
        "video": {
            "codec": video.get("codec_name"),
            "pix_fmt": video.get("pix_fmt"),
            "width": video.get("width"),
            "height": video.get("height"),
            "fps": video.get("r_frame_rate"),
            "duration": float(video.get("duration") or 0.0),
        } if video else None,
        "audio": {
            "codec": audio.get("codec_name"),
            "sample_rate": audio.get("sample_rate"),
            "channels": audio.get("channels"),
            "duration": float(audio.get("duration") or 0.0),
        } if audio else None,
    }


def _chunks_uniform_h264(chunks: list[Path]) -> bool:
    """Return True only when all chunks share h264/yuv420p and identical geometry/fps."""
    sigs: set[tuple] = set()
    for chunk in chunks:
        v = probe_av(chunk).get("video")
        if not v or v.get("codec") != "h264" or v.get("pix_fmt") != "yuv420p":
            return False
        sigs.add((v.get("codec"), v.get("pix_fmt"), v.get("width"), v.get("height"), v.get("fps")))
    return len(sigs) == 1


def main() -> int:
    parser = argparse.ArgumentParser(description="Concatenate approved scene chunks with mastered audio.")
    parser.add_argument("--chunks-dir", required=True, help="Directory with ordered scene_*.mp4 chunks")
    parser.add_argument("--audio", required=True, help="Mastered WAV audio path")
    parser.add_argument("--out", required=True, help="Output final_master.mp4 path")
    parser.add_argument("--max-drift-sec", type=float, default=0.5, help="Max allowed A/V duration drift (sec)")
    args = parser.parse_args()

    chunks_dir = Path(args.chunks_dir)
    audio_path = Path(args.audio)
    out_path = Path(args.out)

    chunks = sorted(chunks_dir.glob("scene_*.mp4"))
    if not chunks:
        print(f"ERROR: No scene_*.mp4 chunks found in {chunks_dir}", file=sys.stderr)
        return 2
    if not audio_path.is_file():
        print(f"ERROR: Master audio not found: {audio_path}", file=sys.stderr)
        return 2

    out_path.parent.mkdir(parents=True, exist_ok=True)

    uniform_h264 = _chunks_uniform_h264(chunks)
    video_encode_args = (
        ["-c:v", "copy"]
        if uniform_h264
        else ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-preset", "veryfast"]
    )

    with tempfile.TemporaryDirectory() as tmp:
        list_file = Path(tmp) / "concat_list.txt"
        lines = [f"file '{c.resolve().as_posix()}'" for c in chunks]
        list_file.write_text("\n".join(lines) + "\n", encoding="utf-8")

        cmd = [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(list_file),
            "-i",
            str(audio_path),
            "-map",
            "0:v:0",
            "-map",
            "1:a:0",
            *video_encode_args,
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-movflags",
            "+faststart",
            "-shortest",
            str(out_path),
        ]
        subprocess.run(cmd, check=True)

    qa = probe_av(out_path)
    if not qa["video"] or not qa["audio"]:
        print("ERROR: Output MP4 missing video or audio stream.", file=sys.stderr)
        return 1

    drift = abs(qa["video"]["duration"] - qa["audio"]["duration"])
    qa["av_drift_sec"] = round(drift, 4)
    qa["chunks_count"] = len(chunks)
    qa["output"] = str(out_path)
    print(json.dumps(qa, indent=2))
    return 0 if drift <= args.max_drift_sec else 1


if __name__ == "__main__":
    raise SystemExit(main())
