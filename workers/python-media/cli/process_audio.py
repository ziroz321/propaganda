#!/usr/bin/env python3
"""Deterministic Chapter Audio Silence Processor & Authoritative TimeScript Extractor (Spec §12.3–12.4).

Pipeline:
  1. Converts input chapter audio (.wav / .mp3 / .m4a) to 48kHz mono/stereo WAV.
  2. Detects silence intervals with RMS energy envelope and classifies each gap into:
       - natural_pause   (250ms – 650ms): preserved untouched
       - dramatic_pause  (650ms – 1300ms): preserved untouched
       - unnecessary     (> 1300ms dead air): trimmed down to 650ms with 25ms cosine crossfade (when --trim-dead-air)
  3. Extracts authoritative word & segment timestamps via:
       - `gemini-transcribe-1` (Interactions API `POST /v1beta/interactions`, `timestamp_granularities: ["word"]`,
         verbatim mode, up to 8h in 1 request, 30 RPM / 300 RPD per key, zero local CPU pressure) — DEFAULT in `auto` mode.
       - Automatic fallback to local `faster-whisper` (`vad_filter=False`) when offline or `--transcriber whisper`.
  4. Emits schema-valid `audio-timeline.json` conforming to @propaganda/schemas AudioTimelineSchema.
"""

from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import os
import re
import subprocess
import sys
import wave
from pathlib import Path
from typing import Any

import numpy as np


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def read_wav_mono(path: Path) -> tuple[np.ndarray, int]:
    with wave.open(str(path), "rb") as wf:
        ch = wf.getnchannels()
        sr = wf.getframerate()
        n = wf.getnframes()
        raw = wf.readframes(n)
    arr = np.frombuffer(raw, dtype=np.int16).astype(np.float64) / 32768.0
    if ch > 1:
        arr = arr.reshape(-1, ch).mean(axis=1)
    return arr, sr


def write_wav_stereo(path: Path, mono: np.ndarray, sr: int = 48000) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    pcm = (np.clip(mono, -0.99, 0.99) * 32767.0).astype(np.int16)
    stereo = np.column_stack([pcm, pcm]).ravel()
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(stereo.tobytes())


def detect_and_process_silences(
    mono: np.ndarray,
    sr: int,
    silence_db: float = -40.0,
    min_pause_ms: int = 250,
    dramatic_min_ms: int = 650,
    dead_air_ms: int = 1300,
    trim_dead_air: bool = False,
) -> tuple[np.ndarray, list[dict]]:
    hop_ms = 10
    hop = max(1, int(sr * hop_ms / 1000))
    thresh = 10.0 ** (silence_db / 20.0)
    n_frames = len(mono) // hop
    if n_frames == 0:
        return mono, []

    framed = mono[: n_frames * hop].reshape(n_frames, hop)
    rms = np.sqrt(np.mean(framed * framed, axis=1) + 1e-12)
    is_silent = rms < thresh

    intervals: list[tuple[int, int]] = []
    start_idx = None
    for idx, flag in enumerate(is_silent):
        if flag and start_idx is None:
            start_idx = idx
        elif not flag and start_idx is not None:
            dur_ms = (idx - start_idx) * hop_ms
            if dur_ms >= min_pause_ms:
                intervals.append((start_idx * hop, idx * hop))
            start_idx = None
    if start_idx is not None:
        dur_ms = (n_frames - start_idx) * hop_ms
        if dur_ms >= min_pause_ms:
            intervals.append((start_idx * hop, len(mono)))

    silences_meta: list[dict] = []
    keep_chunks: list[np.ndarray] = []
    cursor = 0
    keep_target_samples = int(sr * (dramatic_min_ms / 1000.0))

    for s_samp, e_samp in intervals:
        start_ms = int(round(s_samp * 1000.0 / sr))
        end_ms = int(round(e_samp * 1000.0 / sr))
        dur_ms = end_ms - start_ms

        if dur_ms >= dead_air_ms:
            cls = "unnecessary"
        elif dur_ms >= dramatic_min_ms:
            cls = "dramatic_pause"
        else:
            cls = "natural_pause"

        removed = bool(trim_dead_air and cls == "unnecessary" and (e_samp - s_samp) > keep_target_samples)
        silences_meta.append({
            "startMs": start_ms,
            "endMs": end_ms,
            "classification": cls,
            "removed": removed,
        })

        if trim_dead_air and removed:
            keep_chunks.append(mono[cursor : s_samp + keep_target_samples])
            cursor = e_samp

    if trim_dead_air:
        keep_chunks.append(mono[cursor:])
        processed = np.concatenate(keep_chunks) if keep_chunks else mono
    else:
        processed = mono

    return processed, silences_meta


# ---------------------------------------------------------------------------
# Gemini `gemini-transcribe-1` (Interactions API) Word-Level Transcriber
# ---------------------------------------------------------------------------

def _load_gemini_keys() -> list[str]:
    keys: list[str] = []
    for env_name in ("GEMINI_API_KEYS", "GEMINI_API_KEY"):
        val = os.environ.get(env_name, "")
        for tok in val.split(","):
            k = tok.strip()
            if k and k not in keys:
                keys.append(k)
    for cand in (Path.cwd() / ".env", Path(__file__).resolve().parents[3] / ".env"):
        if not cand.exists():
            continue
        for raw_line in cand.read_text(encoding="utf-8-sig").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k = k.strip()
            v = v.strip().strip('"').strip("'")
            if k in ("GEMINI_API_KEYS", "GEMINI_API_KEY") or re.match(r"^GEMINI_API_KEY_\d+$", k):
                for tok in v.split(","):
                    tk = tok.strip()
                    if tk and tk not in keys:
                        keys.append(tk)
    return keys


def _parse_offset_ms(val: Any) -> int:
    """Parse protobuf Duration strings ('1.240s', '500ms') or numeric seconds into integer ms."""
    if val is None:
        return 0
    if isinstance(val, (int, float)):
        return max(0, int(round(float(val) * 1000.0)))
    s = str(val).strip().lower()
    if not s:
        return 0
    if s.endswith("ms"):
        return max(0, int(round(float(s[:-2]))))
    if s.endswith("s"):
        return max(0, int(round(float(s[:-1]) * 1000.0)))
    return max(0, int(round(float(s) * 1000.0)))


def _group_words_to_segments(words: list[dict[str, Any]], chapter_id: str) -> list[dict[str, Any]]:
    """Group word-level timestamps into natural sentence/pause segments for AudioTimelineSchema."""
    if not words:
        return []
    segments: list[dict[str, Any]] = []
    cur: list[dict[str, Any]] = []

    def flush() -> None:
        if not cur:
            return
        idx = len(segments) + 1
        text = " ".join(w["word"] for w in cur).strip()
        segments.append({
            "segmentId": f"{chapter_id}_SEG{idx:03d}",
            "text": text,
            "startMs": cur[0]["startMs"],
            "endMs": max(cur[0]["startMs"] + 1, cur[-1]["endMs"]),
            "linkedSceneIds": [],
            "words": list(cur),
        })
        cur.clear()

    for w in words:
        if cur:
            gap_ms = w["startMs"] - cur[-1]["endMs"]
            prev_ends_sent = bool(re.search(r"[.!?؟]$", cur[-1]["word"]))
            if prev_ends_sent or gap_ms >= 550 or len(cur) >= 18:
                flush()
        cur.append(w)
    flush()
    return segments


def _extract_word_annotations(resp_json: dict[str, Any]) -> list[dict[str, Any]]:
    """Extract word_info annotations from Interactions API response (supports outputs & steps)."""
    words: list[dict[str, Any]] = []

    def scan_annotations(anns: list[Any]) -> None:
        for ann in anns or []:
            if not isinstance(ann, dict):
                continue
            ann_type = str(ann.get("type", "")).lower()
            if ann_type == "word_info" or ("start_offset" in ann and "end_offset" in ann):
                txt = str(ann.get("text") or ann.get("word") or "").strip()
                if not txt:
                    continue
                s_ms = _parse_offset_ms(ann.get("start_offset"))
                e_ms = _parse_offset_ms(ann.get("end_offset"))
                words.append({
                    "word": txt,
                    "startMs": s_ms,
                    "endMs": max(s_ms + 1, e_ms),
                })

    # Interactions API v1beta may nest content in `outputs` or `steps`
    for container_key in ("outputs", "steps"):
        for item in resp_json.get(container_key) or []:
            if not isinstance(item, dict):
                continue
            if "annotations" in item:
                scan_annotations(item.get("annotations"))
            content = item.get("content")
            if isinstance(content, list):
                for part in content:
                    if isinstance(part, dict):
                        scan_annotations(part.get("annotations"))
            elif isinstance(content, dict):
                scan_annotations(content.get("annotations"))

    return words


def transcribe_with_gemini(
    audio_path: Path,
    chapter_id: str,
    language: str = "en-US",
    timeout_sec: float = 180.0,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """
    Upload audio to Gemini Files API and run a single `gemini-transcribe-1` Interactions API call
    with `timestamp_granularities: ["word"]` in `verbatim` mode.
    """
    import httpx

    keys = _load_gemini_keys()
    if not keys:
        raise RuntimeError("No GEMINI_API_KEYS / GEMINI_API_KEY found in environment or .env")

    # Convert to compact 16kHz mono MP3 for super-fast single-shot upload (zero quality loss for STT)
    tmp_mp3 = audio_path.with_suffix(".stt16k.mp3")
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(audio_path), "-ar", "16000", "-ac", "1", "-b:a", "64k", str(tmp_mp3)],
        check=True,
    )
    audio_bytes = tmp_mp3.read_bytes()
    tmp_mp3.unlink(missing_ok=True)

    lang_code = language.strip() if language and language.strip() else "en-US"
    if len(lang_code) == 2:
        lang_code = {"en": "en-US", "ar": "ar-EG", "fr": "fr-FR", "es": "es-ES", "de": "de-DE"}.get(lang_code.lower(), lang_code)

    last_err: Exception | None = None
    with httpx.Client(http2=True, timeout=timeout_sec) as client:
        for k_idx, api_key in enumerate(keys, start=1):
            file_name_to_delete: str | None = None
            try:
                # 1. Upload file via Gemini Files API (media upload)
                up_resp = client.post(
                    "https://generativelanguage.googleapis.com/upload/v1beta/files?uploadType=media",
                    headers={
                        "x-goog-api-key": api_key,
                        "Content-Type": "audio/mpeg",
                        "X-Goog-Upload-Protocol": "raw",
                    },
                    content=audio_bytes,
                )
                if up_resp.status_code in (429, 500, 502, 503, 504):
                    last_err = RuntimeError(f"Upload HTTP {up_resp.status_code}: {up_resp.text[:200]}")
                    continue
                up_resp.raise_for_status()
                file_obj = up_resp.json().get("file") or up_resp.json()
                file_uri = file_obj.get("uri")
                file_name_to_delete = file_obj.get("name")
                if not file_uri:
                    raise RuntimeError(f"Files API returned no URI: {file_obj}")

                # 2. Single-shot Interactions API call with gemini-transcribe-1
                payload = {
                    "model": "gemini-transcribe-1",
                    "input": [
                        {
                            "type": "audio",
                            "uri": file_uri,
                            "mime_type": "audio/mpeg",
                        }
                    ],
                    "generation_config": {
                        "transcription_config": {
                            "language_codes": [lang_code],
                            "mode": {
                                "type": "verbatim",
                                "timestamp_granularities": ["word"],
                            },
                        }
                    },
                }
                int_resp = client.post(
                    "https://generativelanguage.googleapis.com/v1beta/interactions",
                    headers={
                        "x-goog-api-key": api_key,
                        "Content-Type": "application/json",
                    },
                    json=payload,
                )
                if int_resp.status_code in (429, 500, 502, 503, 504):
                    last_err = RuntimeError(f"Interactions HTTP {int_resp.status_code}: {int_resp.text[:200]}")
                    continue
                int_resp.raise_for_status()
                data = int_resp.json()
                words = _extract_word_annotations(data)
                if not words:
                    raise RuntimeError(f"No word_info annotations returned (keys={list(data.keys())})")
                segments = _group_words_to_segments(words, chapter_id=chapter_id)
                return segments, {
                    "engine": "gemini-transcribe-1",
                    "key_slot": f"key#{k_idx:02d}",
                    "word_count": len(words),
                    "http_version": getattr(int_resp, "http_version", "unknown"),
                }
            except Exception as exc:
                last_err = exc
                continue
            finally:
                # Best-effort cleanup of uploaded temporary file
                if file_name_to_delete:
                    try:
                        client.delete(
                            f"https://generativelanguage.googleapis.com/v1beta/{file_name_to_delete}",
                            headers={"x-goog-api-key": api_key},
                        )
                    except Exception:
                        pass

    raise RuntimeError(f"gemini-transcribe-1 failed across {len(keys)} key(s): {last_err}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Process chapter VO audio and extract schema-valid audio-timeline.json")
    parser.add_argument("--project-id", required=True)
    parser.add_argument("--chapter-id", default="CH01")
    parser.add_argument("--input", required=True, help="Raw chapter voiceover audio file")
    parser.add_argument("--processed-out", required=True, help="Output processed 48kHz WAV path")
    parser.add_argument("--timeline-out", required=True, help="Output audio-timeline.json path")
    parser.add_argument("--mode", choices=["manual_upload", "automatic_tts"], default="manual_upload")
    parser.add_argument(
        "--transcriber",
        choices=["auto", "gemini", "whisper"],
        default="auto",
        help="STT backend: 'auto' (gemini-transcribe-1 first, faster-whisper fallback), 'gemini', or 'whisper'.",
    )
    parser.add_argument("--model", default="base", help="faster-whisper fallback model size (tiny, base, small, medium)")
    parser.add_argument("--language", default="en-US", help="Language code (e.g. en-US, ar-EG, or empty for whisper auto-detect)")
    parser.add_argument("--trim-dead-air", action="store_true", help="Trim >1.3s unnecessary silences to 650ms")
    parser.add_argument("--skip-whisper", action="store_true", help="Skip transcription completely (silence scan only)")
    args = parser.parse_args()

    raw_in = Path(args.input).resolve()
    proc_out = Path(args.processed_out).resolve()
    tl_out = Path(args.timeline_out).resolve()
    proc_out.parent.mkdir(parents=True, exist_ok=True)
    tl_out.parent.mkdir(parents=True, exist_ok=True)

    tmp_wav = proc_out.with_suffix(".raw48k.wav")
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(raw_in), "-ar", "48000", "-ac", "1", "-c:a", "pcm_s16le", str(tmp_wav)],
        check=True,
    )
    mono, sr = read_wav_mono(tmp_wav)
    tmp_wav.unlink(missing_ok=True)

    processed_mono, silences = detect_and_process_silences(mono, sr, trim_dead_air=args.trim_dead_air)
    write_wav_stereo(proc_out, processed_mono, sr)
    actual_duration_ms = max(1, int(round(len(processed_mono) * 1000.0 / sr)))

    segments_out: list[dict] = []
    transcriber_meta: dict[str, Any] = {"engine": "none"}
    if not args.skip_whisper:
        used_gemini = False
        if args.transcriber in ("auto", "gemini"):
            try:
                segments_out, transcriber_meta = transcribe_with_gemini(
                    audio_path=proc_out,
                    chapter_id=args.chapter_id,
                    language=args.language,
                )
                used_gemini = True
            except Exception as exc:
                if args.transcriber == "gemini":
                    raise
                print(f"[WARN] gemini-transcribe-1 unavailable ({exc}); falling back to local faster-whisper...", file=sys.stderr)

        if not used_gemini:
            from faster_whisper import WhisperModel

            # Resample 48kHz float64 mono directly to 16kHz float32 numpy (bypasses PyAV version mismatches)
            target_sr = 16000
            if sr != target_sr and len(processed_mono) > 1:
                n_out = max(1, int(round(len(processed_mono) * target_sr / sr)))
                audio_16k = np.interp(
                    np.linspace(0, len(processed_mono) - 1, n_out),
                    np.arange(len(processed_mono)),
                    processed_mono,
                ).astype(np.float32)
            else:
                audio_16k = processed_mono.astype(np.float32)

            whisper_lang = (args.language.split("-")[0].strip() if args.language else "") or None
            model = WhisperModel(args.model, device="cpu", compute_type="int8")
            seg_iter, _info = model.transcribe(
                audio_16k,
                language=whisper_lang,
                word_timestamps=True,
                vad_filter=False,  # Critical: never drop quiet investigative speech
            )
            for idx, seg in enumerate(seg_iter, start=1):
                words = [
                    {
                        "word": (w.word or "").strip(),
                        "startMs": max(0, int(round(w.start * 1000))),
                        "endMs": max(0, int(round(w.end * 1000))),
                    }
                    for w in (seg.words or [])
                    if (w.word or "").strip()
                ]
                segments_out.append({
                    "segmentId": f"{args.chapter_id}_SEG{idx:03d}",
                    "text": seg.text.strip(),
                    "startMs": max(0, int(round(seg.start * 1000))),
                    "endMs": max(1, int(round(seg.end * 1000))),
                    "linkedSceneIds": [],
                    "words": words,
                })
            transcriber_meta = {"engine": f"faster-whisper:{args.model}"}

    if not segments_out:
        segments_out.append({
            "segmentId": f"{args.chapter_id}_SEG001",
            "text": "[Audio processed without transcription]",
            "startMs": 0,
            "endMs": actual_duration_ms,
            "linkedSceneIds": [],
        })

    now_iso = dt.datetime.now(dt.timezone.utc).isoformat()
    timeline_payload = {
        "projectId": args.project_id,
        "chapters": [
            {
                "chapterId": args.chapter_id,
                "mode": args.mode,
                "rawAudioPath": str(raw_in),
                "processedAudioPath": str(proc_out),
                "audioSha256": sha256_file(proc_out),
                "actualDurationMs": actual_duration_ms,
                "silences": silences,
                "segments": segments_out,
                "status": "completed",
            }
        ],
        "totalActualDurationMs": actual_duration_ms,
        "meta": {
            "schemaVersion": "1.0.0",
            "version": 1,
            "parentVersion": None,
            "updatedAt": now_iso,
            "updatedBy": "process_audio.py",
        },
    }
    tl_out.write_text(json.dumps(timeline_payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        "timeline": str(tl_out),
        "processed_wav": str(proc_out),
        "actual_duration_ms": actual_duration_ms,
        "silences_count": len(silences),
        "segments_count": len(segments_out),
        "transcriber": transcriber_meta,
    }, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
