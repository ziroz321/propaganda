import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { StyleDnaSchema, type FormatProfile } from "@propaganda/schemas";
import type { PropagandaWorkflowEngine } from "./dag-runner.js";
import {
  deriveFormatProfileFromStyleDna,
  loadFormatProfile,
  loadProjectFormatProfile,
  writeProjectFormatProfile,
} from "./format-loader.js";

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
  params: {
    slug: string;
    topic: string;
    sourceUrl?: string;
    targetDurationMin?: number;
    targetDurationSec?: number;
    formatProfileId?: string;
    brandKitId?: string;
    language?: string;
    allowMusic?: boolean;
    referenceStyleDnaPath?: string;
  }
): { slug: string; projectDir: string; formatProfile: FormatProfile } {
  const slug = sanitizeSlug(params.slug);
  const projectDir = join(engine.repoRoot, "projects", slug);
  const dirs = [
    "source",
    "analysis",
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

  let profile: FormatProfile;
  if (params.referenceStyleDnaPath) {
    const dnaAbs = join(engine.repoRoot, params.referenceStyleDnaPath);
    if (!existsSync(dnaAbs)) {
      throw new Error(`Reference style-dna.json not found: ${dnaAbs}`);
    }
    const dna = StyleDnaSchema.parse(JSON.parse(readFileSync(dnaAbs, "utf8")));
    profile = deriveFormatProfileFromStyleDna(dna, {
      repoRoot: engine.repoRoot,
      profileId: `${slug}-ref`,
      language: params.language,
      allowMusicOverride: params.allowMusic,
      derivedFromStyleDnaPath: params.referenceStyleDnaPath,
    });
  } else {
    profile = loadFormatProfile(engine.repoRoot, params.formatProfileId ?? "reference-adaptive");
  }

  if (params.language) {
    profile = {
      ...profile,
      language: params.language,
      rtl: ["ar", "he", "fa", "ur", "ps"].includes(params.language.toLowerCase().split("-")[0]),
    };
  }
  if (params.brandKitId) {
    profile = { ...profile, brandKitId: params.brandKitId };
  }
  if (typeof params.allowMusic === "boolean") {
    profile = {
      ...profile,
      audioPolicy: { ...profile.audioPolicy, allowMusic: params.allowMusic },
    };
  }

  writeProjectFormatProfile(projectDir, profile);

  const durationSec =
    params.targetDurationSec ??
    (params.targetDurationMin ? Math.round(params.targetDurationMin * 60) : profile.targetDurationSec.default);

  const cfgPath = join(projectDir, "project-config.json");
  if (!existsSync(cfgPath)) {
    writeFileSync(
      cfgPath,
      JSON.stringify(
        {
          projectId: slug,
          topic: params.topic,
          formatProfileId: profile.profileId,
          brandKitId: profile.brandKitId,
          category: profile.category,
          sourceUrl: params.sourceUrl ?? null,
          referenceSource: params.referenceStyleDnaPath
            ? { styleDnaPath: params.referenceStyleDnaPath }
            : null,
          targetDurationMin: Number((durationSec / 60).toFixed(2)),
          targetDurationSec: durationSec,
          aspectRatio: profile.visualPolicy.aspectRatio,
          language: profile.language,
          rtl: profile.rtl,
          zeroMusic: !profile.audioPolicy.allowMusic,
          audioPolicy: profile.audioPolicy,
          presenterPolicy: profile.presenterPolicy,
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
  return { slug, projectDir, formatProfile: profile };
}

export async function runStage0StoryArchitect(
  engine: PropagandaWorkflowEngine,
  params: {
    slug: string;
    topic: string;
    targetDurationMin?: number;
    targetDurationSec?: number;
    chapterCount?: number;
    formatProfileId?: string;
    brandKitId?: string;
    language?: string;
    allowMusic?: boolean;
    referenceStyleDnaPath?: string;
  }
): Promise<Stage0Blueprint> {
  const { slug, projectDir, formatProfile } = createProjectScaffold(engine, params);
  engine.emit("event", {
    type: "stage0_story",
    ts: new Date().toISOString(),
    slug,
    topic: params.topic,
    formatProfileId: formatProfile.profileId,
    category: formatProfile.category,
  });

  const totalSec =
    params.targetDurationSec ??
    (params.targetDurationMin ? Math.round(params.targetDurationMin * 60) : formatProfile.targetDurationSec.default);
  const chapterCount =
    params.chapterCount ??
    (totalSec <= 90 ? 1 : Math.max(3, Math.min(7, Math.round(totalSec / 150))));

  const res = await engine.router.callStructured({
    tier: "tier2_scene_workers",
    taskName: `stage0_story_${slug}`,
    schema: Stage0BlueprintSchema,
    messages: [
      {
        role: "system",
        content: formatProfile.prompts.storySystemPrompt,
      },
      {
        role: "user",
        content: JSON.stringify({
          slug,
          topic: params.topic,
          language: formatProfile.language,
          category: formatProfile.category,
          aspectRatio: formatProfile.visualPolicy.aspectRatio,
          targetDurationSec: totalSec,
          chapterCount,
          pacingProfile: formatProfile.pacingProfile,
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
  const formatProfile = loadProjectFormatProfile(engine.repoRoot, params.slug);
  const blueprint = JSON.parse(readFileSync(bpPath, "utf8")) as Stage0Blueprint;
  const chKey = params.chapterId.toUpperCase();
  const chapterMeta =
    blueprint.chapters.find((c) => c.chapterId.toUpperCase() === chKey) ?? blueprint.chapters[0];

  engine.emit("event", {
    type: "stage0_script",
    ts: new Date().toISOString(),
    slug: params.slug,
    chapterId: chKey,
    formatProfileId: formatProfile.profileId,
  });

  const res = await engine.router.callStructured({
    tier: "tier2_scene_workers",
    taskName: `stage0_script_${params.slug}_${chKey}`,
    schema: Stage0ChapterScriptSchema,
    messages: [
      {
        role: "system",
        content: formatProfile.prompts.scriptSystemPrompt,
      },
      {
        role: "user",
        content: JSON.stringify({
          episodeTitle: blueprint.title,
          angle: blueprint.angle,
          language: formatProfile.language,
          category: formatProfile.category,
          pacingProfile: formatProfile.pacingProfile,
          chapter: chapterMeta,
          targetWords: Math.round((chapterMeta.targetDurationSec / 60) * formatProfile.wpmRange.default),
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
  params: { slug: string; chapterId: string; voice?: string; language?: string }
): { rawWav: string; processedWav: string; masterWav: string; timelinePath: string } {
  const chLower = params.chapterId.toLowerCase();
  const chUpper = params.chapterId.toUpperCase();
  const projectDir = join(engine.repoRoot, "projects", params.slug);
  const formatProfile = loadProjectFormatProfile(engine.repoRoot, params.slug);
  const voTxt = join(projectDir, "audio", "chapters", `${chLower}_vo.txt`);
  const rawWav = join(projectDir, "audio", "chapters", `${chLower}_vo_raw.wav`);
  const processedWav = join(projectDir, "audio", "chapters", `${chLower}_vo.wav`);
  const timelinePath = join(projectDir, "audio", "chapters", `${chLower}_audio_timeline.json`);
  const masterWav = join(projectDir, "audio", "sfx", `${chLower}_master.wav`);

  if (!existsSync(voTxt)) {
    throw new Error(`Chapter VO script not found: ${voTxt}`);
  }

  const pyExe = join(engine.repoRoot, "workers/python-media/.venv/Scripts/python.exe");
  const voice = params.voice ?? formatProfile.audioPolicy.defaultVoice;
  const language = params.language ?? (formatProfile.language === "en" ? "en-US" : formatProfile.language);
  const targetLufs = formatProfile.audioPolicy.targetLufs;
  const truePeak = formatProfile.audioPolicy.truePeakDbtp;

  // 1. Gemini TTS (NEVER pass --style for gemini-3.8-flash-tts!)
  engine.emit("event", { type: "stage0_voiceover", ts: new Date().toISOString(), slug: params.slug, chapterId: chUpper, voice, language });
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

  // 2. Silence processing + word-level TimeScript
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
      language,
      "--trim-dead-air",
    ],
    { cwd: engine.repoRoot, encoding: "utf8", maxBuffer: 10 * 1024 * 1024 }
  );

  // 3. Loudness normalize using active formatProfile audioPolicy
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
      `loudnorm=I=${targetLufs}:TP=${truePeak}:LRA=11`,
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
