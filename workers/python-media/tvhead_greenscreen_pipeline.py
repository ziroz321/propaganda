"""Green-screen preparation, seamless stitching, and chroma-key pipeline for TV-Head presenter clips.

Subcommands:
  prep    --input <transparent.png> --output <greenscreen.png> [--width 1280] [--height 720]
  stitch  --inputs <c1.mp4> <c2.mp4> ... --output <master.mp4> [--fps 24]
  key     --input <greenscreen.mp4> --output <transparent.webm> [--preview-dir <dir>]
          [--preview-times 0.5,4.0,7.2] [--color 0x00FF00] [--similarity 0.16] [--blend 0.08] [--fps 24]
"""
from __future__ import annotations

import argparse
import subprocess
from pathlib import Path
from PIL import Image


def cmd_prep(args: argparse.Namespace) -> None:
    src = Path(args.input)
    dst = Path(args.output)
    dst.parent.mkdir(parents=True, exist_ok=True)

    with Image.open(src) as fg:
        fg_rgba = fg.convert("RGBA")
        if (fg_rgba.width, fg_rgba.height) != (args.width, args.height):
            fg_rgba = fg_rgba.resize((args.width, args.height), Image.Resampling.LANCZOS)

        bg = Image.new("RGBA", (args.width, args.height), (0, 255, 0, 255))
        composed = Image.alpha_composite(bg, fg_rgba).convert("RGB")
        composed.save(dst, format="PNG")
    print(f"Prepared green-screen frame: {dst} ({args.width}x{args.height})")


def cmd_stitch(args: argparse.Namespace) -> None:
    inputs = [Path(p) for p in args.inputs]
    dst = Path(args.output)
    dst.parent.mkdir(parents=True, exist_ok=True)

    # Trim 1 duplicate boundary frame on clips 2..N so start-end joins have zero 2-frame stutter.
    cmd = ["ffmpeg", "-y"]
    for p in inputs:
        cmd.extend(["-i", str(p)])

    filter_parts = []
    concat_labels = []
    for idx in range(len(inputs)):
        label = f"v{idx}"
        if idx == 0:
            filter_parts.append(f"[{idx}:v]fps={args.fps},setpts=PTS-STARTPTS[{label}]")
        else:
            filter_parts.append(
                f"[{idx}:v]fps={args.fps},trim=start_frame=1,setpts=PTS-STARTPTS[{label}]"
            )
        concat_labels.append(f"[{label}]")

    filter_parts.append(f"{''.join(concat_labels)}concat=n={len(inputs)}:v=1:a=0[vout]")
    filter_complex = ";".join(filter_parts)

    cmd.extend(
        [
            "-filter_complex",
            filter_complex,
            "-map",
            "[vout]",
            "-an",
            "-c:v",
            "libx264",
            "-crf",
            "16",
            "-pix_fmt",
            "yuv420p",
            "-r",
            str(args.fps),
            str(dst),
        ]
    )
    subprocess.run(cmd, check=True)
    print(f"Stitched {len(inputs)} clips seamlessly into: {dst}")


def cmd_key(args: argparse.Namespace) -> None:
    src = Path(args.input)
    dst = Path(args.output)
    dst.parent.mkdir(parents=True, exist_ok=True)

    vf = (
        f"chromakey={args.color}:{args.similarity}:{args.blend},"
        f"despill=type=green:mix=0.55:expand=0.1,"
        f"format=yuva420p"
    )
    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(src),
        "-vf",
        vf,
        "-an",
        "-c:v",
        "libvpx-vp9",
        "-pix_fmt",
        "yuva420p",
        "-auto-alt-ref",
        "0",
        "-crf",
        str(args.crf),
        "-b:v",
        "0",
        "-row-mt",
        "1",
        "-threads",
        "8",
        "-r",
        str(args.fps),
        str(dst),
    ]
    subprocess.run(cmd, check=True)
    print(f"Chroma-keyed transparent WebM: {dst}")

    if args.preview_dir:
        pdir = Path(args.preview_dir)
        pdir.mkdir(parents=True, exist_ok=True)
        times = [float(t.strip()) for t in args.preview_times.split(",") if t.strip()]
        max_d = int(max(times) + 5) if times else 15
        for ts in times:
            out_img = pdir / f"preview_{str(ts).replace('.', '_')}s.jpg"
            preview_cmd = [
                "ffmpeg",
                "-y",
                "-f",
                "lavfi",
                "-i",
                f"color=c=#101622:s=1920x1080:d={max_d}",
                "-c:v",
                "libvpx-vp9",
                "-i",
                str(dst),
                "-filter_complex",
                "[1:v]scale=1920:1080[fg];[0:v][fg]overlay=0:0:shortest=1",
                "-ss",
                str(ts),
                "-frames:v",
                "1",
                str(out_img),
                "-loglevel",
                "error",
            ]
            subprocess.run(preview_cmd, check=True)
            print(f"Saved composite preview frame: {out_img}")


def main() -> None:
    parser = argparse.ArgumentParser(description="TV-Head green-screen prep, stitch & chroma-key pipeline")
    sub = parser.add_subparsers(dest="command", required=True)

    p_prep = sub.add_parser("prep", help="Composite transparent PNG onto solid #00FF00 green screen")
    p_prep.add_argument("--input", required=True)
    p_prep.add_argument("--output", required=True)
    p_prep.add_argument("--width", type=int, default=1280)
    p_prep.add_argument("--height", type=int, default=720)
    p_prep.set_defaults(func=cmd_prep)

    p_stitch = sub.add_parser("stitch", help="Seamlessly concatenate start-end green-screen MP4 clips")
    p_stitch.add_argument("--inputs", nargs="+", required=True)
    p_stitch.add_argument("--output", required=True)
    p_stitch.add_argument("--fps", type=int, default=24)
    p_stitch.set_defaults(func=cmd_stitch)

    p_key = sub.add_parser("key", help="Chroma-key green-screen MP4 into transparent VP9 WebM")
    p_key.add_argument("--input", required=True)
    p_key.add_argument("--output", required=True)
    p_key.add_argument("--preview-dir", default="")
    p_key.add_argument("--preview-times", default="0.5,4.0,7.2")
    p_key.add_argument("--color", default="0x00FF00")
    p_key.add_argument("--similarity", type=float, default=0.16)
    p_key.add_argument("--blend", type=float, default=0.08)
    p_key.add_argument("--crf", type=int, default=24)
    p_key.add_argument("--fps", type=int, default=24)
    p_key.set_defaults(func=cmd_key)

    args = parser.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
