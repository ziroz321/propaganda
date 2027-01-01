import datetime as dt
import json
from pathlib import Path

PROJ = Path(r"C:\Users\moh15\propaganda\projects\ep_001_one_man_crisis")
c14 = json.loads((PROJ / "script" / "chapters_1_4.json").read_text(encoding="utf-8-sig"))["chapters"]
c57 = json.loads((PROJ / "script" / "chapters_5_7.json").read_text(encoding="utf-8-sig"))["chapters"]
all_chapters = c14 + c57

script_doc = {
    "projectId": "ep_001_one_man_crisis",
    "chapters": all_chapters,
    "status": "approved",
    "meta": {
        "schemaVersion": "1.0.0",
        "version": 1,
        "parentVersion": None,
        "updatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
        "updatedBy": "propaganda-scriptwriter",
    },
}
(PROJ / "script" / "script.json").write_text(json.dumps(script_doc, ensure_ascii=False, indent=2), encoding="utf-8")

lines = [
    "# PROPAGANDA Episode 01 — Audio/Visual Script Table",
    "",
    "**Title:** How One Man Can Trigger a Global Financial Crisis  ",
    "**Total Chapters:** 7 | **Total Scenes:** " + str(sum(len(c["scenes"]) for c in all_chapters)) + "  ",
    "**Total Spoken Words:** " + str(sum(len(c["fullVoiceoverText"].split()) for c in all_chapters)),
    "",
]
for ch in all_chapters:
    wc = len(ch["fullVoiceoverText"].split())
    lines.append(f"## {ch['chapterId']}: {ch['title']} ({wc} words)")
    lines.append("| Scene | Weight | Type / A-Roll | Mode | Headline | Est. s | Voiceover Excerpt |")
    lines.append("| :--- | :---: | :--- | :--- | :--- | :---: | :--- |")
    for sc in ch["scenes"]:
        w = sc.get("semanticWeight", "main")
        st = sc.get("shotType", "video")
        if sc.get("aRollPoseId"):
            st += f" ({sc['aRollPoseId']})"
        hl = sc.get("onScreenHeadline", "")
        est = round(sc.get("estimatedDurationMs", 0) / 1000.0, 1)
        vo = sc["voiceoverText"].replace("\n", " ").replace("|", "/")[:110] + "..."
        lines.append(f"| {sc['sceneId']} | {w} | {st} | {sc.get('pacingMode','')} | {hl} | {est}s | {vo} |")
    lines.append("")

(PROJ / "script" / "script-av-table.md").write_text("\n".join(lines), encoding="utf-8")
print(f"MERGED_SCRIPT_OK chapters={len(all_chapters)} words={sum(len(c['fullVoiceoverText'].split()) for c in all_chapters)}")
