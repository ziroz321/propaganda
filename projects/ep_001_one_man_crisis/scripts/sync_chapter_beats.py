"""
Map every scene in script.json onto exact audio-locked millisecond timestamps
from each chapter's `gemini-transcribe-1` word-level `audio_timeline.json`.
Outputs `timeline/chapter_beats.json` with exact startSec / endSec / durationSec
for every scene + exact A-Roll gesture chain assignments (zero repeat!).
"""
import json
import re
from pathlib import Path

PROJ = Path(r"C:\Users\moh15\propaganda\projects\ep_001_one_man_crisis")
SCRIPT = json.loads((PROJ / "script" / "script.json").read_text(encoding="utf-8-sig"))

# 14 unique animated A-Roll gestures (SIT_03..16.webm) cycled with zero adjacent repeat
SIT_GESTURES = [f"SIT_{i:02d}.webm" for i in range(3, 17)]
STAND_POSES = [f"STAND_{i:02d}.png" for i in range(2, 11)]


def norm_words(text: str) -> list[str]:
    return re.findall(r"[a-z0-9']+", text.lower())


def align_chapter(ch: dict, tl_path: Path, gesture_cursor: int) -> tuple[dict, int]:
    tl = json.loads(tl_path.read_text(encoding="utf-8-sig"))
    ch_tl = tl["chapters"][0]
    total_ms = ch_tl["actualDurationMs"]
    all_words = []
    for seg in ch_tl.get("segments", []):
        for w in seg.get("words", []):
            nw = norm_words(w["word"])
            if nw:
                all_words.append({
                    "tok": nw[0],
                    "raw": w["word"],
                    "startMs": w["startMs"],
                    "endMs": w["endMs"],
                })

    scenes = ch["scenes"]
    total_script_words = sum(max(1, len(norm_words(s["voiceoverText"]))) for s in scenes)
    n_tw = len(all_words)

    aligned_scenes = []
    word_pos = 0
    for idx, sc in enumerate(scenes):
        sc_toks = norm_words(sc["voiceoverText"])
        est_len = max(1, round(len(sc_toks) / max(1, total_script_words) * n_tw))

        if idx == 0:
            start_ms = 0
        else:
            start_ms = aligned_scenes[-1]["endMs"]

        if idx == len(scenes) - 1:
            end_ms = total_ms
            next_pos = n_tw
        else:
            # Anchor end near expected word_pos + est_len by matching the next scene's opening 2-3 words
            next_toks = norm_words(scenes[idx + 1]["voiceoverText"])[:3]
            target_idx = min(n_tw - 1, word_pos + est_len)
            best_idx = target_idx
            if next_toks and n_tw > 5:
                search_lo = max(word_pos + 3, target_idx - 22)
                search_hi = min(n_tw - 2, target_idx + 22)
                best_score = -1
                for k in range(search_lo, search_hi + 1):
                    score = 0
                    for j, nt in enumerate(next_toks):
                        if k + j < n_tw and all_words[k + j]["tok"] == nt:
                            score += 3 - j
                    if score > best_score:
                        best_score = score
                        best_idx = k
                if best_score < 2:
                    best_idx = target_idx
            end_ms = all_words[best_idx]["startMs"] if best_idx < n_tw else total_ms
            # Safety clamp so every scene has >= 3.5s
            end_ms = max(start_ms + 3500, min(total_ms - 2500 * (len(scenes) - 1 - idx), end_ms))
            next_pos = best_idx

        word_pos = next_pos
        dur_sec = round((end_ms - start_ms) / 1000.0, 3)

        # Assign unique zero-repeat A-Roll gesture chain for every a_roll scene
        gesture_chain = []
        if sc.get("shotType") == "a_roll" or sc.get("rollType") == "a_roll":
            n_clips = max(2, int(dur_sec // 2.8) + 1)
            for _ in range(n_clips):
                gesture_chain.append(SIT_GESTURES[gesture_cursor % len(SIT_GESTURES)])
                gesture_cursor += 1

        aligned_scenes.append({
            "sceneId": sc["sceneId"],
            "order": sc["order"],
            "shotType": sc.get("shotType", "video"),
            "rollType": sc.get("rollType", "b_roll"),
            "pacingMode": sc.get("pacingMode", "investigative_flow"),
            "aRollPoseId": sc.get("aRollPoseId"),
            "gestureChain": gesture_chain,
            "headline": sc.get("onScreenHeadline", ""),
            "visualDescription": sc.get("visualDescription", ""),
            "voiceoverText": sc.get("voiceoverText", ""),
            "sfxCues": sc.get("sfxCues", []),
            "startMs": start_ms,
            "endMs": end_ms,
            "startSec": round(start_ms / 1000.0, 3),
            "endSec": round(end_ms / 1000.0, 3),
            "durationSec": dur_sec,
        })

    return {
        "chapterId": ch["chapterId"],
        "title": ch["title"],
        "actualDurationMs": total_ms,
        "durationSec": round(total_ms / 1000.0, 3),
        "audioPath": f"audio/chapters/{ch['chapterId'].lower()}_vo.wav",
        "timelinePath": f"audio/chapters/{ch['chapterId'].lower()}_audio_timeline.json",
        "scenes": aligned_scenes,
    }, gesture_cursor


def main() -> int:
    out_chapters = []
    gesture_cursor = 0
    for ch in SCRIPT["chapters"]:
        cid = ch["chapterId"].lower()
        tl_path = PROJ / "audio" / "chapters" / f"{cid}_audio_timeline.json"
        if not tl_path.exists():
            continue
        aligned, gesture_cursor = align_chapter(ch, tl_path, gesture_cursor)
        out_chapters.append(aligned)

    out_path = PROJ / "timeline" / "chapter_beats.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps({
        "projectId": "ep_001_one_man_crisis",
        "chaptersReady": len(out_chapters),
        "totalDurationSec": round(sum(c["durationSec"] for c in out_chapters), 2),
        "chapters": out_chapters,
    }, indent=2), encoding="utf-8")
    print(f"SYNCED_BEATS ready={len(out_chapters)}/7 total_sec={round(sum(c['durationSec'] for c in out_chapters), 2)}")
    for c in out_chapters:
        print(f"  {c['chapterId']} ({c['title']}): {c['durationSec']:.2f}s | {len(c['scenes'])} scenes")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
