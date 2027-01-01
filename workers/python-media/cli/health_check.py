"""Health check for PROPAGANDA Python media worker environment."""
from __future__ import annotations

import importlib
import importlib.metadata
import json
import shutil
import sys


def main() -> int:
    modules = [
        ("cv2", "opencv-python"),
        ("scenedetect", "scenedetect"),
        ("yt_dlp", "yt-dlp"),
        ("faster_whisper", "faster-whisper"),
        ("vcsi", "vcsi"),
        ("PIL", "pillow"),
        ("numpy", "numpy"),
        ("jsonschema", "jsonschema"),
    ]
    binaries = ["ffmpeg", "ffprobe", "node", "curl"]

    report: dict[str, object] = {
        "python": sys.version.split()[0],
        "executable": sys.executable,
        "modules": {},
        "binaries": {},
    }

    all_ok = True
    for mod, pkg in modules:
        try:
            importlib.import_module(mod)
            try:
                ver = importlib.metadata.version(pkg)
            except importlib.metadata.PackageNotFoundError:
                ver = "installed"
            report["modules"][pkg] = {"ok": True, "version": str(ver)}  # type: ignore[index]
        except Exception as exc:
            all_ok = False
            report["modules"][pkg] = {"ok": False, "error": str(exc)}  # type: ignore[index]

    for b in binaries:
        path = shutil.which(b)
        ok = path is not None
        if not ok:
            all_ok = False
        report["binaries"][b] = {"ok": ok, "path": path}  # type: ignore[index]

    report["all_ok"] = all_ok
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0 if all_ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
