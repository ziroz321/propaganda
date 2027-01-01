"""Deterministic audio/visual evidence extractor for PROPAGANDA.

Capabilities:
  1. Speaker Diarization (--diarize) via local sherpa-onnx (no HF token required):
     - Labels narrator vs. non-narrator speakers in analysis/transcript.json
     - Slices isolated non-narrator audio evidence clips via FFmpeg into analysis/evidence/audio/
  2. Deictic / Visual-Reference Cue Extraction (--extract-cues):
     - Detects phrases in transcript.json that point to on-screen visuals ("look at this",
       "as you can see", "this email", "this chart", etc.)
     - Extracts deduplicated 1080p keyframes into analysis/evidence/frames/
  3. On-Screen Document & Text Evidence Detection (--ocr) via RapidOCR (ONNX):
     - Scans unique shot frames from scenes.json, ignoring bottom-band-only subtitles
     - Extracts text-rich document/headline/chart/social frames into analysis/evidence/documents/

Outputs:
  - analysis/evidence/evidence-catalog.json  (EvidenceCatalogSchema)
  - analysis/transcript.json                 (updated with speakerId & speakerRole when --diarize)
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import tarfile
import urllib.request
import wave
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import cv2
import numpy as np

MODEL_DIR = Path(__file__).resolve().parent.parent / ".models" / "diarization"
SEG_TAR_URL = (
    "https://github.com/k2-fsa/sherpa-onnx/releases/download/"
    "speaker-segmentation-models/sherpa-onnx-pyannote-segmentation-3-0.tar.bz2"
)
EMB_URL = (
    "https://github.com/k2-fsa/sherpa-onnx/releases/download/"
    "speaker-recongition-models/3dspeaker_speech_eres2net_base_sv_zh-cn_3dspeaker_16k.onnx"
)

DEICTIC_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("look_at", re.compile(r"\b(look at (this|that|these|here)|take a look)\b", re.I)),
    ("as_you_can_see", re.compile(r"\b(as you can see|you can see (here|in this|on screen))\b", re.I)),
    (
        "heres_artifact",
        re.compile(
            r"\bhere('s| is) (a|the|an) (screenshot|document|email|tweet|post|chart|graph|headline|article|clip|video|photo|picture|map|table|list|report|filing|message)\b",
            re.I,
        ),
    ),
    (
        "in_this_artifact",
        re.compile(
            r"\b(in|from|on) this (email|document|article|tweet|post|chart|graph|clip|video|photo|screenshot|report|filing|letter|message|map|table|headline)\b",
            re.I,
        ),
    ),
    (
        "this_artifact_shows",
        re.compile(
            r"\bthis (email|document|article|tweet|post|chart|graph|headline|clip|screenshot|report|filing|map|table|photo) (shows|says|reveals|reads|proves|explains|lists)\b",
            re.I,
        ),
    ),
    ("watch_this", re.compile(r"\b(watch (this|what happens|how)|check (this out|out this))\b", re.I)),
    ("on_screen", re.compile(r"\b(on (the )?screen|shown here|right here)\b", re.I)),
    (
        "ar_deictic",
        re.compile(
            r"(انظر (إلى|هنا)|كما ترون|كما نرى|في هذه الوثيقة|هذا المستند|هذا التقرير|هذا الرسم|هذه الصورة|هذا المقال|شاهد (هذا|ما يحدث))"
        ),
    ),
]


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _extract_wav_16k(video_path: Path, wav_path: Path) -> Path:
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
        raise RuntimeError(f"FFmpeg 16k WAV extraction failed: {res.stderr}")
    return wav_path


def _slice_audio_clip(video_path: Path, out_wav: Path, start_sec: float, end_sec: float) -> Path:
    out_wav.parent.mkdir(parents=True, exist_ok=True)
    pad_start = max(0.0, start_sec - 0.2)
    duration = max(0.4, (end_sec + 0.2) - pad_start)
    res = subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-ss",
            f"{pad_start:.3f}",
            "-t",
            f"{duration:.3f}",
            "-i",
            str(video_path),
            "-vn",
            "-ac",
            "1",
            "-ar",
            "48000",
            "-c:a",
            "pcm_s16le",
            str(out_wav),
        ],
        capture_output=True,
        text=True,
    )
    if res.returncode != 0:
        raise RuntimeError(f"FFmpeg slice failed for {out_wav.name}: {res.stderr}")
    return out_wav


def _ensure_diarization_models() -> tuple[Path, Path]:
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    seg_int8 = MODEL_DIR / "sherpa-onnx-pyannote-segmentation-3-0" / "model.int8.onnx"
    seg_fp32 = MODEL_DIR / "sherpa-onnx-pyannote-segmentation-3-0" / "model.onnx"
    emb_model = MODEL_DIR / "3dspeaker_speech_eres2net_base_sv_zh-cn_3dspeaker_16k.onnx"

    if not seg_int8.exists() and not seg_fp32.exists():
        tar_path = MODEL_DIR / "sherpa-onnx-pyannote-segmentation-3-0.tar.bz2"
        urllib.request.urlretrieve(SEG_TAR_URL, tar_path)
        with tarfile.open(tar_path, "r:bz2") as tf:
            tf.extractall(MODEL_DIR, filter="data")
        tar_path.unlink(missing_ok=True)

    if not emb_model.exists():
        urllib.request.urlretrieve(EMB_URL, emb_model)

    seg_model = seg_int8 if seg_int8.exists() else seg_fp32
    if not seg_model.exists() or not emb_model.exists():
        raise FileNotFoundError("Failed to prepare sherpa-onnx diarization models")
    return seg_model, emb_model


def _load_wav_float32(wav_path: Path) -> np.ndarray:
    with wave.open(str(wav_path), "rb") as wf:
        raw = wf.readframes(wf.getnframes())
    return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0


def _run_diarization(
    video_path: Path,
    analysis_dir: Path,
    transcript: dict[str, Any],
    cluster_threshold: float = 0.55,
    num_speakers: int = -1,
    min_evidence_sec: float = 1.5,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    import sherpa_onnx

    seg_model, emb_model = _ensure_diarization_models()
    tmp_wav = analysis_dir / "_tmp_diar_16k.wav"
    _extract_wav_16k(video_path, tmp_wav)
    try:
        samples = _load_wav_float32(tmp_wav)
        config = sherpa_onnx.OfflineSpeakerDiarizationConfig(
            segmentation=sherpa_onnx.OfflineSpeakerSegmentationModelConfig(
                pyannote=sherpa_onnx.OfflineSpeakerSegmentationPyannoteModelConfig(
                    model=str(seg_model),
                    window_shift_ratio=0.5,
                ),
                num_threads=4,
                provider="cpu",
            ),
            embedding=sherpa_onnx.SpeakerEmbeddingExtractorConfig(
                model=str(emb_model),
                num_threads=4,
                provider="cpu",
            ),
            clustering=sherpa_onnx.FastClusteringConfig(
                num_clusters=num_speakers,
                threshold=cluster_threshold,
            ),
            min_duration_on=0.35,
            min_duration_off=0.5,
        )
        if not config.validate():
            raise RuntimeError("Invalid sherpa-onnx OfflineSpeakerDiarizationConfig")
        sd = sherpa_onnx.OfflineSpeakerDiarization(config)
        last_pct = [-1]

        def _cb(processed: int, total: int) -> int:
            pct = int((processed / max(1, total)) * 100)
            if pct >= last_pct[0] + 20 or processed == total:
                last_pct[0] = pct
                print(f"[diarize] {processed}/{total} chunks ({pct}%)", flush=True)
            return 0

        turns = list(sd.process(samples, callback=_cb).sort_by_start_time())
    finally:
        tmp_wav.unlink(missing_ok=True)

    # Compute raw speaker durations to assign SPEAKER_00 to dominant narrator
    raw_durs: dict[int, float] = {}
    for t in turns:
        raw_durs[t.speaker] = raw_durs.get(t.speaker, 0.0) + max(0.0, float(t.end) - float(t.start))

    ranked = sorted(raw_durs.items(), key=lambda x: x[1], reverse=True)
    total_diar_sec = sum(raw_durs.values()) or 1.0
    raw_to_canonical = {raw_id: f"SPEAKER_{idx:02d}" for idx, (raw_id, _) in enumerate(ranked)}
    canonical_roles: dict[str, str] = {}
    for idx, (raw_id, dur) in enumerate(ranked):
        cid = raw_to_canonical[raw_id]
        if idx == 0:
            canonical_roles[cid] = "narrator"
        elif dur >= min_evidence_sec:
            canonical_roles[cid] = "guest_evidence"
        else:
            canonical_roles[cid] = "unknown"

    # Assign speakerId + speakerRole to every transcript segment by max overlap
    segments: list[dict[str, Any]] = transcript.get("segments", [])
    seg_counts: dict[str, int] = {}
    for seg in segments:
        s0 = float(seg["startSec"])
        s1 = float(seg["endSec"])
        best_cid = "SPEAKER_00"
        best_ov = 0.0
        for t in turns:
            ov = min(s1, float(t.end)) - max(s0, float(t.start))
            if ov > best_ov:
                best_ov = ov
                best_cid = raw_to_canonical.get(t.speaker, "SPEAKER_00")
        role = canonical_roles.get(best_cid, "unknown")
        seg["speakerId"] = best_cid
        seg["speakerRole"] = role
        seg_counts[best_cid] = seg_counts.get(best_cid, 0) + 1

    # Save enriched transcript.json
    transcript["diarization"] = {
        "engine": "sherpa-onnx",
        "clusterThreshold": cluster_threshold,
        "speakerCount": len(ranked),
    }
    (analysis_dir / "transcript.json").write_text(
        json.dumps(transcript, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    speakers_list: list[dict[str, Any]] = []
    for raw_id, dur in ranked:
        cid = raw_to_canonical[raw_id]
        speakers_list.append(
            {
                "speakerId": cid,
                "role": canonical_roles[cid],
                "totalSpeechSec": round(dur, 2),
                "sharePct": round((dur / total_diar_sec) * 100.0, 2),
                "segmentCount": seg_counts.get(cid, 0),
            }
        )

    # Group consecutive non-narrator transcript segments into reusable audio evidence clips
    audio_dir = analysis_dir / "evidence" / "audio"
    audio_evidence: list[dict[str, Any]] = []
    grouped: list[list[dict[str, Any]]] = []
    for seg in segments:
        if seg.get("speakerRole") != "guest_evidence":
            continue
        if (
            grouped
            and grouped[-1][-1]["speakerId"] == seg["speakerId"]
            and (float(seg["startSec"]) - float(grouped[-1][-1]["endSec"])) <= 1.8
        ):
            grouped[-1].append(seg)
        else:
            grouped.append([seg])

    ev_idx = 0
    for grp in grouped:
        s0 = float(grp[0]["startSec"])
        s1 = float(grp[-1]["endSec"])
        dur = round(s1 - s0, 3)
        if dur < min_evidence_sec:
            continue
        ev_idx += 1
        ev_id = f"AUD_EV_{ev_idx:03d}"
        out_wav = audio_dir / f"{ev_id}.wav"
        _slice_audio_clip(video_path, out_wav, s0, s1)
        audio_evidence.append(
            {
                "evidenceId": ev_id,
                "speakerId": grp[0]["speakerId"],
                "speakerRole": grp[0]["speakerRole"],
                "startSec": round(s0, 3),
                "endSec": round(s1, 3),
                "durationSec": dur,
                "segmentIds": [str(g["segmentId"]) for g in grp],
                "transcriptText": " ".join(str(g["text"]).strip() for g in grp).strip(),
                "audioClipPath": str(out_wav),
                "reusePolicy": "reference_only",
                "verificationStatus": "extracted",
            }
        )

    return speakers_list, audio_evidence


def _frame_diff(a: np.ndarray, b: np.ndarray) -> float:
    ga = cv2.resize(cv2.cvtColor(a, cv2.COLOR_BGR2GRAY), (160, 90))
    gb = cv2.resize(cv2.cvtColor(b, cv2.COLOR_BGR2GRAY), (160, 90))
    return float(np.mean(np.abs(ga.astype(np.float32) - gb.astype(np.float32))))


def _find_shot_id(shots: list[dict[str, Any]], ts: float) -> str | None:
    for sh in shots:
        if float(sh["startSec"]) <= ts <= float(sh["endSec"]):
            return str(sh["shotId"])
    return None


def _find_overlapping_segments(segments: list[dict[str, Any]], ts: float, window: float = 2.0) -> list[str]:
    out = []
    for seg in segments:
        if float(seg["startSec"]) - window <= ts <= float(seg["endSec"]) + window:
            out.append(str(seg["segmentId"]))
    return out


def _extract_deictic_cues(
    video_path: Path,
    analysis_dir: Path,
    transcript: dict[str, Any],
    shots: list[dict[str, Any]],
    ocr_engine: Any | None = None,
) -> list[dict[str, Any]]:
    segments: list[dict[str, Any]] = transcript.get("segments", [])
    frames_dir = analysis_dir / "evidence" / "frames"
    frames_dir.mkdir(parents=True, exist_ok=True)

    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise RuntimeError(f"OpenCV failed to open {video_path}")
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    total_frames = cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0.0
    dur_sec = total_frames / max(1.0, fps)

    cues: list[dict[str, Any]] = []
    cue_idx = 0
    for seg in segments:
        text = str(seg.get("text", ""))
        matched: list[str] = []
        for _, pat in DEICTIC_PATTERNS:
            for m in pat.finditer(text):
                phrase = m.group(0).strip()
                if phrase.lower() not in [x.lower() for x in matched]:
                    matched.append(phrase)
        if not matched:
            continue

        cue_idx += 1
        cue_id = f"CUE_{cue_idx:03d}"
        base_ts = float(seg["startSec"])
        offsets = [0.2, 1.2, 2.4]
        saved_paths: list[str] = []
        prev_frame: np.ndarray | None = None
        primary_frame_arr: np.ndarray | None = None

        for off_idx, off in enumerate(offsets):
            ts = min(max(0.0, base_ts + off), max(0.0, dur_sec - 0.1))
            cap.set(cv2.CAP_PROP_POS_MSEC, ts * 1000.0)
            ok, frame = cap.read()
            if not ok or frame is None:
                continue
            if prev_frame is not None and _frame_diff(prev_frame, frame) < 4.5:
                continue
            suffix = chr(ord("a") + off_idx)
            out_png = frames_dir / f"{cue_id}_{suffix}_{int(ts)}s.png"
            cv2.imwrite(str(out_png), frame)
            saved_paths.append(str(out_png))
            if primary_frame_arr is None:
                primary_frame_arr = frame
            prev_frame = frame

        if not saved_paths:
            continue

        ocr_text = ""
        if ocr_engine is not None and primary_frame_arr is not None:
            res, _ = ocr_engine(primary_frame_arr)
            if res:
                ocr_text = " | ".join(str(item[1]).strip() for item in res if len(item) >= 2 and str(item[1]).strip())

        shot_id = _find_shot_id(shots, base_ts + 0.5)
        entry: dict[str, Any] = {
            "cueId": cue_id,
            "segmentId": str(seg["segmentId"]),
            "timestampSec": round(base_ts, 3),
            "matchedPhrases": matched,
            "transcriptText": text.strip(),
            "framePaths": saved_paths,
            "primaryFramePath": saved_paths[0],
            "ocrText": ocr_text,
            "reusePolicy": "reference_only",
            "verificationStatus": "extracted",
        }
        if shot_id:
            entry["shotId"] = shot_id
        cues.append(entry)

    cap.release()
    return cues


def _classify_document(text: str, line_count: int) -> str:
    lower = text.lower()
    if any(k in lower for k in ("@", "retweet", "likes", "replies", "posted", "reddit", "r/", "twitter", "x.com")):
        return "social_post"
    num_tokens = len(re.findall(r"[$€£%]|\b\d{2,}\b", text))
    words = max(1, len(text.split()))
    if num_tokens / words >= 0.22 and line_count >= 3:
        return "chart_data"
    if line_count <= 4 and words <= 22:
        return "news_headline"
    if any(k in lower for k in ("http", "www.", ".com", "login", "sign in", "dashboard", "settings")):
        return "screenshot_ui"
    return "document"


def _extract_visual_documents(
    video_path: Path,
    analysis_dir: Path,
    shots: list[dict[str, Any]],
    transcript: dict[str, Any],
    ocr_engine: Any,
    min_words: int = 8,
    min_confidence: float = 0.60,
    max_docs: int = 40,
) -> list[dict[str, Any]]:
    docs_dir = analysis_dir / "evidence" / "documents"
    docs_dir.mkdir(parents=True, exist_ok=True)
    segments: list[dict[str, Any]] = transcript.get("segments", [])

    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise RuntimeError(f"OpenCV failed to open {video_path}")
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 1080)

    docs: list[dict[str, Any]] = []
    last_saved_frame: np.ndarray | None = None
    doc_idx = 0

    for sh in shots:
        if len(docs) >= max_docs:
            break
        if float(sh.get("durationSec", 0.0)) < 0.8:
            continue
        mid_ts = (float(sh["startSec"]) + float(sh["endSec"])) / 2.0
        cap.set(cv2.CAP_PROP_POS_MSEC, mid_ts * 1000.0)
        ok, frame = cap.read()
        if not ok or frame is None:
            continue
        if last_saved_frame is not None and _frame_diff(last_saved_frame, frame) < 5.0:
            continue

        res, _ = ocr_engine(frame)
        if not res:
            continue

        kept_lines: list[str] = []
        confs: list[float] = []
        non_subtitle_lines = 0
        for item in res:
            if len(item) < 3:
                continue
            box, txt, conf = item[0], str(item[1]).strip(), float(item[2])
            if not txt or conf < min_confidence:
                continue
            # Check vertical position to ignore bottom-band-only subtitles (y > 82% of frame)
            ys = [pt[1] for pt in box]
            avg_y = sum(ys) / max(1, len(ys))
            if avg_y < height * 0.82:
                non_subtitle_lines += 1
            kept_lines.append(txt)
            confs.append(conf)

        if non_subtitle_lines < 2:
            continue
        full_text = "\n".join(kept_lines)
        word_count = len(full_text.split())
        if word_count < min_words:
            continue

        doc_idx += 1
        doc_id = f"DOC_{doc_idx:03d}"
        out_png = docs_dir / f"{doc_id}_{sh['shotId']}_{int(mid_ts)}s.png"
        cv2.imwrite(str(out_png), frame)
        last_saved_frame = frame

        docs.append(
            {
                "docId": doc_id,
                "shotId": str(sh["shotId"]),
                "timestampSec": round(mid_ts, 3),
                "category": _classify_document(full_text, len(kept_lines)),
                "framePath": str(out_png),
                "ocrText": full_text,
                "ocrLineCount": len(kept_lines),
                "ocrWordCount": word_count,
                "avgOcrConfidence": round(sum(confs) / max(1, len(confs)), 3),
                "linkedSegmentIds": _find_overlapping_segments(segments, mid_ts),
                "reusePolicy": "recreate_in_brand_style",
                "verificationStatus": "extracted",
            }
        )

    cap.release()
    return docs


def run_evidence_extraction(
    video_path: Path,
    analysis_dir: Path,
    project_id: str,
    do_diarize: bool = True,
    do_cues: bool = True,
    do_ocr: bool = True,
    cluster_threshold: float = 0.55,
    num_speakers: int = -1,
    max_docs: int = 40,
) -> dict[str, Any]:
    transcript_path = analysis_dir / "transcript.json"
    scenes_path = analysis_dir / "scenes.json"

    transcript = json.loads(transcript_path.read_text(encoding="utf-8")) if transcript_path.exists() else {"segments": []}
    scenes = json.loads(scenes_path.read_text(encoding="utf-8")) if scenes_path.exists() else {"shots": []}
    shots: list[dict[str, Any]] = scenes.get("shots", [])

    speakers: list[dict[str, Any]] = []
    audio_evidence: list[dict[str, Any]] = []
    diar_engine_name = "none"
    if do_diarize and transcript.get("segments"):
        speakers, audio_evidence = _run_diarization(
            video_path,
            analysis_dir,
            transcript,
            cluster_threshold=cluster_threshold,
            num_speakers=num_speakers,
        )
        diar_engine_name = "sherpa-onnx (pyannote-seg-3.0 + 3dspeaker)"

    ocr_engine = None
    ocr_engine_name = "none"
    if do_ocr:
        from rapidocr_onnxruntime import RapidOCR

        ocr_engine = RapidOCR()
        ocr_engine_name = "rapidocr-onnxruntime"

    deictic_cues: list[dict[str, Any]] = []
    if do_cues and transcript.get("segments"):
        print("[cues] Extracting deictic visual-reference frames...", flush=True)
        deictic_cues = _extract_deictic_cues(
            video_path,
            analysis_dir,
            transcript,
            shots,
            ocr_engine=ocr_engine,
        )
        print(f"[cues] Found {len(deictic_cues)} deictic cues.", flush=True)

    visual_documents: list[dict[str, Any]] = []
    if do_ocr and ocr_engine is not None and shots:
        print(f"[ocr] Scanning {len(shots)} shots with RapidOCR...", flush=True)
        visual_documents = _extract_visual_documents(
            video_path,
            analysis_dir,
            shots,
            transcript,
            ocr_engine=ocr_engine,
            max_docs=max_docs,
        )
        print(f"[ocr] Extracted {len(visual_documents)} document frames.", flush=True)

    catalog = {
        "projectId": project_id,
        "sourceVideoPath": str(video_path),
        "engines": {
            "diarization": diar_engine_name,
            "ocr": ocr_engine_name,
            "cueDetector": "regex_deictic_v1" if do_cues else "none",
        },
        "speakers": speakers,
        "audioEvidence": audio_evidence,
        "deicticCues": deictic_cues,
        "visualDocuments": visual_documents,
        "summaryStats": {
            "totalSpeakers": len(speakers),
            "audioEvidenceCount": len(audio_evidence),
            "deicticCueCount": len(deictic_cues),
            "visualDocumentCount": len(visual_documents),
        },
        "meta": {
            "schemaVersion": "1.0.0",
            "version": 1,
            "parentVersion": None,
            "updatedAt": _now_iso(),
            "updatedBy": "extract_evidence.py",
        },
    }

    ev_dir = analysis_dir / "evidence"
    ev_dir.mkdir(parents=True, exist_ok=True)
    catalog_path = ev_dir / "evidence-catalog.json"
    catalog_path.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return catalog


def main() -> int:
    parser = argparse.ArgumentParser(description="Extract speaker-diarized audio evidence, deictic frames, and OCR documents")
    parser.add_argument("--video", required=True, help="Path to local reference video")
    parser.add_argument("--analysis-dir", required=True, help="Path to project analysis/ directory")
    parser.add_argument("--project-id", default="ref_analysis", help="Project ID")
    parser.add_argument("--diarize", action="store_true", help="Run sherpa-onnx speaker diarization & slice non-narrator audio")
    parser.add_argument("--extract-cues", action="store_true", help="Extract keyframes around deictic visual-reference phrases")
    parser.add_argument("--ocr", action="store_true", help="Run RapidOCR on shot frames to extract on-screen documents")
    parser.add_argument("--cluster-threshold", type=float, default=0.55, help="Speaker clustering threshold (default 0.55)")
    parser.add_argument("--num-speakers", type=int, default=-1, help="Known speaker count or -1 for auto")
    parser.add_argument("--max-docs", type=int, default=40, help="Max on-screen document frames to extract")
    args = parser.parse_args()

    # If no specific flags passed, enable all three
    run_all = not (args.diarize or args.extract_cues or args.ocr)
    catalog = run_evidence_extraction(
        video_path=Path(args.video).resolve(),
        analysis_dir=Path(args.analysis_dir).resolve(),
        project_id=args.project_id,
        do_diarize=args.diarize or run_all,
        do_cues=args.extract_cues or run_all,
        do_ocr=args.ocr or run_all,
        cluster_threshold=args.cluster_threshold,
        num_speakers=args.num_speakers,
        max_docs=args.max_docs,
    )
    print(json.dumps({"ok": True, "summaryStats": catalog["summaryStats"], "engines": catalog["engines"]}, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
