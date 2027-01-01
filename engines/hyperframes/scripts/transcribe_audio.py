import json
from faster_whisper import WhisperModel

audio_path = "assets/audio.mp3"

print("Loading model...")
model = WhisperModel("base", device="cpu", compute_type="float32")

print("Transcribing...")
segments, info = model.transcribe(audio_path, language="ar", word_timestamps=True)

print(f"Detected language: {info.language} with probability {info.language_probability:.2f}")

results = []
full_text = []

for segment in segments:
    seg_dict = {
        "start": round(segment.start, 2),
        "end": round(segment.end, 2),
        "text": segment.text.strip(),
        "words": []
    }
    full_text.append(segment.text.strip())
    if segment.words:
        for word in segment.words:
            seg_dict["words"].append({
                "word": word.word.strip(),
                "start": round(word.start, 2),
                "end": round(word.end, 2),
                "probability": round(word.probability, 2)
            })
    results.append(seg_dict)

with open("transcript.json", "w", encoding="utf-8") as f:
    json.dump({
        "language": info.language,
        "duration": info.duration,
        "full_text": " ".join(full_text),
        "segments": results
    }, f, ensure_ascii=False, indent=2)

print("Transcription complete! Saved to transcript.json")
