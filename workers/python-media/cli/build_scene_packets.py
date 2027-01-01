#!/usr/bin/env python3
"""
PROPAGANDA Stage 1 — Deterministic Code-First Scene Packet Builder
==================================================================
Subcommands:
  1. `ingest`       -- Reads `chXX_audio_timeline.json`, runs pysbd sentence segmentation
                       + spaCy `en_core_web_sm` NER + word-gap fusion to emit isolated
                       atomic scene packets (`packets/<chapter>/<SCENE_ID>/scene_spec.json`).
  2. `apply-ratios` -- After Stage 2 Scene Router assigns `sceneType`, applies the scene
                       type's `activationRatio` and `cutRatio` from `config/scene_types_catalog.json`
                       to select `activeTriggers[]` and split them into `shot_cut` vs `in_scene_motion`.
"""

from __future__ import annotations

import argparse
import json
import math
import re
from pathlib import Path
from typing import Any

CONTRAST_WORDS = {
    "but", "however", "yet", "instead", "until", "suddenly", "never",
    "nobody", "zero", "except", "secret", "hidden", "actually", "wrong",
    "collapse", "collapsed", "wiped", "vanished", "banned", "convicted",
}

NUMERIC_RE = re.compile(r"(?:\$|£|€)?\d[\d,\.]*(?:%|b|m|k|billion|million|trillion)?", re.I)


def load_segmenter():
    try:
        import pysbd  # type: ignore
        return pysbd.Segmenter(language="en", clean=False)
    except Exception:
        return None


def load_spacy_nlp():
    try:
        import spacy  # type: ignore
        return spacy.load("en_core_web_sm")
    except Exception:
        return None


def flatten_words(chapter_data: dict[str, Any]) -> list[dict[str, Any]]:
    words: list[dict[str, Any]] = []
    for seg in chapter_data.get("segments", []):
        for w in seg.get("words", []):
            token = str(w.get("word", "")).strip()
            if not token:
                continue
            words.append({
                "word": token,
                "startSec": round(float(w["startMs"]) / 1000.0, 3),
                "endSec": round(float(w["endMs"]) / 1000.0, 3),
            })
    return words


def segment_clauses(words: list[dict[str, Any]], seg_engine: Any) -> list[dict[str, Any]]:
    """Groups word-level timestamps into complete sentences without mid-sentence cuts."""
    if not words:
        return []

    full_text = " ".join(w["word"] for w in words)
    if seg_engine is not None:
        raw_sentences = [s.strip() for s in seg_engine.segment(full_text) if s.strip()]
    else:
        raw_sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", full_text) if s.strip()]

    clauses: list[dict[str, Any]] = []
    cursor = 0
    total = len(words)

    for idx, sent in enumerate(raw_sentences):
        sent_tokens = sent.split()
        count = max(1, len(sent_tokens))
        start_idx = min(cursor, total - 1)
        end_idx = min(total - 1, start_idx + count - 1)

        # Align end token cleanly if punctuation boundary drifted by 1-2 tokens
        last_sent_word = sent_tokens[-1].strip(".,!?;:\"'").lower() if sent_tokens else ""
        for probe in range(max(start_idx, end_idx - 2), min(total, end_idx + 3)):
            if words[probe]["word"].strip(".,!?;:\"'").lower() == last_sent_word:
                end_idx = probe
                break

        slice_words = words[start_idx : end_idx + 1]
        if not slice_words:
            continue
        clauses.append({
            "clauseIndex": idx,
            "text": " ".join(w["word"] for w in slice_words),
            "startSec": slice_words[0]["startSec"],
            "endSec": slice_words[-1]["endSec"],
            "wordCount": len(slice_words),
            "words": slice_words,
        })
        cursor = end_idx + 1
        if cursor >= total:
            break

    # Append any trailing words to last clause
    if cursor < total and clauses:
        tail = words[cursor:]
        clauses[-1]["words"].extend(tail)
        clauses[-1]["text"] += " " + " ".join(w["word"] for w in tail)
        clauses[-1]["endSec"] = tail[-1]["endSec"]
        clauses[-1]["wordCount"] = len(clauses[-1]["words"])

    return clauses


def extract_entities_and_triggers(
    scene_id: str,
    scene_start: float,
    clauses: list[dict[str, Any]],
    silences: list[dict[str, Any]],
    nlp: Any,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    scene_words = [w for c in clauses for w in c["words"]]
    full_text = " ".join(w["word"] for w in scene_words)
    entities: list[dict[str, Any]] = []
    triggers: list[dict[str, Any]] = []
    seen_times: set[float] = set()

    def add_trigger(t_sec: float, word: str, source: str, weight: float, entity_label: str | None = None):
        rounded = round(max(scene_start, t_sec), 3)
        if rounded in seen_times:
            return
        seen_times.add(rounded)
        trig: dict[str, Any] = {
            "triggerId": f"{scene_id}_TR{len(triggers)+1:02d}",
            "timeSec": rounded,
            "localTimeSec": round(max(0.0, rounded - scene_start), 3),
            "word": word,
            "source": source,
            "weight": round(weight, 2),
        }
        if entity_label:
            trig["entityLabel"] = entity_label
        triggers.append(trig)

    # 1. spaCy NER entities (MONEY, ORG, PERSON, DATE, PERCENT, GPE)
    if nlp is not None and full_text.strip():
        doc = nlp(full_text)
        # Build char offset -> word index mapping
        char_to_word: list[int] = []
        for wi, w in enumerate(scene_words):
            char_to_word.extend([wi] * (len(w["word"]) + 1))
        for ent in doc.ents:
            if ent.label_ not in {"MONEY", "ORG", "PERSON", "DATE", "PERCENT", "GPE", "CARDINAL"}:
                continue
            wi_start = char_to_word[min(ent.start_char, max(0, len(char_to_word) - 1))]
            wi_end = char_to_word[min(max(0, ent.end_char - 1), max(0, len(char_to_word) - 1))]
            e_start = scene_words[wi_start]["startSec"]
            e_end = scene_words[wi_end]["endSec"]
            entities.append({
                "text": ent.text,
                "label": ent.label_,
                "startSec": e_start,
                "endSec": e_end,
            })
            weight = 0.95 if ent.label_ in {"MONEY", "PERCENT"} else 0.80
            src = "numeric_fact" if ent.label_ in {"MONEY", "PERCENT", "CARDINAL"} else "entity_mention"
            add_trigger(e_start, ent.text, src, weight, ent.label_)

    # 2. Numeric & contrast-pivot word triggers
    for w in scene_words:
        clean = w["word"].strip(".,!?;:\"'()").lower()
        if NUMERIC_RE.fullmatch(clean):
            add_trigger(w["startSec"], w["word"], "numeric_fact", 0.92, "NUMBER")
        elif clean in CONTRAST_WORDS:
            add_trigger(w["startSec"], w["word"], "contrast_pivot", 0.85)

    # 3. Clause boundaries (after clause 0)
    for c in clauses[1:]:
        add_trigger(c["startSec"], c["words"][0]["word"], "clause_boundary", 0.65)

    # 4. Dramatic pauses inside scene
    scene_end = scene_words[-1]["endSec"] if scene_words else scene_start
    for s in silences:
        s_start = round(float(s["startMs"]) / 1000.0, 3)
        if scene_start < s_start < scene_end and s.get("classification") == "dramatic_pause":
            add_trigger(s_start, "[PAUSE]", "dramatic_pause", 0.88)

    triggers.sort(key=lambda x: x["timeSec"])
    return entities, triggers


def group_clauses_into_packets(
    clauses: list[dict[str, Any]],
    chapter_id: str,
    silences: list[dict[str, Any]],
    chapter_duration_sec: float,
    nlp: Any,
) -> list[dict[str, Any]]:
    """Groups complete sentences into atomic packets: 2.0-4.5s in Hook (0-30s), 5.0-10.0s in Body."""
    packets: list[dict[str, Any]] = []
    buf: list[dict[str, Any]] = []

    def flush_packet(group: list[dict[str, Any]], next_start_sec: float | None):
        if not group:
            return
        idx = len(packets)
        scene_id = f"{chapter_id}_SC{idx+1:02d}"
        start_sec = 0.0 if idx == 0 else group[0]["startSec"]
        raw_end = group[-1]["endSec"]
        end_sec = next_start_sec if next_start_sec is not None else max(raw_end, chapter_duration_sec)
        end_sec = round(max(start_sec + 0.5, end_sec), 3)
        pause_after_ms = max(0, int(round((end_sec - raw_end) * 1000)))
        is_hook = start_sec < 30.0

        entities, raw_triggers = extract_entities_and_triggers(
            scene_id=scene_id,
            scene_start=start_sec,
            clauses=group,
            silences=silences,
            nlp=nlp,
        )

        packets.append({
            "schemaVersion": "propaganda.scene-spec.v1",
            "sceneId": scene_id,
            "chapterId": chapter_id,
            "orderIndex": idx,
            "isHook": is_hook,
            "startSec": round(start_sec, 3),
            "endSec": end_sec,
            "durationSec": round(end_sec - start_sec, 3),
            "narrationText": " ".join(c["text"] for c in group),
            "clauses": [
                {
                    "clauseIndex": c["clauseIndex"],
                    "text": c["text"],
                    "startSec": c["startSec"],
                    "endSec": c["endSec"],
                    "wordCount": c["wordCount"],
                }
                for c in group
            ],
            "entities": entities,
            "rawTriggers": raw_triggers,
            "activeTriggers": [],
            "pauseAfterMs": pause_after_ms,
        })

    for i, clause in enumerate(clauses):
        buf.append(clause)
        buf_start = 0.0 if (not packets and len(buf) == 1) else buf[0]["startSec"]
        buf_dur = clause["endSec"] - buf_start
        in_hook = buf_start < 30.0
        target_min = 2.0 if in_hook else 5.2
        target_max = 4.2 if in_hook else 9.5

        next_clause = clauses[i + 1] if i + 1 < len(clauses) else None
        projected_dur = (next_clause["endSec"] - buf_start) if next_clause else buf_dur

        should_flush = (
            next_clause is None
            or buf_dur >= target_min
            and (buf_dur >= target_max or projected_dur > target_max)
            or (in_hook and next_clause["startSec"] >= 30.0)
        )

        if should_flush:
            flush_packet(buf, next_clause["startSec"] if next_clause else None)
            buf = []

    if buf:
        flush_packet(buf, None)

    return packets


def cmd_ingest(args: argparse.Namespace) -> None:
    timeline_path = Path(args.timeline).resolve()
    out_dir = Path(args.out_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    data = json.loads(timeline_path.read_text(encoding="utf-8-sig"))
    chapters = data.get("chapters", [])
    if not chapters:
        raise SystemExit(f"No chapters found in {timeline_path}")

    ch = chapters[0]
    if args.chapter:
        matches = [c for c in chapters if str(c.get("chapterId", "")).upper() == args.chapter.upper()]
        if matches:
            ch = matches[0]

    chapter_id = str(ch.get("chapterId", args.chapter or "CH01")).upper()
    duration_sec = round(float(ch.get("actualDurationMs", 0)) / 1000.0, 3)
    words = flatten_words(ch)
    seg_engine = load_segmenter()
    nlp = load_spacy_nlp()

    clauses = segment_clauses(words, seg_engine)
    packets = group_clauses_into_packets(
        clauses=clauses,
        chapter_id=chapter_id,
        silences=ch.get("silences", []),
        chapter_duration_sec=duration_sec,
        nlp=nlp,
    )

    manifest_entries: list[dict[str, Any]] = []
    for pkt in packets:
        pkt_dir = out_dir / pkt["sceneId"]
        (pkt_dir / "requirements").mkdir(parents=True, exist_ok=True)
        (pkt_dir / "assets").mkdir(parents=True, exist_ok=True)
        spec_path = pkt_dir / "scene_spec.json"
        spec_path.write_text(json.dumps(pkt, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        manifest_entries.append({
            "sceneId": pkt["sceneId"],
            "orderIndex": pkt["orderIndex"],
            "isHook": pkt["isHook"],
            "startSec": pkt["startSec"],
            "endSec": pkt["endSec"],
            "durationSec": pkt["durationSec"],
            "rawTriggerCount": len(pkt["rawTriggers"]),
            "specPath": str(spec_path),
        })

    index_path = out_dir / "packets_index.json"
    index_path.write_text(
        json.dumps(
            {
                "chapterId": chapter_id,
                "durationSec": duration_sec,
                "packetCount": len(packets),
                "nlpBackend": "spacy_en_core_web_sm" if nlp is not None else "regex_fallback",
                "segmenterBackend": "pysbd" if seg_engine is not None else "regex_fallback",
                "packets": manifest_entries,
            },
            indent=2,
            ensure_ascii=False,
        )
        + "\n",
        encoding="utf-8",
    )
    print(json.dumps({"ok": True, "chapterId": chapter_id, "packetCount": len(packets), "indexPath": str(index_path)}))


def apply_ratio_triggers(
    raw_triggers: list[dict[str, Any]],
    activation_ratio: float,
    cut_ratio: float,
    scene_duration_sec: float = 0.0,
) -> list[dict[str, Any]]:
    """
    Applies the Ratio-Based Motion Triggers formula with Stratified Temporal Selection
    so triggers spread evenly across the scene instead of clustering in the first 2 seconds.
    """
    if not raw_triggers:
        return []

    n_raw = len(raw_triggers)
    n_active = max(1, min(n_raw, int(round(n_raw * activation_ratio))))
    n_cut = max(0, min(n_active, int(round(n_active * cut_ratio))))

    ordered_by_time = sorted(raw_triggers, key=lambda x: float(x["localTimeSec"]))
    span = max(scene_duration_sec, float(ordered_by_time[-1]["localTimeSec"]) + 0.1, 1.0)

    # Stratified selection: divide scene into n_active time buckets and pick highest weight per bucket
    selected: list[dict[str, Any]] = []
    used_ids: set[str] = set()
    bucket_dur = span / n_active

    for b in range(n_active):
        b_start = b * bucket_dur
        b_end = (b + 1) * bucket_dur + 0.001
        in_bucket = [
            t for t in ordered_by_time
            if t["triggerId"] not in used_ids and b_start <= float(t["localTimeSec"]) < b_end
        ]
        if in_bucket:
            best = max(in_bucket, key=lambda t: (float(t.get("weight", 0.5)), -float(t["localTimeSec"])))
            selected.append(best)
            used_ids.add(best["triggerId"])

    # Backfill if some buckets had no raw triggers
    if len(selected) < n_active:
        remaining = sorted(
            (t for t in raw_triggers if t["triggerId"] not in used_ids),
            key=lambda t: (-float(t.get("weight", 0.5)), float(t["timeSec"])),
        )
        selected.extend(remaining[: n_active - len(selected)])

    selected.sort(key=lambda x: float(x["timeSec"]))

    # Distribute shot_cut evenly across selected triggers (by highest weight with spacing)
    ranked_for_cut = sorted(selected, key=lambda t: (-float(t.get("weight", 0.5)), float(t["timeSec"])))
    cut_ids: set[str] = set()
    cut_times: list[float] = []
    for t in ranked_for_cut:
        if len(cut_ids) >= n_cut:
            break
        lt = float(t["localTimeSec"])
        if all(abs(lt - ct) >= 1.2 for ct in cut_times):
            cut_ids.add(t["triggerId"])
            cut_times.append(lt)
    # Fill remaining cuts if spacing was too strict
    for t in ranked_for_cut:
        if len(cut_ids) >= n_cut:
            break
        cut_ids.add(t["triggerId"])

    active: list[dict[str, Any]] = []
    for t in selected:
        is_cut = t["triggerId"] in cut_ids
        active.append({
            **t,
            "kind": "shot_cut" if is_cut else "in_scene_motion",
            "motionHint": "switch_angle_or_broll" if is_cut else "camera_push_or_callout_highlight",
        })
    return active


def cmd_apply_ratios(args: argparse.Namespace) -> None:
    packets_dir = Path(args.packets_dir).resolve()
    catalog_path = Path(args.catalog).resolve()
    catalog = json.loads(catalog_path.read_text(encoding="utf-8-sig"))
    type_map = {t["sceneTypeId"]: t for t in catalog.get("sceneTypes", [])}

    updated = 0
    for spec_path in sorted(packets_dir.glob("*/scene_spec.json")):
        spec = json.loads(spec_path.read_text(encoding="utf-8-sig"))
        scene_type = spec.get("sceneType")
        if not scene_type or scene_type not in type_map:
            continue
        meta = type_map[scene_type]
        act_ratio = float(meta["activationRatio"])
        cut_ratio = float(meta["cutRatio"])
        spec["activationRatio"] = act_ratio
        spec["cutRatio"] = cut_ratio
        spec["activeTriggers"] = apply_ratio_triggers(
            spec.get("rawTriggers", []),
            act_ratio,
            cut_ratio,
            scene_duration_sec=float(spec.get("durationSec", 0.0)),
        )
        spec_path.write_text(json.dumps(spec, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        updated += 1

    print(json.dumps({"ok": True, "updatedPackets": updated}))


def main() -> None:
    parser = argparse.ArgumentParser(description="PROPAGANDA Stage 1 Scene Packet Builder")
    sub = parser.add_subparsers(dest="command", required=True)

    p_ing = sub.add_parser("ingest", help="Segment chapter timeline into isolated scene packets")
    p_ing.add_argument("--timeline", required=True, help="Path to chXX_audio_timeline.json")
    p_ing.add_argument("--out-dir", required=True, help="Output directory for chapter packets")
    p_ing.add_argument("--chapter", default=None, help="Chapter ID override (e.g. CH01)")

    p_rat = sub.add_parser("apply-ratios", help="Apply sceneType activationRatio/cutRatio to scene packets")
    p_rat.add_argument("--packets-dir", required=True, help="Directory containing <SCENE_ID>/scene_spec.json")
    p_rat.add_argument("--catalog", required=True, help="Path to config/scene_types_catalog.json")

    args = parser.parse_args()
    if args.command == "ingest":
        cmd_ingest(args)
    elif args.command == "apply-ratios":
        cmd_apply_ratios(args)


if __name__ == "__main__":
    main()
