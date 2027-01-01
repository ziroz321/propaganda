import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import type { PropagandaWorkflowEngine } from "./dag-runner.js";

export const Stage0BlueprintSchema = z.object({
  title: z.string().min(3),
  slug: z.string().min(2),
  angle: z.string().min(5),
  hookPremise: z.string().min(5),
  chapters: z
    .array(
      z.object({
        chapterId: z.string().min(2),
        title: z.string().min(2),
        goal: z.string().min(5),
        targetDurationSec: z.number().int().min(30).max(600).default(120),
        keyFacts: z.array(z.string()).default([]),
      })
    )
    .min(1),
});

export type Stage0Blueprint = z.infer<typeof Stage0BlueprintSchema>;

export const Stage0ChapterScriptSchema = z.object({
  chapterId: z.string().min(2),
  title: z.string().min(2),
  narrationParagraphs: z.array(z.string().min(10)).min(2),
  verifiedFactsUsed: z.array(z.string()).default([]),
});

export type Stage0ChapterScript = z.infer<typeof Stage0ChapterScriptSchema>;

export function sanitizeSlug(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48) || `ep_${Date.now()}`;
}

export function createProjectScaffold(
  engine: PropagandaWorkflowEngine,
  params: { slug: string; topic: string; sourceUrl?: string; targetDurationMin?: number }
): { slug: string; projectDir: string } {
  const slug = sanitizeSlug(params.slug);
  const projectDir = join(engine.repoRoot, "projects", slug);
  const dirs = [
    "source",
    "research",
    "story",
    "script",
    "assets",
    "audio/chapters",
    "audio/sfx",
    "packets",
    "scenes",
    "renders",
    "output",
  ];
  for (const d of dirs) {
    mkdirSync(join(projectDir, d), { recursive: true });
  }

  const cfgPath = join(projectDir, "project-config.json");
  if (!existsSync(cfgPath)) {
    writeFileSync(
      cfgPath,
      JSON.stringify(
        {
          projectId: slug,
          topic: params.topic,
          sourceUrl: params.sourceUrl ?? null,
          targetDurationMin: params.targetDurationMin ?? 10,
          language: "en",
          zeroMusic: true,
          createdAt: new Date().toISOString(),
        },
        null,
        2
      ) + "\n",
      "utf8"
    );
  }

  engine.db.upsertProject({
    id: slug,
    slug,
    rootPath: projectDir,
    stage: "stage0_scaffold",
  });
  return { slug, projectDir };
}

export async function runStage0StoryArchitect(
  engine: PropagandaWorkflowEngine,
  params: { slug: string; topic: string; targetDurationMin?: number; chapterCount?: number }
): Promise<Stage0Blueprint> {
  const { slug, projectDir } = createProjectScaffold(engine, params);
  engine.emit("event", { type: "stage0_story", ts: new Date().toISOString(), slug, topic: params.topic });

  const chapterCount = params.chapterCount ?? Math.max(3, Math.min(7, Math.round((params.targetDurationMin ?? 10) / 2.5)));
  const res = await engine.router.callStructured({
    tier: "tier2_scene_workers",
    taskName: `stage0_story_${slug}`,
    schema: Stage0BlueprintSchema,
    messages: [
      {
        role: "system",
        content:
          "You are PROPAGANDA Story Architect. Design a gripping English investigative documentary Story Blueprint (finance, corporations, power, collapses) with a high-stakes Hook (CH01) and escalating chapters. Use real, verifiable historical facts only. Return strict JSON.",
      },
      {
        role: "user",
        content: JSON.stringify({
          slug,
          topic: params.topic,
          targetDurationMin: params.targetDurationMin ?? 10,
          chapterCount,
        }),
      },
    ],
  });

  const blueprintPath = join(projectDir, "story", "story-blueprint.json");
  writeFileSync(blueprintPath, JSON.stringify(res.data, null, 2) + "\n", "utf8");
  engine.db.upsertProject({ id: slug, slug, rootPath: projectDir, stage: "stage0_story_done" });
  return res.data;
}

export async function runStage0Scriptwriter(
  engine: PropagandaWorkflowEngine,
  params: { slug: string; chapterId: string }
): Promise<{ voTextPath: string; script: Stage0ChapterScript }> {
  const projectDir = join(engine.repoRoot, "projects", params.slug);
  const bpPath = join(projectDir, "story", "story-blueprint.json");
  if (!existsSync(bpPath)) {
    throw new Error(`Story blueprint not found: ${bpPath}`);
  }
  const blueprint = JSON.parse(readFileSync(bpPath, "utf8")) as Stage0Blueprint;
  const chKey = params.chapterId.toUpperCase();
  const chapterMeta =
    blueprint.chapters.find((c) => c.chapterId.toUpperCase() === chKey) ?? blueprint.chapters[0];

  engine.emit("event", { type: "stage0_script", ts: new Date().toISOString(), slug: params.slug, chapterId: chKey });

  const res = await engine.router.callStructured({
    tier: "tier2_scene_workers",
    taskName: `stage0_script_${params.slug}_${chKey}`,
    schema: Stage0ChapterScriptSchema,
    messages: [
      {
        role: "system",
        content:
          "You are PROPAGANDA Documentary Scriptwriter. Write punchy, spoken English investigative narration for this chapter. Short cinematic sentences, concrete verified numbers/dates/entities, zero stage directions or brackets inside narrationParagraphs (pure spoken voiceover text). Return strict JSON.",
      },
      {
        role: "user",
        content: JSON.stringify({
          episodeTitle: blueprint.title,
          angle: blueprint.angle,
          chapter: chapterMeta,
          targetWords: Math.round((chapterMeta.targetDurationSec / 60) * 145),
        }),
      },
    ],
  });

  const scriptJsonPath = join(projectDir, "script", `${chKey.toLowerCase()}_script.json`);
  writeFileSync(scriptJsonPath, JSON.stringify(res.data, null, 2) + "\n", "utf8");

  const voTextPath = join(projectDir, "audio", "chapters", `${chKey.toLowerCase()}_vo.txt`);
  const voText = res.data.narrationParagraphs.join("\n\n") + "\n";
  writeFileSync(voTextPath, voText, "utf8");

  return { voTextPath, script: res.data };
}

export function runStage0VoiceoverAndTimeScript(
  engine: PropagandaWorkflowEngine,
  params: { slug: string; chapterId: string; voice?: string }
): { rawWav: string; processedWav: string; masterWav: string; timelinePath: string } {
  const chLower = params.chapterId.toLowerCase();
  const chUpper = params.chapterId.toUpperCase();
  const projectDir = join(engine.repoRoot, "projects", params.slug);
  const voTxt = join(projectDir, "audio", "chapters", `${chLower}_vo.txt`);
  const rawWav = join(projectDir, "audio", "chapters", `${chLower}_vo_raw.wav`);
  const processedWav = join(projectDir, "audio", "chapters", `${chLower}_vo.wav`);
  const timelinePath = join(projectDir, "audio", "chapters", `${chLower}_audio_timeline.json`);
  const masterWav = join(projectDir, "audio", "sfx", `${chLower}_master.wav`);

  if (!existsSync(voTxt)) {
    throw new Error(`Chapter VO script not found: ${voTxt}`);
  }

  const pyExe = join(engine.repoRoot, "workers/python-media/.venv/Scripts/python.exe");
  const voice = params.voice ?? "Charon";

  // 1. Gemini TTS (NEVER pass --style for gemini-3.8-flash-tts!)
  engine.emit("event", { type: "stage0_voiceover", ts: new Date().toISOString(), slug: params.slug, chapterId: chUpper, voice });
  execFileSync(
    pyExe,
    [
      join(engine.repoRoot, "workers/python-media/cli/generate_voiceover.py"),
      "-i",
      voTxt,
      "-o",
      rawWav,
      "--voice",
      voice,
    ],
    { cwd: engine.repoRoot, encoding: "utf8", maxBuffer: 10 * 1024 * 1024 }
  );

  // 2. Silence processing + gemini-transcribe-1 word-level TimeScript
  engine.emit("event", { type: "stage0_timescript", ts: new Date().toISOString(), slug: params.slug, chapterId: chUpper });
  execFileSync(
    pyExe,
    [
      join(engine.repoRoot, "workers/python-media/cli/process_audio.py"),
      "--project-id",
      params.slug,
      "--chapter-id",
      chUpper,
      "--input",
      rawWav,
      "--processed-out",
      processedWav,
      "--timeline-out",
      timelinePath,
      "--mode",
      "automatic_tts",
      "--transcriber",
      "auto",
      "--language",
      "en-US",
      "--trim-dead-air",
    ],
    { cwd: engine.repoRoot, encoding: "utf8", maxBuffer: 10 * 1024 * 1024 }
  );

  // 3. Loudness normalize (-14 LUFS / -1.5 dBTP, zero_music: true) into master WAV
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-i",
      processedWav,
      "-af",
      "loudnorm=I=-14:TP=-1.5:LRA=11",
      "-ar",
      "48000",
      "-ac",
      "2",
      masterWav,
    ],
    { cwd: engine.repoRoot }
  );

  engine.emit("event", { type: "stage0_complete", ts: new Date().toISOString(), slug: params.slug, chapterId: chUpper, timelinePath });
  return { rawWav, processedWav, masterWav, timelinePath };
}
