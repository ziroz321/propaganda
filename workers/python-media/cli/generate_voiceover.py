#!/usr/bin/env python3
"""
PROPAGANDA Documentary Pipeline — Gemini TTS Voiceover Generator
================================================================
Production-ready CLI script for generating long-form Arabic documentary voiceovers
using Google AI Studio / Gemini TTS free-tier API keys.

Features:
- Multi-key + multi-model pool rotation (respects 3 RPM / 10 RPD per key per model).
- Priority fallback chain:
    gemini-3.8-flash-tts -> gemini-3.8-flash-lite-tts ->
    gemini-3.1-flash-tts-preview -> gemini-2.5-flash-preview-tts
- Automatic audio format normalization:
    * `audio/wav` (complete RIFF WAV from 3.8 models) -> saved directly without double headers.
    * `audio/l16; rate=24000; channels=1` (raw PCM from 3.1/2.5 models) -> wrapped cleanly in WAV.
- Reliable HTTP/2 transport via `httpx[http2]` (avoids urllib IncompleteRead on large base64 audio).
- Smart Arabic/punctuation-aware script chunking + resumable checkpoints.
- Generates a stitched master `.wav` + `manifest.json` with exact timestamps for HyperFrames/Remotion.

Install requirements:
    pip install "httpx[http2]"

Usage:
    export GEMINI_API_KEYS="key1,key2,key3"
    python3 generate_voiceover.py -i script.txt -o output/ep01_vo.wav --voice Charon
"""

from __future__ import annotations

import argparse
import base64
import io
import json
import os
import re
import sys
import time
import wave
from collections import deque
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

try:
    import httpx
except ImportError:
    httpx = None  # type: ignore[assignment]


API_BASE = "https://generativelanguage.googleapis.com/v1beta/models"

DEFAULT_MODELS = [
    "gemini-3.8-flash-tts",
    "gemini-3.8-flash-lite-tts",
    "gemini-3.1-flash-tts-preview",
    "gemini-2.5-flash-preview-tts",
]

DEFAULT_VOICE = "Charon"
DEFAULT_RPM_LIMIT = 3
DEFAULT_RPD_LIMIT = 10
DEFAULT_MAX_CHARS = 900
DEFAULT_PAUSE_MS = 350


# ---------------------------------------------------------------------------
# Audio Format Handling (RIFF WAV vs Raw L16 PCM)
# ---------------------------------------------------------------------------

def parse_pcm_mime_params(mime_type: str) -> tuple[int, int, int]:
    """Extract (sample_rate, channels, sampwidth_bytes) from an audio/l16 MIME string."""
    rate = 24000
    channels = 1
    sampwidth = 2  # 16-bit signed little-endian PCM (L16)

    if mime_type:
        m_rate = re.search(r"rate\s*=\s*(\d+)", mime_type, flags=re.IGNORECASE)
        if m_rate:
            rate = int(m_rate.group(1))
        m_ch = re.search(r"channels\s*=\s*(\d+)", mime_type, flags=re.IGNORECASE)
        if m_ch:
            channels = int(m_ch.group(1))
    return rate, channels, sampwidth


def is_riff_wav(raw_bytes: bytes) -> bool:
    """Return True if raw_bytes already starts with a valid RIFF/WAVE header."""
    return len(raw_bytes) >= 12 and raw_bytes[:4] == b"RIFF" and raw_bytes[8:12] == b"WAVE"


def normalize_audio_to_wav(raw_bytes: bytes, mime_type: str) -> tuple[bytes, dict[str, Any]]:
    """
    Convert Gemini TTS inlineData bytes into a clean, single-header WAV file.

    - If `raw_bytes` is already a RIFF WAV (e.g. `gemini-3.8-flash-tts` returning `audio/wav`),
      validate and return it directly without adding a second header.
    - Otherwise treat it as raw L16 PCM (e.g. `gemini-3.1-flash-tts-preview` returning
      `audio/l16; rate=24000; channels=1`) and wrap it in a standard WAV container.
    """
    if is_riff_wav(raw_bytes):
        with wave.open(io.BytesIO(raw_bytes), "rb") as wf:
            nchannels = wf.getnchannels()
            sampwidth = wf.getsampwidth()
            framerate = wf.getframerate()
            nframes = wf.getnframes()
        duration = nframes / float(framerate) if framerate else 0.0
        meta = {
            "source_format": "wav",
            "channels": nchannels,
            "sampwidth": sampwidth,
            "sample_rate": framerate,
            "duration_sec": round(duration, 4),
        }
        return raw_bytes, meta

    rate, channels, sampwidth = parse_pcm_mime_params(mime_type)
    frame_size = channels * sampwidth
    # Trim any stray trailing byte to stay frame-aligned
    if len(raw_bytes) % frame_size != 0:
        raw_bytes = raw_bytes[: len(raw_bytes) - (len(raw_bytes) % frame_size)]

    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(channels)
        wf.setsampwidth(sampwidth)
        wf.setframerate(rate)
        wf.writeframes(raw_bytes)

    wav_bytes = buf.getvalue()
    nframes = len(raw_bytes) // frame_size
    duration = nframes / float(rate) if rate else 0.0
    meta = {
        "source_format": "l16_pcm_wrapped",
        "channels": channels,
        "sampwidth": sampwidth,
        "sample_rate": rate,
        "duration_sec": round(duration, 4),
    }
    return wav_bytes, meta


def read_wav_info(wav_path: Path) -> dict[str, Any]:
    """Inspect an existing WAV file on disk (used for resumable runs)."""
    with wave.open(str(wav_path), "rb") as wf:
        nchannels = wf.getnchannels()
        sampwidth = wf.getsampwidth()
        framerate = wf.getframerate()
        nframes = wf.getnframes()
    return {
        "channels": nchannels,
        "sampwidth": sampwidth,
        "sample_rate": framerate,
        "duration_sec": round(nframes / float(framerate), 4) if framerate else 0.0,
    }


def stitch_wav_files(
    chunk_entries: list[dict[str, Any]],
    chunks_dir: Path,
    output_wav: Path,
) -> dict[str, Any]:
    """Concatenate chunk WAV files into a single master WAV with per-chunk silence padding."""
    if not chunk_entries:
        raise ValueError("No audio chunks to stitch.")

    first_path = chunks_dir / chunk_entries[0]["file"]
    with wave.open(str(first_path), "rb") as first_wf:
        target_ch = first_wf.getnchannels()
        target_sw = first_wf.getsampwidth()
        target_sr = first_wf.getframerate()

    output_wav.parent.mkdir(parents=True, exist_ok=True)
    tmp_out = output_wav.with_suffix(".wav.tmp")

    total_frames = 0
    cursor_sec = 0.0

    with wave.open(str(tmp_out), "wb") as out_wf:
        out_wf.setnchannels(target_ch)
        out_wf.setsampwidth(target_sw)
        out_wf.setframerate(target_sr)

        for idx, entry in enumerate(chunk_entries):
            chunk_path = chunks_dir / entry["file"]
            with wave.open(str(chunk_path), "rb") as wf:
                if (
                    wf.getnchannels() != target_ch
                    or wf.getsampwidth() != target_sw
                    or wf.getframerate() != target_sr
                ):
                    raise ValueError(
                        f"WAV format mismatch in {chunk_path.name}: "
                        f"expected {target_ch}ch/{target_sr}Hz/{target_sw*8}bit, "
                        f"got {wf.getnchannels()}ch/{wf.getframerate()}Hz/{wf.getsampwidth()*8}bit."
                    )
                frames = wf.readframes(wf.getnframes())
                nframes = wf.getnframes()

            dur = nframes / float(target_sr)
            entry["start_sec"] = round(cursor_sec, 4)
            entry["end_sec"] = round(cursor_sec + dur, 4)
            entry["duration_sec"] = round(dur, 4)

            out_wf.writeframes(frames)
            total_frames += nframes
            cursor_sec += dur

            pause_ms = int(entry.get("pause_after_ms", 0))
            if idx < len(chunk_entries) - 1 and pause_ms > 0:
                silence_frames = int(target_sr * (pause_ms / 1000.0))
                out_wf.writeframes(b"\x00" * (silence_frames * target_ch * target_sw))
                total_frames += silence_frames
                cursor_sec += silence_frames / float(target_sr)

    os.replace(tmp_out, output_wav)
    return {
        "sample_rate": target_sr,
        "channels": target_ch,
        "sampwidth": target_sw,
        "total_duration_sec": round(total_frames / float(target_sr), 4),
    }


# ---------------------------------------------------------------------------
# Arabic-Aware Script Chunking
# ---------------------------------------------------------------------------

SENTENCE_SPLIT_RE = re.compile(r"(?<=[\.\!\?؟\n])\s+|(?<=؛)\s+")


def split_text_into_chunks(text: str, max_chars: int = DEFAULT_MAX_CHARS) -> list[str]:
    """
    Split a long Arabic/bilingual documentary script into natural spoken chunks
    that respect paragraph and sentence boundaries while staying under `max_chars`.
    """
    paragraphs = [p.strip() for p in re.split(r"\n\s*\n+", text.strip()) if p.strip()]
    chunks: list[str] = []

    for para in paragraphs:
        if len(para) <= max_chars:
            chunks.append(para)
            continue

        sentences = [s.strip() for s in SENTENCE_SPLIT_RE.split(para) if s.strip()]
        buf = ""
        for sent in sentences:
            if len(sent) > max_chars:
                # Flush buffer first
                if buf:
                    chunks.append(buf)
                    buf = ""
                # Split oversized sentence on Arabic/Latin commas or spaces
                sub_parts = re.split(r"(?<=[،,])\s+", sent)
                sub_buf = ""
                for part in sub_parts:
                    if len(part) > max_chars:
                        words = part.split()
                        for w in words:
                            candidate = f"{sub_buf} {w}".strip()
                            if len(candidate) > max_chars and sub_buf:
                                chunks.append(sub_buf)
                                sub_buf = w
                            else:
                                sub_buf = candidate
                    else:
                        candidate = f"{sub_buf} {part}".strip()
                        if len(candidate) > max_chars and sub_buf:
                            chunks.append(sub_buf)
                            sub_buf = part
                        else:
                            sub_buf = candidate
                if sub_buf:
                    chunks.append(sub_buf)
                continue

            candidate = f"{buf} {sent}".strip()
            if len(candidate) > max_chars and buf:
                chunks.append(buf)
                buf = sent
            else:
                buf = candidate

        if buf:
            chunks.append(buf)

    return chunks


SILENCE_TAG_RE = re.compile(r"\[SILENCE\s+([\d.]+)\s*s\]", flags=re.IGNORECASE)


def _extract_silence_segments(raw_text: str, default_voice: str, default_pause_ms: int, max_chars: int) -> list[dict[str, Any]]:
    """Support inline `[SILENCE 1.4s]` tags so TTS never speaks them and master WAV gets exact dramatic silence."""
    parts = SILENCE_TAG_RE.split(raw_text.strip())
    # parts alternates: [text0, dur0_str, text1, dur1_str, ...]
    segments: list[dict[str, Any]] = []
    idx = 1
    for i in range(0, len(parts), 2):
        block = parts[i].strip()
        extra_silence_ms = int(round(float(parts[i + 1]) * 1000)) if (i + 1) < len(parts) else 0
        if not block:
            if segments and extra_silence_ms > 0:
                segments[-1]["pause_after_ms"] = max(segments[-1]["pause_after_ms"], extra_silence_ms)
                segments[-1]["dramatic_silence_after"] = True
            continue
        sub_chunks = split_text_into_chunks(block, max_chars=max_chars)
        for ci, chunk_text in enumerate(sub_chunks):
            is_last = (ci == len(sub_chunks) - 1)
            pause_ms = extra_silence_ms if (is_last and extra_silence_ms > 0) else default_pause_ms
            segments.append({
                "index": idx,
                "id": f"chunk_{idx:04d}",
                "text": chunk_text,
                "voice": default_voice,
                "pause_after_ms": pause_ms,
                "dramatic_silence_after": bool(is_last and extra_silence_ms > 0),
            })
            idx += 1
    return segments


def load_segments(
    input_path: Path,
    default_voice: str,
    default_pause_ms: int,
    max_chars: int,
    chapter_filter: str | None = None,
) -> list[dict[str, Any]]:
    """
    Load either:
    - A plain `.txt` script (auto-chunked with `split_text_into_chunks`, supports `[SILENCE 1.4s]` tags).
    - A `.json` list of segments: [{"id": "seg_001", "text": "...", "voice": "Charon", "pause_ms": 400}]
    - A PROPAGANDA `script/script.json` object containing `scenes: [{sceneId, chapterId, voiceoverText, ...}]`
      (optionally filtered by `--chapter CH01`).
    """
    raw = input_path.read_text(encoding="utf-8-sig")
    segments: list[dict[str, Any]] = []

    if input_path.suffix.lower() == ".json":
        data = json.loads(raw)
        if isinstance(data, dict) and isinstance(data.get("scenes"), list):
            items_source = []
            for sc in data["scenes"]:
                if chapter_filter and str(sc.get("chapterId", "")).upper() != chapter_filter.upper():
                    continue
                vo_text = str(sc.get("voiceoverText") or sc.get("text") or "").strip()
                if not vo_text:
                    continue
                items_source.append({
                    "id": sc.get("sceneId") or sc.get("id"),
                    "text": vo_text,
                    "voice": sc.get("voice") or default_voice,
                    "pause_ms": sc.get("pause_ms", default_pause_ms),
                })
            data = items_source
        if not isinstance(data, list):
            raise ValueError("JSON input must be a list of segment objects or a PROPAGANDA script.json with `scenes`.")
        idx = 1
        for item in data:
            text = SILENCE_TAG_RE.sub("", str(item.get("text", ""))).strip()
            if not text:
                continue
            voice = str(item.get("voice") or default_voice)
            pause_ms = int(item.get("pause_ms", default_pause_ms))
            base_id = str(item.get("id") or f"seg_{idx:04d}")
            sub_chunks = split_text_into_chunks(text, max_chars=max_chars)
            for sub_i, sub_text in enumerate(sub_chunks, start=1):
                seg_id = base_id if len(sub_chunks) == 1 else f"{base_id}_{sub_i:02d}"
                segments.append(
                    {
                        "index": idx,
                        "id": seg_id,
                        "text": sub_text,
                        "voice": voice,
                        "pause_after_ms": pause_ms if sub_i == len(sub_chunks) else min(pause_ms, 200),
                    }
                )
                idx += 1
    else:
        segments = _extract_silence_segments(raw, default_voice, default_pause_ms, max_chars)

    return segments


# ---------------------------------------------------------------------------
# Key & Model Rotation Pool (RPM + RPD + Cooldown Aware)
# ---------------------------------------------------------------------------

@dataclass
class SlotState:
    key_index: int
    api_key: str
    model_id: str
    model_priority: int
    rpd_used: int = 0
    cooldown_until: float = 0.0
    exhausted: bool = False
    recent_calls: deque[float] = field(default_factory=deque)

    @property
    def label(self) -> str:
        return f"key#{self.key_index + 1:02d}/{self.model_id}"


class KeyModelPool:
    """
    Rotates across (API key x TTS model) slots.

    Strategy:
    - Always prefers higher-priority models (e.g., gemini-3.8-flash-tts first),
      rotating evenly across all API keys on that model before falling back to
      the next model in the chain.
    - Enforces per-(key, model) RPM and RPD limits automatically.
    - Applies cooldowns on HTTP 429 / 5xx and marks slots exhausted on daily quota depletion.
    """

    def __init__(
        self,
        api_keys: list[str],
        models: list[str],
        rpm_limit: int = DEFAULT_RPM_LIMIT,
        rpd_limit: int = DEFAULT_RPD_LIMIT,
    ) -> None:
        if not api_keys:
            raise ValueError("No API keys provided. Set GEMINI_API_KEYS or pass --keys-file.")
        if not models:
            raise ValueError("At least one TTS model must be specified.")

        self.rpm_limit = rpm_limit
        self.rpd_limit = rpd_limit
        self.models = models
        self._rr_cursor: dict[str, int] = {m: 0 for m in models}
        self.slots: list[SlotState] = []

        for m_prio, model_id in enumerate(models):
            for k_idx, key in enumerate(api_keys):
                self.slots.append(
                    SlotState(
                        key_index=k_idx,
                        api_key=key,
                        model_id=model_id,
                        model_priority=m_prio,
                    )
                )

    def _prune_window(self, slot: SlotState, now: float) -> None:
        while slot.recent_calls and (now - slot.recent_calls[0]) >= 60.5:
            slot.recent_calls.popleft()

    def _slot_wait_seconds(self, slot: SlotState, now: float) -> float | None:
        """Return 0.0 if ready now, >0.0 if waiting on RPM/cooldown, or None if exhausted."""
        if slot.exhausted or slot.rpd_used >= self.rpd_limit:
            return None
        self._prune_window(slot, now)
        wait_cd = max(0.0, slot.cooldown_until - now)
        wait_rpm = 0.0
        if len(slot.recent_calls) >= self.rpm_limit:
            wait_rpm = max(0.0, 60.5 - (now - slot.recent_calls[0]))
        return max(wait_cd, wait_rpm)

    def acquire(self) -> tuple[SlotState, float]:
        """
        Select the best available slot.
        Returns `(slot, wait_seconds)` where `wait_seconds` is 0.0 if immediately ready.
        Raises `RuntimeError` if every (key, model) slot is exhausted for the day.
        """
        now = time.monotonic()

        # Pass 1: try to find an immediately ready slot in model priority order (round-robin keys)
        for model_id in self.models:
            model_slots = [s for s in self.slots if s.model_id == model_id]
            start = self._rr_cursor[model_id] % len(model_slots)
            ordered = model_slots[start:] + model_slots[:start]
            for s in ordered:
                w = self._slot_wait_seconds(s, now)
                if w is not None and w <= 0.0:
                    self._rr_cursor[model_id] = (s.key_index + 1) % len(model_slots)
                    return s, 0.0

        # Pass 2: no slot is immediately ready; pick the non-exhausted slot with the shortest wait
        best_slot: SlotState | None = None
        best_wait: float | None = None
        for s in self.slots:
            w = self._slot_wait_seconds(s, now)
            if w is None:
                continue
            if best_wait is None or w < best_wait or (
                w == best_wait and s.model_priority < best_slot.model_priority  # type: ignore[union-attr]
            ):
                best_slot = s
                best_wait = w

        if best_slot is None or best_wait is None:
            raise RuntimeError(
                "All (key, model) slots have exhausted their daily RPD quota. "
                "Add more keys or resume after quota reset."
            )
        return best_slot, best_wait

    def record_success(self, slot: SlotState) -> None:
        now = time.monotonic()
        slot.recent_calls.append(now)
        slot.rpd_used += 1

    def record_rate_limit(self, slot: SlotState, retry_after: float | None = None, daily: bool = False) -> None:
        now = time.monotonic()
        slot.recent_calls.append(now)
        if daily:
            slot.exhausted = True
        else:
            slot.cooldown_until = now + (retry_after if retry_after is not None else 62.0)

    def record_transient_error(self, slot: SlotState, backoff_sec: float = 10.0) -> None:
        slot.cooldown_until = time.monotonic() + backoff_sec

    def record_model_unavailable(self, slot: SlotState) -> None:
        slot.exhausted = True


# ---------------------------------------------------------------------------
# API Key Loader
# ---------------------------------------------------------------------------

def _read_dotenv_keys(env_path: Path) -> list[str]:
    found: list[str] = []
    if not env_path.exists():
        return found
    for raw_line in env_path.read_text(encoding="utf-8-sig").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k = k.strip()
        v = v.strip().strip('"').strip("'")
        if k in ("GEMINI_API_KEYS", "GEMINI_API_KEY") or re.match(r"^GEMINI_API_KEY_\d+$", k):
            for item in v.split(","):
                tok = item.strip()
                if tok and tok not in found:
                    found.append(tok)
    return found


def load_api_keys(keys_file: Path | None, env_file: Path | None = None) -> list[str]:
    keys: list[str] = []

    env_multi = os.environ.get("GEMINI_API_KEYS", "")
    for item in env_multi.split(","):
        k = item.strip()
        if k and k not in keys:
            keys.append(k)

    env_single = os.environ.get("GEMINI_API_KEY", "").strip()
    if env_single and env_single not in keys:
        keys.append(env_single)

    if keys_file and keys_file.exists():
        for line in keys_file.read_text(encoding="utf-8-sig").splitlines():
            k = line.strip()
            if k and not k.startswith("#") and k not in keys:
                keys.append(k)

    # Auto-discover keys from --env-file, ./.env, or PROPAGANDA repo root .env
    candidates = []
    if env_file:
        candidates.append(env_file)
    candidates.append(Path.cwd() / ".env")
    repo_root_env = Path(__file__).resolve().parents[3] / ".env"
    if repo_root_env not in candidates:
        candidates.append(repo_root_env)

    for cand in candidates:
        for k in _read_dotenv_keys(cand):
            if k not in keys:
                keys.append(k)

    return keys


# ---------------------------------------------------------------------------
# Gemini TTS HTTP/2 Client
# ---------------------------------------------------------------------------

def build_http_client(timeout_sec: float) -> Any:
    if httpx is None:
        raise RuntimeError(
            "Missing dependency `httpx`. Install with: pip install \"httpx[http2]\""
        )
    try:
        return httpx.Client(http2=True, timeout=timeout_sec)
    except ImportError:
        print(
            "[WARN] `h2` package not installed; falling back to HTTP/1.1. "
            "For best stability on large audio payloads, run: pip install \"httpx[http2]\"",
            file=sys.stderr,
        )
        return httpx.Client(http2=False, timeout=timeout_sec)


def synthesize_chunk(
    client: Any,
    pool: KeyModelPool,
    text: str,
    voice: str,
    style_prefix: str | None,
    max_retries: int,
) -> tuple[bytes, dict[str, Any]]:
    """
    Generate a single audio chunk using the KeyModelPool with HTTP/2 and retries.
    Returns `(wav_bytes, metadata_dict)`.
    """
    prompt_text = f"{style_prefix.strip()}\n\n{text}" if style_prefix else text
    payload = {
        "contents": [{"parts": [{"text": prompt_text}]}],
        "generationConfig": {
            "responseModalities": ["AUDIO"],
            "speechConfig": {
                "voiceConfig": {
                    "prebuiltVoiceConfig": {"voiceName": voice}
                }
            },
        },
    }

    last_err: Exception | None = None

    for attempt in range(1, max_retries + 1):
        slot, wait_sec = pool.acquire()
        if wait_sec > 0:
            print(f"  [WAIT] All keys cooling down; sleeping {wait_sec:.1f}s before {slot.label}...")
            time.sleep(wait_sec)

        url = f"{API_BASE}/{slot.model_id}:generateContent"
        headers = {
            "x-goog-api-key": slot.api_key,
            "Content-Type": "application/json",
        }

        t0 = time.monotonic()
        try:
            resp = client.post(url, headers=headers, json=payload)
            dt = time.monotonic() - t0
        except Exception as exc:
            last_err = exc
            backoff = min(30.0, 2.0 ** attempt)
            print(f"  [NET-ERR] {slot.label} attempt {attempt}/{max_retries}: {exc} (cooldown {backoff:.0f}s)")
            pool.record_transient_error(slot, backoff_sec=backoff)
            continue

        if resp.status_code == 200:
            data = resp.json()
            candidates = data.get("candidates") or []
            parts = candidates[0].get("content", {}).get("parts", []) if candidates else []
            inline = next((p["inlineData"] for p in parts if "inlineData" in p), None)
            if not inline or not inline.get("data"):
                last_err = RuntimeError(f"Empty audio payload from {slot.label}")
                print(f"  [EMPTY] {slot.label} returned no inlineData audio; retrying another slot...")
                pool.record_transient_error(slot, backoff_sec=15.0)
                continue

            raw_bytes = base64.b64decode(inline["data"])
            mime_type = inline.get("mimeType", "")
            wav_bytes, audio_meta = normalize_audio_to_wav(raw_bytes, mime_type)
            pool.record_success(slot)

            usage = data.get("usageMetadata", {})
            meta = {
                **audio_meta,
                "model": slot.model_id,
                "key_slot": f"key#{slot.key_index + 1:02d}",
                "mime_type": mime_type,
                "latency_sec": round(dt, 2),
                "prompt_tokens": usage.get("promptTokenCount"),
                "output_tokens": usage.get("candidatesTokenCount"),
                "http_version": getattr(resp, "http_version", "unknown"),
            }
            return wav_bytes, meta

        body_preview = resp.text[:300].replace("\n", " ")

        if resp.status_code == 429:
            is_daily = any(
                tok in body_preview.lower()
                for tok in ("perday", "per_day", "rpd", "daily", "limit: 0")
            )
            retry_after_hdr = resp.headers.get("retry-after")
            retry_after = float(retry_after_hdr) if retry_after_hdr and retry_after_hdr.isdigit() else None
            pool.record_rate_limit(slot, retry_after=retry_after, daily=is_daily)
            tag = "RPD-EXHAUSTED" if is_daily else "429-RPM"
            print(f"  [{tag}] {slot.label} -> switching slot ({body_preview[:120]})")
            last_err = RuntimeError(f"HTTP 429 on {slot.label}")
            continue

        if resp.status_code in (400, 403, 404):
            # Model unavailable / key lacks access -> disable this (key, model) slot
            pool.record_model_unavailable(slot)
            print(f"  [HTTP {resp.status_code}] {slot.label} disabled -> {body_preview[:150]}")
            last_err = RuntimeError(f"HTTP {resp.status_code} on {slot.label}: {body_preview}")
            continue

        # 5xx or unexpected status
        backoff = min(30.0, 2.5 ** attempt)
        pool.record_transient_error(slot, backoff_sec=backoff)
        print(f"  [HTTP {resp.status_code}] {slot.label} transient error (cooldown {backoff:.0f}s)")
        last_err = RuntimeError(f"HTTP {resp.status_code} on {slot.label}")

    raise RuntimeError(f"Failed to synthesize chunk after {max_retries} attempts. Last error: {last_err}")


# ---------------------------------------------------------------------------
# Offline Self-Test
# ---------------------------------------------------------------------------

def run_self_test() -> None:
    """Verify Arabic chunking, RIFF vs L16 normalization, pool rotation, and WAV stitching offline."""
    import tempfile

    # 1. Test Arabic chunker
    sample_ar = (
        "في عالم الذكاء الاصطناعي، أكبر فخ ليس صعوبة الأدوات، بل سهولتها الخادعة. "
        "عندما تعتقد أنك أنجزت المشروع قبل أن تبدأه، تبدأ الأخطاء الحقيقية بالظهور!\n\n"
        "لهذا السبب، صممنا خط إنتاج PROPAGANDA ليعتمد على التدوير الذكي للمفاتيح، "
        "ومعالجة الصوت بدقة متناهية."
    )
    chunks = split_text_into_chunks(sample_ar, max_chars=95)
    assert len(chunks) >= 3 and all(len(c) <= 95 for c in chunks), f"Chunking failed: {chunks}"

    # 2. Test raw L16 PCM wrapping (simulating gemini-3.1-flash-tts-preview)
    pcm_half_sec = b"\x00\x00" * 12000  # 0.5s at 24kHz mono 16-bit
    wav_from_l16, meta_l16 = normalize_audio_to_wav(pcm_half_sec, "audio/l16; rate=24000; channels=1")
    assert is_riff_wav(wav_from_l16), "L16 output must be valid RIFF WAV"
    assert meta_l16["source_format"] == "l16_pcm_wrapped"
    assert abs(meta_l16["duration_sec"] - 0.5) < 0.01

    # 3. Test complete RIFF WAV passthrough (simulating gemini-3.8-flash-tts)
    wav_from_riff, meta_riff = normalize_audio_to_wav(wav_from_l16, "audio/wav")
    assert wav_from_riff == wav_from_l16, "RIFF WAV must pass through untouched (no double header)"
    assert meta_riff["source_format"] == "wav"
    assert abs(meta_riff["duration_sec"] - 0.5) < 0.01

    # 4. Test KeyModelPool round-robin & fallback
    pool = KeyModelPool(
        api_keys=["fake_k1", "fake_k2"],
        models=["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"],
        rpm_limit=3,
        rpd_limit=1,
    )
    s1, w1 = pool.acquire()
    assert s1.label == "key#01/gemini-3.8-flash-tts" and w1 == 0.0
    pool.record_success(s1)

    s2, w2 = pool.acquire()
    assert s2.label == "key#02/gemini-3.8-flash-tts" and w2 == 0.0
    pool.record_success(s2)

    # Both keys exhausted on 3.8-flash-tts -> should fall back to 3.8-flash-lite-tts
    s3, w3 = pool.acquire()
    assert s3.label == "key#01/gemini-3.8-flash-lite-tts" and w3 == 0.0

    # 5. Test WAV stitching with silence padding
    with tempfile.TemporaryDirectory() as tmp:
        td = Path(tmp)
        (td / "c1.wav").write_bytes(wav_from_l16)
        (td / "c2.wav").write_bytes(wav_from_riff)
        entries = [
            {"index": 1, "id": "c1", "file": "c1.wav", "pause_after_ms": 500},
            {"index": 2, "id": "c2", "file": "c2.wav", "pause_after_ms": 0},
        ]
        out_wav = td / "master.wav"
        stitched = stitch_wav_files(entries, td, out_wav)
        # 0.5s + 0.5s pause + 0.5s = 1.5s
        assert abs(stitched["total_duration_sec"] - 1.5) < 0.01, f"Bad stitched duration: {stitched}"
        assert abs(entries[1]["start_sec"] - 1.0) < 0.01

    print("[SELF-TEST OK] Chunker, L16/WAV normalizer, KeyModelPool, and WAV stitcher all passed.")


# ---------------------------------------------------------------------------
# Main CLI
# ---------------------------------------------------------------------------

def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(
        description="PROPAGANDA Gemini TTS Voiceover Generator (Multi-Key + HTTP/2 + Auto WAV/L16)."
    )
    p.add_argument("-i", "--input", type=Path, help="Input script (.txt or .json segments).")
    p.add_argument("-o", "--output", type=Path, help="Final master WAV output path.")
    p.add_argument("--chunks-dir", type=Path, help="Directory to store chunk WAVs and manifest.json.")
    p.add_argument("--keys-file", type=Path, help="Path to text file containing API keys (one per line).")
    p.add_argument("--env-file", type=Path, help="Optional .env file path (defaults to ./.env and repo root .env).")
    p.add_argument("--chapter", type=str, default=None, help="Optional chapterId filter when reading PROPAGANDA script.json (e.g. CH01).")
    p.add_argument(
        "--models",
        type=str,
        default=",".join(DEFAULT_MODELS),
        help="Comma-separated TTS model fallback chain.",
    )
    p.add_argument("--voice", type=str, default=DEFAULT_VOICE, help="Prebuilt Gemini voice name (default: Charon).")
    p.add_argument("--style", type=str, default=None, help="Optional narrator tone/style direction prepended to each chunk.")
    p.add_argument("--max-chars", type=int, default=DEFAULT_MAX_CHARS, help="Max characters per chunk (default: 900).")
    p.add_argument("--pause-ms", type=int, default=DEFAULT_PAUSE_MS, help="Silence padding between chunks in ms (default: 350).")
    p.add_argument("--rpm-limit", type=int, default=DEFAULT_RPM_LIMIT, help="Requests per minute per (key, model) (default: 3).")
    p.add_argument("--rpd-limit", type=int, default=DEFAULT_RPD_LIMIT, help="Requests per day per (key, model) (default: 10).")
    p.add_argument("--max-retries", type=int, default=6, help="Max retry attempts per chunk across pool (default: 6).")
    p.add_argument("--timeout", type=float, default=60.0, help="HTTP timeout per request in seconds (default: 60).")
    p.add_argument("--dry-run", action="store_true", help="Print chunk plan and exit without calling the API.")
    p.add_argument("--self-test", action="store_true", help="Run built-in offline unit tests and exit.")
    return p.parse_args()


def main() -> int:
    args = parse_args()

    if args.self_test:
        run_self_test()
        return 0

    if not args.input or not args.output:
        print("Error: --input and --output are required (or use --self-test).", file=sys.stderr)
        return 2

    if not args.input.exists():
        print(f"Error: input file not found: {args.input}", file=sys.stderr)
        return 2

    segments = load_segments(
        input_path=args.input,
        default_voice=args.voice,
        default_pause_ms=args.pause_ms,
        max_chars=args.max_chars,
        chapter_filter=args.chapter,
    )
    models = [m.strip() for m in args.models.split(",") if m.strip()]

    print(f"[PLAN] {len(segments)} chunk(s) | voice={args.voice} | models={models}")
    if args.dry_run:
        for seg in segments:
            preview = seg["text"][:80].replace("\n", " ")
            print(f"  {seg['id']} ({len(seg['text'])} chars): {preview}...")
        return 0

    api_keys = load_api_keys(args.keys_file, env_file=args.env_file)
    if not api_keys:
        print(
            "Error: No API keys found. Set GEMINI_API_KEYS='k1,k2,...' or pass --keys-file keys.txt",
            file=sys.stderr,
        )
        return 2

    chunks_dir = args.chunks_dir or args.output.with_name(f"{args.output.stem}_chunks")
    chunks_dir.mkdir(parents=True, exist_ok=True)
    manifest_path = chunks_dir / "manifest.json"

    existing_manifest: dict[str, dict[str, Any]] = {}
    if manifest_path.exists():
        try:
            prev = json.loads(manifest_path.read_text(encoding="utf-8"))
            for item in prev.get("chunks", []):
                existing_manifest[item["id"]] = item
        except Exception:
            pass

    pool = KeyModelPool(
        api_keys=api_keys,
        models=models,
        rpm_limit=args.rpm_limit,
        rpd_limit=args.rpd_limit,
    )
    total_capacity = len(api_keys) * len(models) * args.rpd_limit
    print(f"[POOL] {len(api_keys)} key(s) x {len(models)} model(s) = up to {total_capacity} chunks/day")

    chunk_entries: list[dict[str, Any]] = []

    with build_http_client(timeout_sec=args.timeout) as client:
        for seg in segments:
            wav_name = f"{seg['id']}.wav"
            wav_path = chunks_dir / wav_name

            # Resume support: skip already generated valid WAV if text matches
            prev_entry = existing_manifest.get(seg["id"])
            if wav_path.exists() and wav_path.stat().st_size > 44:
                if prev_entry is None or prev_entry.get("text") == seg["text"]:
                    info = read_wav_info(wav_path)
                    entry = {
                        **(prev_entry or {}),
                        "index": seg["index"],
                        "id": seg["id"],
                        "file": wav_name,
                        "text": seg["text"],
                        "voice": seg["voice"],
                        "pause_after_ms": seg["pause_after_ms"],
                        **info,
                    }
                    chunk_entries.append(entry)
                    print(f"  [SKIP] {seg['id']} already exists ({info['duration_sec']:.2f}s)")
                    continue

            print(f"  [GEN ] {seg['id']} ({len(seg['text'])} chars)...")
            wav_bytes, meta = synthesize_chunk(
                client=client,
                pool=pool,
                text=seg["text"],
                voice=seg["voice"],
                style_prefix=args.style,
                max_retries=args.max_retries,
            )

            tmp_wav = wav_path.with_suffix(".wav.tmp")
            tmp_wav.write_bytes(wav_bytes)
            os.replace(tmp_wav, wav_path)

            entry = {
                "index": seg["index"],
                "id": seg["id"],
                "file": wav_name,
                "text": seg["text"],
                "voice": seg["voice"],
                "pause_after_ms": seg["pause_after_ms"],
                **meta,
            }
            chunk_entries.append(entry)
            print(
                f"  [OK  ] {seg['id']} -> {meta['model']} ({meta['key_slot']}, "
                f"{meta['http_version']}, {meta['source_format']}) | "
                f"{meta['duration_sec']:.2f}s in {meta['latency_sec']:.2f}s"
            )

    master_meta = stitch_wav_files(chunk_entries, chunks_dir, args.output)
    manifest = {
        "master_wav": str(args.output),
        "chunks_dir": str(chunks_dir),
        **master_meta,
        "chunk_count": len(chunk_entries),
        "chunks": chunk_entries,
    }
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    print(
        f"\n[DONE] Master WAV saved: {args.output} "
        f"({master_meta['total_duration_sec']:.2f}s, {master_meta['sample_rate']}Hz, {master_meta['channels']}ch)"
    )
    print(f"[DONE] Timeline manifest: {manifest_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())