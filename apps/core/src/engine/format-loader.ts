import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  BrandKitConfigSchema,
  FormatProfileSchema,
  StyleDnaSchema,
  type AspectRatio,
  type BrandKitConfig,
  type FormatProfile,
  type StyleDna,
} from "@propaganda/schemas";

const RTL_LANGS = new Set(["ar", "he", "fa", "ur", "ps"]);

export function getFormatsDir(repoRoot: string): string {
  return join(repoRoot, "config", "formats");
}

export function getBrandKitsDir(repoRoot: string): string {
  return join(repoRoot, "config", "brand_kits");
}

export function listFormatProfiles(repoRoot: string): FormatProfile[] {
  const dir = getFormatsDir(repoRoot);
  if (!existsSync(dir)) return [];
  const files = readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
  return files.map((file) => {
    const raw = JSON.parse(readFileSync(join(dir, file), "utf8"));
    return FormatProfileSchema.parse(raw);
  });
}

export function listBrandKits(repoRoot: string): BrandKitConfig[] {
  const dir = getBrandKitsDir(repoRoot);
  if (!existsSync(dir)) return [];
  const files = readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
  return files.map((file) => {
    const raw = JSON.parse(readFileSync(join(dir, file), "utf8"));
    return BrandKitConfigSchema.parse(raw);
  });
}

export function loadFormatProfile(repoRoot: string, profileId: string): FormatProfile {
  const target = join(getFormatsDir(repoRoot), `${profileId}.json`);
  if (!existsSync(target)) {
    const fallback = join(getFormatsDir(repoRoot), "reference-adaptive.json");
    if (existsSync(fallback)) {
      return FormatProfileSchema.parse(JSON.parse(readFileSync(fallback, "utf8")));
    }
    throw new Error(`Format profile not found: ${profileId}`);
  }
  return FormatProfileSchema.parse(JSON.parse(readFileSync(target, "utf8")));
}

export function loadProjectFormatProfile(repoRoot: string, projectSlug: string): FormatProfile {
  const projectDir = join(repoRoot, "projects", projectSlug);
  const directPath = join(projectDir, "format-profile.json");
  if (existsSync(directPath)) {
    return FormatProfileSchema.parse(JSON.parse(readFileSync(directPath, "utf8")));
  }
  const cfgPath = join(projectDir, "project-config.json");
  if (existsSync(cfgPath)) {
    const cfg = JSON.parse(readFileSync(cfgPath, "utf8")) as {
      formatProfileId?: string;
      referenceSource?: { styleDnaPath?: string };
    };
    if (cfg.referenceSource?.styleDnaPath) {
      const dnaAbs = join(repoRoot, cfg.referenceSource.styleDnaPath);
      if (existsSync(dnaAbs)) {
        const dna = StyleDnaSchema.parse(JSON.parse(readFileSync(dnaAbs, "utf8")));
        return deriveFormatProfileFromStyleDna(dna, {
          repoRoot,
          derivedFromStyleDnaPath: cfg.referenceSource.styleDnaPath,
        });
      }
    }
    if (cfg.formatProfileId) {
      return loadFormatProfile(repoRoot, cfg.formatProfileId);
    }
  }
  // Legacy projects without formatProfileId default to classic investigative-doc
  return loadFormatProfile(repoRoot, "investigative-doc");
}

function inferAspectRatio(width: number, height: number): AspectRatio {
  const ratio = width / height;
  if (ratio < 0.72) return "9:16";
  if (ratio < 0.92) return "4:5";
  if (ratio <= 1.15) return "1:1";
  return "16:9";
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Derive a complete, validated FormatProfile from ANY reference video's style-dna.json.
 * This lets PROPAGANDA produce any video genre (Shorts, Ads, Explainers, Docs, Stories, Tutorials)
 * starting directly from a reference video.
 */
export function deriveFormatProfileFromStyleDna(
  styleDna: StyleDna,
  opts?: {
    repoRoot?: string;
    profileId?: string;
    label?: string;
    language?: string;
    derivedFromStyleDnaPath?: string;
    allowMusicOverride?: boolean;
    presenterModeOverride?: FormatProfile["presenterPolicy"]["mode"];
  }
): FormatProfile {
  const base = opts?.repoRoot
    ? loadFormatProfile(opts.repoRoot, "reference-adaptive")
    : undefined;

  const detected = styleDna.detectedFormat;
  const aspectRatio: AspectRatio =
    detected?.suggestedAspectRatio ??
    inferAspectRatio(styleDna.referenceSource.width, styleDna.referenceSource.height);

  const dur = styleDna.referenceSource.durationSec;
  const cpm = styleDna.pacing.cutsPerMinute;

  const inferredCategory: FormatProfile["category"] =
    detected?.suggestedCategory ??
    (aspectRatio === "9:16" && dur <= 120
      ? "short_vertical"
      : dur <= 120 && cpm >= 18
        ? "commercial_ad"
        : "reference_custom");

  const pacingProfile: FormatProfile["pacingProfile"] =
    cpm >= 26
      ? "ultra_fast"
      : cpm >= 16
        ? "fast_dynamic"
        : cpm >= 8
          ? "balanced"
          : cpm >= 4
            ? "steady_educational"
            : "slow_cinematic";

  const minBeat = clamp(Number(styleDna.rules.recommendedBeatRangeSec[0].toFixed(2)), 0.8, 8);
  const maxBeat = clamp(
    Number(Math.max(minBeat + 0.5, styleDna.rules.recommendedBeatRangeSec[1]).toFixed(2)),
    1.5,
    12
  );

  const estimatedWpm =
    detected?.estimatedWpm ??
    (pacingProfile === "ultra_fast"
      ? 172
      : pacingProfile === "fast_dynamic"
        ? 162
        : pacingProfile === "slow_cinematic"
          ? 134
          : 150);

  const lang = opts?.language ?? base?.language ?? "en";
  const langRoot = lang.toLowerCase().split("-")[0];
  const rtl = RTL_LANGS.has(langRoot);

  const allowMusic =
    opts?.allowMusicOverride ??
    detected?.hasBackgroundMusic ??
    !styleDna.rules.zeroMusic;

  const presenterMode =
    opts?.presenterModeOverride ??
    detected?.suggestedPresenterMode ??
    (styleDna.rules.cleanBlankCrtScreen ? "tv-head" : "none");

  const rawSlug = (opts?.profileId ?? `ref-${styleDna.projectId}`)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");

  const prompts: FormatProfile["prompts"] = base?.prompts ?? {
    storySystemPrompt:
      "You are PROPAGANDA Story Architect. Design a compelling video blueprint matching the reference style DNA (pacing, tone, duration, visual grammar). Open with a strong hook and build escalating chapters. Return strict JSON.",
    scriptSystemPrompt:
      "You are PROPAGANDA Scriptwriter. Write natural spoken narration matching the target language, word count, tone, and cadence of the active reference style DNA. Return pure spoken text inside narrationParagraphs as strict JSON.",
    routerSystemPrompt:
      "You are PROPAGANDA Scene Router. Assign sceneTypes from the allowed catalog to match the reference pacing, avoid consecutive repetition, and honor the active presenterPolicy. Return strict JSON.",
    sceneWorkerSystemPrompt:
      "You are a PROPAGANDA Scene Worker. Build ONE unrendered scene module JSON adhering strictly to activeTriggers and verified facts, leaving zero placeholder strings. Return strict JSON.",
    supervisorSystemPrompt:
      "You are PROPAGANDA Chapter Supervisor. Design transitions_manifest.json matching the reference pacingProfile and visual tone. Return strict JSON.",
    qaRubric:
      "Verify alignment with the reference style-dna.json: aspect ratio, pacing, visual tone, audio policy, and zero placeholders.",
  };

  return FormatProfileSchema.parse({
    schemaVersion: "propaganda.format-profile.v1",
    profileId: rawSlug || "reference-derived",
    label: opts?.label ?? `Reference Style: ${styleDna.referenceSource.title}`,
    description: `Auto-derived from reference '${styleDna.referenceSource.title}' (${aspectRatio}, ${cpm.toFixed(1)} cuts/min, ${styleDna.visualTone.theme}).`,
    category: inferredCategory,
    brandKitId: presenterMode === "tv-head" ? "propaganda-noir" : "universal-clean",
    language: lang,
    rtl,
    targetDurationSec: {
      min: Math.max(15, Math.round(dur * 0.5)),
      max: Math.max(30, Math.round(dur * 1.5)),
      default: Math.max(20, Math.round(dur)),
    },
    wpmRange: {
      min: Math.max(100, Math.round(estimatedWpm - 15)),
      max: Math.min(220, Math.round(estimatedWpm + 15)),
      default: Math.round(estimatedWpm),
    },
    beatDurationSec: { min: minBeat, max: maxBeat },
    pacingProfile,
    audioPolicy: {
      allowMusic,
      musicDuckDb: allowMusic ? -14 : -18,
      targetLufs: -14,
      truePeakDbtp: -1.5,
      defaultVoice: "Charon",
      sfxDensity: pacingProfile === "ultra_fast" ? "dynamic" : pacingProfile === "slow_cinematic" ? "minimal" : "moderate",
    },
    presenterPolicy: {
      mode: presenterMode,
      maxGapSec: presenterMode === "tv-head" ? 30 : null,
      requireBlankCrt: presenterMode === "tv-head" && styleDna.rules.cleanBlankCrtScreen,
    },
    visualPolicy: {
      aspectRatio,
      previewResolution: "360p",
      finalResolution: "1080p",
      fps: Math.round(clamp(styleDna.referenceSource.fps, 24, 60)),
      theme: styleDna.visualTone.theme,
      cardless: styleDna.rules.cardlessCinema,
      forbidHudJunkLabels: styleDna.rules.forbidDevHudJunkLabels,
      captionsEnabled: detected?.hasCaptions ?? aspectRatio === "9:16",
      captionStyle:
        detected?.hasCaptions || aspectRatio === "9:16" ? "bold_social" : "none",
      safeZoneMarginPct: aspectRatio === "9:16" ? 12 : 5,
    },
    allowedSceneTypes:
      presenterMode === "none"
        ? [
            "hook_montage",
            "evidence_dossier",
            "data_chart_crash",
            "system_diagram",
            "kinetic_statement",
            "cinematic_broll",
            "software_terminal",
          ]
        : [
            "hook_montage",
            "aroll_studio",
            "evidence_dossier",
            "data_chart_crash",
            "system_diagram",
            "kinetic_statement",
            "cinematic_broll",
            "software_terminal",
          ],
    referenceDriven: true,
    derivedFromStyleDnaPath: opts?.derivedFromStyleDnaPath ?? null,
    prompts,
  });
}

export function writeProjectFormatProfile(projectDir: string, profile: FormatProfile): string {
  mkdirSync(projectDir, { recursive: true });
  const outPath = join(projectDir, "format-profile.json");
  writeFileSync(outPath, JSON.stringify(profile, null, 2) + "\n", "utf8");
  return outPath;
}
