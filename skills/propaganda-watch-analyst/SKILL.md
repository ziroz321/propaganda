---
name: propaganda-watch-analyst
description: >
  Multimodal Watch Skill and Reference Evidence Analyst for PROPAGANDA. Inspects deterministic
  reference-video extractions (speaker-diarized transcript, isolated non-narrator audio evidence
  clips, deictic-cue keyframes, RapidOCR document frames, and contact sheets) to identify real
  speakers, resolve visual references that cannot be understood from audio alone, classify reusable
  documents/clips, and output `analysis/evidence-catalog.json` (EvidenceCatalogSchema) plus
  `analysis/watch-report.md` for Story, Script, and Asset teams.
---

# PROPAGANDA — Watch Analyst & Evidence Extraction Skill

> **Channel Language:** English (`en`)  
> **Architecture Reference:** `docs/architecture-and-stack.md` (§2 `Core Analysis Agent (Watch Skill + Unified JSONs)` & §5 `Video Analysis Tools`)  
> **Schema Contract:** `packages/schemas/json-schemas/evidence-catalog.schema.json` (`EvidenceCatalogSchema`)

## 1. Role & Purpose

Audio transcripts alone miss two critical investigative layers in reference videos:
1. **Who is speaking:** A secondary voice (CEO interview, leaked call, news anchor, victim testimony) is not narrator prose — it is a **reusable audio/video evidence clip**.
2. **What is on screen when the narrator points to it:** Phrases like *"look at this"*, *"as you can see here"*, *"this email"*, *"this chart"*, or *"watch what happens"* refer to visual proof that cannot be inferred from audio alone, alongside on-screen documents (articles, filings, tweets, headlines, charts) that can be reused or recreated in PROPAGANDA's `Cardless Cinema` style.

You bridge deterministic Python extraction (`analyze_reference.py` / `extract_evidence.py`) with **targeted multimodal visual inspection** so downstream teams (`story-architect`, `scriptwriter`, `asset-director`) receive verified, timestamped, provenance-tracked evidence without wasting tokens scanning every frame of the video.

---

## 2. Required Inputs (Run Deterministic Worker First)

Before watching any frames, ensure the Python media worker has extracted the raw evidence bundle:

```powershell
workers\python-media\.venv\Scripts\python.exe workers\python-media\cli\analyze_reference.py `
  --input "<video_or_youtube_url>" `
  --out-dir "projects/<project_id>/analysis" `
  --project-id "<project_id>" `
  --transcribe --diarize --extract-cues --ocr
```

Or, if `transcript.json` and `scenes.json` already exist, run the evidence extractor directly:

```powershell
workers\python-media\.venv\Scripts\python.exe workers\python-media\cli\extract_evidence.py `
  --video "projects/<project_id>/source/reference.mp4" `
  --analysis-dir "projects/<project_id>/analysis" `
  --project-id "<project_id>" `
  --diarize --extract-cues --ocr
```

**Expected Files in `projects/<project_id>/analysis/`:**
- `transcript.json` — word-level transcript enriched with `speakerId` (`SPEAKER_00`, `SPEAKER_01`, ...) and `speakerRole` (`narrator` | `guest_evidence` | `archive_clip` | `unknown`).
- `scenes.json` & `style-dna.json` — shot boundaries, pacing, palette.
- `contact_sheets/reference-sheet.jpg` — 4×4 global visual overview.
- `evidence/evidence-catalog.json` — machine-extracted draft catalog (`verificationStatus: "extracted"`).
- `evidence/audio/` — isolated WAV clips of non-narrator speakers (`AUD_EV_001.wav`, ...).
- `evidence/frames/` — targeted high-res PNG frames extracted around deictic/visual-reference phrases (`CUE_001_*.png`, ...).
- `evidence/documents/` — RapidOCR-detected text-rich document/headline/chart frames (`DOC_001.png`, ...).

---

## 3. Targeted 4-Pass Watch Protocol

Always inspect images directly using `read_file` on the extracted PNG/JPG paths. Never guess what a frame shows from OCR or transcript alone.

### Pass 1 — Global Visual Grammar (`contact_sheets/reference-sheet.jpg`)
- Inspect the 4×4 contact sheet.
- Note recurring documentary grammar (typography treatment, document highlight style, archival framing, transitions) and append concrete observations to `analysis/visual-rules.md`.

### Pass 2 — Speaker Identification & Audio Evidence Triage (`evidence/audio/`)
- Review `speakers` and `audioEvidence` in `evidence-catalog.json`.
- For each non-narrator clip (`speakerRole !== "narrator"`):
  1. Check the overlapping frame(s) or cue frame to see who is speaking (lower-third, news chyron, studio setting, phone-call waveform).
  2. Populate `speakerLabel` (e.g., `"CEO Interview — CNBC"`, `"News Anchor — BBC"`, `"Customer Voicemail"`) and `contextSummary`.
  3. Assign `reusePolicy`:
     - `reuse_raw` — authentic public statement / archival clip suitable for direct playback as primary evidence.
     - `quote_only` — keep the verified quote text for narration/on-screen typography without reusing raw audio.
     - `reference_only` — background context only (e.g., sponsor read, unrelated commentary).
  4. Set `verificationStatus: "watch_verified"`.

### Pass 3 — Deictic Visual Reference Resolution (`evidence/frames/`)
- For each item in `deicticCues` (phrases like *"look at this"*, *"as you can see"*, *"in this email"*, *"this chart"*):
  1. Open `primaryFramePath` (and sibling `framePaths` if the visual reveal lands 1–2 seconds after the phrase) via `read_file`.
  2. Write a concrete, factual `visualDescription` explaining **exactly what is on screen** (entity names, numbers, chart direction, highlighted sentence, UI state, or physical action).
  3. Update `primaryFramePath` to the clearest frame of the reveal.
  4. Assign `reusePolicy` and set `verificationStatus: "watch_verified"`.

### Pass 4 — On-Screen Document & Artifact Triage (`evidence/documents/`)
- Inspect the highest-value document frames in `evidence/documents/` via `read_file`.
- For each confirmed document:
  1. Verify `category`: `document` | `social_post` | `chart_data` | `news_headline` | `interview_clip` | `screenshot_ui` | `other`.
  2. Write a clean `titleOrSummary` correcting any OCR noise and capturing key dates, figures, and source publication.
  3. Decide `reusePolicy`:
     - `reuse_raw` — clean public-record screenshot or archival still usable directly.
     - `recreate_in_brand_style` — **(Default for charts, tweets, emails, and articles)** extract the exact verified facts/quotes and recreate cleanly in PROPAGANDA's **Cardless Cinema** dark-noir style (zero messy third-party watermarks or mismatched UI chrome).
     - `reference_only` — fact-checking / research context only.
  4. Set `verificationStatus: "watch_verified"`.

---

## 4. Outputs & Quality Gate

1. **`analysis/evidence/evidence-catalog.json`** — updated in place, conforming to `EvidenceCatalogSchema` (`packages/schemas/json-schemas/evidence-catalog.schema.json`).
2. **`analysis/watch-report.md`** — concise, human-readable investigative brief containing:
   - **Speaker Roster & Audio Evidence Table** (`evidenceId`, speaker identity, timestamp, duration, quote excerpt, `reusePolicy`, file path).
   - **Resolved Visual References (Deictic Cues)** (`cueId`, timestamp, phrase spoken → exact visual shown on screen).
   - **On-Screen Documents & Data Inventory** (`docId`, timestamp, category, verified summary/numbers, `reusePolicy`, file path).
   - **Recommended Reuse Map** for `propaganda-story-architect`, `propaganda-scriptwriter`, and `propaganda-asset-director`.

---

## 5. Downstream Handoffs

- **To `propaganda-story-architect`:** Pass `analysis/watch-report.md` and `analysis/evidence/evidence-catalog.json` so the narrative spine is anchored in real, verified audio/visual proof rather than transcript summaries alone.
- **To `propaganda-scriptwriter`:** Reference `evidenceId` and `docId` directly in `requiredAssets` and narration notes whenever quoting an archival speaker or citing an on-screen document.
- **To `propaganda-asset-director`:** Any item marked `reuse_raw` enters `assets/assets.json` at **Tier 2** with `sourceProvider: "reference_extract"`, preserving its exact `localPath` and provenance note. Items marked `recreate_in_brand_style` route to bespoke HyperFrames/Remotion data-driven visuals.
