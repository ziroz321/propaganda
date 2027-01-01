"""Deterministic reference video analyzer for PROPAGANDA.

Extracts:
  - analysis/source.json
  - analysis/scenes.json
  - analysis/style-dna.json
  - analysis/visual-rules.md
  - analysis/contact_sheets/reference-sheet.jpg
"""
from __future__ import annotations

import argparse
import json
import statistics
import subprocess
import sys
import wave
from datetime import datetime, timezone
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from scenedetect import ContentDetector, detect


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _download_if_url(source: str, out_dir: Path) -> tuple[Path, str | None, str]:
    if source.startswith(("http://", "https://")):
        dl_dir = out_dir.parent / "source"
        dl_dir.mkdir(parents=True, exist_ok=True)
        out_tpl = str(dl_dir / "reference.%(ext)s")
        cmd = [
            sys.executable,
            "-m",
            "yt_dlp",
            "--no-playlist",
            "-f",
            "bestvideo[height<=1080][ext=mp4]+bestaudio[ext=m4a]/best[height<=1080][ext=mp4]/best",
            "--merge-output-format",
            "mp4",
            "-o",
            out_tpl,
            source,
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode != 0:
            raise RuntimeError(f"yt-dlp failed:\n{res.stderr}")
        mp4s = sorted(dl_dir.glob("reference.*"), key=lambda p: p.stat().st_mtime, reverse=True)
        if not mp4s:
            raise FileNotFoundError("yt-dlp completed but no reference file was found")
        return mp4s[0], source, mp4s[0].stem

    p = Path(source).resolve()
    if not p.exists():
        raise FileNotFoundError(f"Reference video not found: {p}")
    return p, None, p.stem


def _probe(video_path: Path) -> dict[str, object]:
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-print_format",
        "json",
        "-show_format",
        "-show_streams",
        str(video_path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"ffprobe failed: {res.stderr}")
    data = json.loads(res.stdout)
    v_stream = next((s for s in data.get("streams", []) if s.get("codec_type") == "video"), None)
    if not v_stream:
        raise RuntimeError("No video stream found in reference file")

    fps_raw = v_stream.get("r_frame_rate", "30/1")
    num, den = (fps_raw.split("/") + ["1"])[:2]
    fps = float(num) / max(1.0, float(den))
    duration = float(data.get("format", {}).get("duration") or v_stream.get("duration") or 0.0)
    return {
        "width": int(v_stream.get("width", 0)),
        "height": int(v_stream.get("height", 0)),
        "fps": round(fps, 3),
        "durationSec": round(duration, 3),
        "codec": v_stream.get("codec_name"),
        "pixFmt": v_stream.get("pix_fmt"),
        "colorTransfer": v_stream.get("color_transfer"),
        "colorPrimaries": v_stream.get("color_primaries"),
    }


def _analyze_shots(video_path: Path, duration_sec: float, threshold: float) -> list[dict[str, object]]:
    scene_list = detect(str(video_path), ContentDetector(threshold=threshold))
    shots: list[dict[str, object]] = []
    if not scene_list:
        return [
            {
                "shotId": "SHOT_001",
                "startSec": 0.0,
                "endSec": round(duration_sec, 3),
                "durationSec": round(duration_sec, 3),
            }
        ]
    for idx, (start, end) in enumerate(scene_list, start=1):
        s_sec = round(start.get_seconds(), 3)
        e_sec = round(end.get_seconds(), 3)
        shots.append(
            {
                "shotId": f"SHOT_{idx:03d}",
                "startSec": s_sec,
                "endSec": e_sec,
                "durationSec": round(max(0.05, e_sec - s_sec), 3),
            }
        )
    return shots


def _sample_tone_and_palette(video_path: Path, shots: list[dict[str, object]]) -> dict[str, object]:
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise RuntimeError(f"OpenCV failed to open {video_path}")

    step = max(1, len(shots) // 24)
    sampled = shots[::step][:24]

    lumas: list[float] = []
    contrasts: list[float] = []
    sats: list[float] = []
    rgb_samples: list[np.ndarray] = []

    for sh in sampled:
        mid_ms = (float(sh["startSec"]) + float(sh["endSec"])) * 500.0
        cap.set(cv2.CAP_PROP_POS_MSEC, mid_ms)
        ok, frame = cap.read()
        if not ok or frame is None:
            continue
        small = cv2.resize(frame, (160, 90), interpolation=cv2.INTER_AREA)
        hsv = cv2.cvtColor(small, cv2.COLOR_BGR2HSV)
        gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
        rgb = cv2.cvtColor(small, cv2.COLOR_BGR2RGB)
        lumas.append(float(np.mean(gray)))
        contrasts.append(float(np.std(gray)))
        sats.append(float(np.mean(hsv[:, :, 1])))
        rgb_samples.append(rgb.reshape(-1, 3))

    cap.release()
    if not lumas:
        return {
            "avgLuma": 0.0,
            "avgContrast": 0.0,
            "avgSaturation": 0.0,
            "theme": "dark_noir",
            "palette": [{"hex": "#000000", "sharePct": 100.0, "role": "background"}],
        }

    avg_luma = round(statistics.mean(lumas), 2)
    avg_contrast = round(statistics.mean(contrasts), 2)
    avg_sat = round(statistics.mean(sats), 2)

    if avg_luma < 75:
        theme = "dark_noir"
    elif avg_sat < 35 and avg_contrast > 55:
        theme = "high_contrast_mono"
    elif avg_luma > 165:
        theme = "bright_clean"
    else:
        theme = "balanced_editorial"

    stacked = np.vstack(rgb_samples)
    pil_img = Image.fromarray(stacked.reshape(-1, 160, 3).astype(np.uint8), mode="RGB")
    quant = pil_img.quantize(colors=6, method=Image.Quantize.MEDIANCUT)
    raw_palette = quant.getpalette() or []
    counts = quant.getcolors() or []
    total_px = sum(c for c, _ in counts) or 1

    palette = []
    for rank, (count, idx) in enumerate(sorted(counts, key=lambda x: x[0], reverse=True)[:6]):
        r, g, b = raw_palette[idx * 3 : idx * 3 + 3]
        hex_code = f"#{r:02X}{g:02X}{b:02X}"
        role = "background" if rank == 0 else ("primary" if rank == 1 else ("secondary" if rank == 2 else "accent"))
        palette.append({"hex": hex_code, "sharePct": round((count / total_px) * 100.0, 2), "role": role})

    return {
        "avgLuma": avg_luma,
        "avgContrast": avg_contrast,
        "avgSaturation": avg_sat,
        "theme": theme,
        "palette": palette,
    }


def _generate_contact_sheet(video_path: Path, out_path: Path, duration_sec: float) -> str | None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    vcsi_bin = Path(sys.executable).parent / ("vcsi.exe" if sys.platform == "win32" else "vcsi")
    if vcsi_bin.exists():
        res = subprocess.run(
            [str(vcsi_bin), str(video_path), "-g", "4x4", "-w", "1920", "-o", str(out_path)],
            capture_output=True,
            text=True,
        )
        if res.returncode == 0 and out_path.exists():
            return str(out_path)

    # Fallback via FFmpeg evenly spaced 4x4 grid
    step = max(0.25, duration_sec / 16.0)
    fps_expr = f"1/{step:.4f}"
    res = subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-i",
            str(video_path),
            "-vf",
            f"fps={fps_expr},scale=480:270:flags=lanczos,tile=4x4:padding=4:margin=4:color=0x111318",
            "-frames:v",
            "1",
            str(out_path),
        ],
        capture_output=True,
        text=True,
    )
    return str(out_path) if res.returncode == 0 and out_path.exists() else None


def _write_visual_rules_md(style_dna: dict[str, object], out_path: Path) -> None:
    p = style_dna["pacing"]  # type: ignore[assignment]
    t = style_dna["visualTone"]  # type: ignore[assignment]
    r = style_dna["rules"]  # type: ignore[assignment]
    swatches = "\n".join(
        f"- `{c['hex']}` ({c['role']} — {c['sharePct']}%)"
        for c in t["palette"]  # type: ignore[index]
    )
    md = f"""# Visual & Pacing Rules Extracted From Reference Video

- **Source:** `{style_dna['referenceSource']['title']}` ({style_dna['referenceSource']['durationSec']}s — {style_dna['referenceSource']['width']}x{style_dna['referenceSource']['height']} @ {style_dna['referenceSource']['fps']}fps)
- **Visual Theme:** `{t['theme']}` (Luma `{t['avgLuma']}`, Contrast `{t['avgContrast']}`, Saturation `{t['avgSaturation']}`)

## 1. Pacing & Shot Distribution
- Detected shots: **{p['totalShots']}**
- Cut rate: **{p['cutsPerMinute']}** cuts/min
- Average shot length: **{p['avgShotSec']}s** (Median: `{p['medianShotSec']}s`)
- Fast cuts (`< 3s`): `{p['fastCutSharePct']}%` | Medium (`3–8s`): `{p['mediumShotSharePct']}%` | Long holds (`> 8s`): `{p['longHoldSharePct']}%`
- **Recommended bespoke beat range:** `{r['recommendedBeatRangeSec'][0]}s – {r['recommendedBeatRangeSec'][1]}s`

## 2. Dominant Color Palette
{swatches}

## 3. Non-Negotiable Production Rules
- Cardless Cinema (`cardlessCinema: true`) — floating typography and data, zero web cards or pill badges.
- Zero synthetic dev/HUD junk labels (`forbidDevAndEnglishJunkLabels: true`).
- Zero background music — voiceover + SFX only (`zeroMusic: true`).
- Safe 3D camera bounds: `zoom <= {r['cameraSafety']['maxZoom']}`, `|x| <= {r['cameraSafety']['maxPanX']}`, `|y| <= {r['cameraSafety']['maxPanY']}`, `padding >= {r['cameraSafety']['minSafePaddingPx']}px`.

> **Next Step:** Use this document + `contact_sheets/reference-sheet.jpg` to guide free `bespoke` scenes; selectively promote standout approved shots into `templates/`.
"""
    out_path.write_text(md, encoding="utf-8")


def _extract_audio_wav(video_path: Path, wav_path: Path) -> Path:
    wav_path.parent.mkdir(parents=True, exist_ok=True)
    res = subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-i",
            str(video_path),
            "-vn",
            "-ac",
            "1",
            "-ar",
            "16000",
            "-c:a",
            "pcm_s16le",
            str(wav_path),
        ],
        capture_output=True,
        text=True,
    )
    if res.returncode != 0:
        raise RuntimeError(f"FFmpeg audio extraction failed: {res.stderr}")
    return wav_path


def _load_wav_float32(wav_path: Path) -> np.ndarray:
    with wave.open(str(wav_path), "rb") as wf:
        raw = wf.readframes(wf.getnframes())
    return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0


def _transcribe_audio(
    video_path: Path,
    out_dir: Path,
    project_id: str,
    model_size: str = "base",
    language: str | None = "en",
    duration_sec: float = 0.0,
) -> dict[str, object]:
    from faster_whisper import WhisperModel

    wav_path = _extract_audio_wav(video_path, out_dir / "_tmp_audio_16k.wav")
    try:
        audio_np = _load_wav_float32(wav_path)
        model = WhisperModel(model_size, device="cpu", compute_type="int8")
        segments_iter, info = model.transcribe(
            audio_np,
            language=language or None,
            vad_filter=True,
            vad_parameters={"min_silence_duration_ms": 400},
            word_timestamps=True,
        )

        segments: list[dict[str, object]] = []
        pauses: list[dict[str, object]] = []
        total_words = 0
        total_speech_sec = 0.0
        prev_end = 0.0

        for idx, seg in enumerate(segments_iter, start=1):
            s_sec = round(float(seg.start), 3)
            e_sec = round(float(seg.end), 3)
            text = seg.text.strip()
            words = []
            if seg.words:
                for w in seg.words:
                    wt = w.word.strip()
                    if not wt:
                        continue
                    words.append(
                        {
                            "word": wt,
                            "startSec": round(float(w.start), 3),
                            "endSec": round(float(w.end), 3),
                        }
                    )
            w_count = len(words) if words else len(text.split())
            total_words += w_count
            total_speech_sec += max(0.0, e_sec - s_sec)

            if prev_end > 0 and (s_sec - prev_end) >= 0.7:
                pauses.append(
                    {
                        "startSec": round(prev_end, 3),
                        "endSec": s_sec,
                        "durationSec": round(s_sec - prev_end, 3),
                    }
                )
            prev_end = max(prev_end, e_sec)

            segments.append(
                {
                    "segmentId": f"SEG_{idx:04d}",
                    "startSec": s_sec,
                    "endSec": e_sec,
                    "durationSec": round(max(0.05, e_sec - s_sec), 3),
                    "wordCount": w_count,
                    "text": text,
                    "words": words,
                }
            )
    finally:
        if wav_path.exists():
            wav_path.unlink(missing_ok=True)

    ref_dur = duration_sec if duration_sec > 0 else max(prev_end, 0.01)
    total_silence = round(max(0.0, ref_dur - total_speech_sec), 2)
    wpm = round((total_words / max(0.1, total_speech_sec)) * 60.0, 1)
    overall_wpm = round((total_words / max(0.1, ref_dur)) * 60.0, 1)
    avg_seg = round(statistics.mean(float(s["durationSec"]) for s in segments), 2) if segments else 0.0
    longest_pause = round(max((float(p["durationSec"]) for p in pauses), default=0.0), 2)

    transcript_json = {
        "projectId": project_id,
        "engine": {"name": "faster-whisper", "model": model_size, "computeType": "int8", "device": "cpu"},
        "detectedLanguage": info.language,
        "languageProbability": round(float(info.language_probability), 3),
        "speechStats": {
            "totalSegments": len(segments),
            "totalWords": total_words,
            "totalSpeechSec": round(total_speech_sec, 2),
            "totalSilenceSec": total_silence,
            "speechRatioPct": round((total_speech_sec / ref_dur) * 100.0, 1),
            "speakingRateWpm": wpm,
            "overallRateWpm": overall_wpm,
            "avgSegmentSec": avg_seg,
            "pausesCount": len(pauses),
            "longestPauseSec": longest_pause,
        },
        "pauses": pauses,
        "segments": segments,
        "meta": {
            "schemaVersion": "1.0.0",
            "version": 1,
            "parentVersion": None,
            "updatedAt": _now_iso(),
            "updatedBy": "analyze_reference.py",
        },
    }
    (out_dir / "transcript.json").write_text(
        json.dumps(transcript_json, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return transcript_json


def _append_speech_rules_md(transcript_json: dict[str, object], md_path: Path) -> None:
    st = transcript_json["speechStats"]  # type: ignore[assignment]
    block = f"""
## 5. Speech Rhythm & Silence Profile (from `faster-whisper` — `transcript.json`)
- Detected language: `{transcript_json['detectedLanguage']}` (confidence `{transcript_json['languageProbability']}`)
- Total words: **{st['totalWords']}** words across **{st['totalSegments']}** segments
- Active speech ratio: **`{st['speechRatioPct']}%`** (speech: `{st['totalSpeechSec']}s` | silence/pauses: `{st['totalSilenceSec']}s`)
- Active speaking rate: **`{st['speakingRateWpm']} wpm`** (overall rate: `{st['overallRateWpm']} wpm`)
- Average segment length: `{st['avgSegmentSec']}s`
- Dramatic / clear pauses (`>= 0.7s`): **`{st['pausesCount']}`** (longest: `{st['longestPauseSec']}s`)
"""
    if md_path.exists():
        existing = md_path.read_text(encoding="utf-8")
        if "## 5. Speech Rhythm & Silence Profile" not in existing:
            md_path.write_text(existing.rstrip() + "\n" + block, encoding="utf-8")
    else:
        md_path.write_text("# Visual & Audio Rules\n" + block, encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description="Analyze a reference video and extract Style DNA + Visual Rules")
    parser.add_argument("--input", required=True, help="Local video path or YouTube URL")
    parser.add_argument("--out-dir", required=True, help="Output analysis directory")
    parser.add_argument("--project-id", default="ref_analysis", help="Project ID for metadata")
    parser.add_argument("--threshold", type=float, default=27.0, help="PySceneDetect ContentDetector threshold")
    parser.add_argument("--transcribe", action="store_true", help="Run faster-whisper speech/timing extraction")
    parser.add_argument("--transcribe-only", action="store_true", help="Only run transcription (reuse existing visual analysis)")
    parser.add_argument("--whisper-model", default="base", help="faster-whisper model size (tiny/base/small/medium)")
    parser.add_argument("--language", default="en", help="Spoken language code (e.g. en, ar, or empty for auto)")
    parser.add_argument("--diarize", action="store_true", help="Run sherpa-onnx speaker diarization & slice non-narrator audio evidence")
    parser.add_argument("--extract-cues", action="store_true", help="Extract keyframes around deictic visual-reference phrases")
    parser.add_argument("--ocr", action="store_true", help="Run RapidOCR on shot frames to extract on-screen documents")
    args = parser.parse_args()

    out_dir = Path(args.out_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    video_path, url, title = _download_if_url(args.input, out_dir)
    info = _probe(video_path)
    duration_sec = float(info["durationSec"])

    if args.transcribe_only:
        tr = _transcribe_audio(
            video_path,
            out_dir,
            args.project_id,
            model_size=args.whisper_model,
            language=args.language or None,
            duration_sec=duration_sec,
        )
        _append_speech_rules_md(tr, out_dir / "visual-rules.md")
        print(json.dumps({"ok": True, "outDir": str(out_dir), "speechStats": tr["speechStats"]}, ensure_ascii=False, indent=2))
        return 0

    shots = _analyze_shots(video_path, duration_sec, args.threshold)
    durs = [float(s["durationSec"]) for s in shots]

    fast_pct = round(sum(1 for d in durs if d < 3.0) / len(durs) * 100.0, 1)
    med_pct = round(sum(1 for d in durs if 3.0 <= d <= 8.0) / len(durs) * 100.0, 1)
    long_pct = round(sum(1 for d in durs if d > 8.0) / len(durs) * 100.0, 1)
    avg_shot = round(statistics.mean(durs), 2)
    med_shot = round(statistics.median(durs), 2)
    cuts_per_min = round((len(shots) / max(0.01, duration_sec)) * 60.0, 2)

    tone = _sample_tone_and_palette(video_path, shots)
    sheet_path = _generate_contact_sheet(
        video_path,
        out_dir / "contact_sheets" / "reference-sheet.jpg",
        duration_sec,
    )

    now = _now_iso()
    source_json = {
        "id": f"src_{args.project_id}",
        "projectId": args.project_id,
        "type": "youtube_url" if url else "local_file",
        "url": url,
        "localPath": str(video_path),
        "title": title,
        "language": args.language or "en",
        "durationSec": duration_sec,
        "resolution": {"width": info["width"], "height": info["height"], "fps": info["fps"]},
        "metadata": {
            "codec": info["codec"],
            "pixFmt": info["pixFmt"],
            "colorTransfer": info["colorTransfer"],
            "colorPrimaries": info["colorPrimaries"],
        },
        "meta": {"schemaVersion": "1.0.0", "version": 1, "parentVersion": None, "updatedAt": now, "updatedBy": "analyze_reference.py"},
    }
    scenes_json = {
        "projectId": args.project_id,
        "detector": {"name": "PySceneDetect.ContentDetector", "threshold": args.threshold},
        "totalShots": len(shots),
        "shots": shots,
        "meta": {"schemaVersion": "1.0.0", "version": 1, "parentVersion": None, "updatedAt": now, "updatedBy": "analyze_reference.py"},
    }
    rec_min = round(max(2.5, min(6.0, med_shot * 0.7)), 1)
    rec_max = round(max(rec_min + 3.0, min(14.0, max(avg_shot * 1.4, 8.0))), 1)
    style_dna = {
        "projectId": args.project_id,
        "referenceSource": {
            "title": title,
            **({"url": url} if url else {}),
            "localPath": str(video_path),
            "durationSec": duration_sec,
            "width": info["width"],
            "height": info["height"],
            "fps": info["fps"],
        },
        "pacing": {
            "totalShots": len(shots),
            "cutsPerMinute": cuts_per_min,
            "avgShotSec": avg_shot,
            "medianShotSec": med_shot,
            "minShotSec": round(min(durs), 2),
            "maxShotSec": round(max(durs), 2),
            "fastCutSharePct": fast_pct,
            "mediumShotSharePct": med_pct,
            "longHoldSharePct": long_pct,
        },
        "visualTone": tone,
        "rules": {
            "recommendedBeatRangeSec": [rec_min, rec_max],
            "cardlessCinema": True,
            "forbidDevAndEnglishJunkLabels": True,
            "zeroMusic": True,
            "cameraSafety": {"maxZoom": 1.1, "maxPanX": 36, "maxPanY": 20, "minSafePaddingPx": 56},
            "typographyNotes": [],
            "transitionNotes": [],
            "compositionNotes": [],
        },
        "artifacts": {
            **({"contactSheetPath": sheet_path} if sheet_path else {}),
            "scenesJsonPath": str(out_dir / "scenes.json"),
            "sourceJsonPath": str(out_dir / "source.json"),
        },
        "meta": {"schemaVersion": "1.0.0", "version": 1, "parentVersion": None, "updatedAt": now, "updatedBy": "analyze_reference.py"},
    }

    (out_dir / "source.json").write_text(json.dumps(source_json, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (out_dir / "scenes.json").write_text(json.dumps(scenes_json, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (out_dir / "style-dna.json").write_text(json.dumps(style_dna, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    _write_visual_rules_md(style_dna, out_dir / "visual-rules.md")

    speech_stats = None
    if args.transcribe:
        tr = _transcribe_audio(
            video_path,
            out_dir,
            args.project_id,
            model_size=args.whisper_model,
            language=args.language or None,
            duration_sec=duration_sec,
        )
        _append_speech_rules_md(tr, out_dir / "visual-rules.md")
        speech_stats = tr["speechStats"]

    evidence_stats = None
    if args.diarize or args.extract_cues or args.ocr:
        from extract_evidence import run_evidence_extraction

        catalog = run_evidence_extraction(
            video_path=video_path,
            analysis_dir=out_dir,
            project_id=args.project_id,
            do_diarize=args.diarize,
            do_cues=args.extract_cues,
            do_ocr=args.ocr,
        )
        evidence_stats = catalog["summaryStats"]

    print(
        json.dumps(
            {
                "ok": True,
                "outDir": str(out_dir),
                "shots": len(shots),
                "theme": tone["theme"],
                "contactSheet": sheet_path,
                **({"speechStats": speech_stats} if speech_stats else {}),
                **({"evidenceStats": evidence_stats} if evidence_stats else {}),
            },
            ensure_ascii=False,
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
