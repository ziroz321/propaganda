import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(r"C:\Users\moh15\propaganda")
PROJ = ROOT / "projects" / "ep_001_one_man_crisis"
PY = ROOT / "workers" / "python-media" / ".venv" / "Scripts" / "python.exe"
GEN_VO = ROOT / "workers" / "python-media" / "cli" / "generate_voiceover.py"
PROC_AUDIO = ROOT / "workers" / "python-media" / "cli" / "process_audio.py"


def main() -> int:
    json_file = Path(sys.argv[1])
    data = json.loads(json_file.read_text(encoding="utf-8-sig"))
    out_dir = PROJ / "audio" / "chapters"
    out_dir.mkdir(parents=True, exist_ok=True)

    for ch in data["chapters"]:
        cid = ch["chapterId"]
        slug = cid.lower()
        txt_path = out_dir / f"{slug}_vo.txt"
        raw_wav = out_dir / f"{slug}_vo_raw.wav"
        proc_wav = out_dir / f"{slug}_vo.wav"
        tl_json = out_dir / f"{slug}_audio_timeline.json"

        txt_path.write_text(ch["fullVoiceoverText"], encoding="utf-8")
        print(f"=== [{cid}] TTS GENERATE ===", flush=True)
        if not raw_wav.exists() or raw_wav.stat().st_size < 1000:
            subprocess.run(
                [
                    str(PY), str(GEN_VO),
                    "-i", str(txt_path),
                    "-o", str(raw_wav),
                    "--voice", "Charon",
                    "--max-chars", "820",
                    "--pause-ms", "420",
                ],
                check=True,
            )
        else:
            print(f"  [SKIP] {raw_wav.name} already exists", flush=True)

        print(f"=== [{cid}] PROCESS + GEMINI-TRANSCRIBE-1 ===", flush=True)
        subprocess.run(
            [
                str(PY), str(PROC_AUDIO),
                "--project-id", "ep_001_one_man_crisis",
                "--chapter-id", cid,
                "--input", str(raw_wav),
                "--processed-out", str(proc_wav),
                "--timeline-out", str(tl_json),
                "--mode", "automatic_tts",
                "--transcriber", "auto",
                "--language", "en-US",
            ],
            check=True,
        )
    print(f"ALL_DONE_FOR_{json_file.name}", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
