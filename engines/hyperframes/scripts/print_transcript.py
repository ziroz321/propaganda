import json
import sys

sys.stdout.reconfigure(encoding='utf-8')

with open("transcript.json", "r", encoding="utf-8") as f:
    data = json.load(f)

for i, seg in enumerate(data["segments"]):
    print(f"[{i}] {seg['start']}s -> {seg['end']}s : {seg['text']}")
    for w in seg.get("words", []):
        print(f"    {w['start']}s - {w['end']}s: {w['word']}")
