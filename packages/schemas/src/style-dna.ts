import { z } from "zod";
import { VersionMetaSchema } from "./common.js";

/** style-dna.json — Extracted visual identity & pacing rules from a reference video */
export const ExtractedColorSwatchSchema = z.object({
  hex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  sharePct: z.number().min(0).max(100),
  role: z.enum(["background", "primary", "secondary", "accent", "unknown"]).default("unknown"),
});

export const StyleDnaSchema = z.object({
  projectId: z.string().min(1),
  referenceSource: z.object({
    title: z.string().min(1),
    url: z.string().optional(),
    localPath: z.string().optional(),
    durationSec: z.number().positive(),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    fps: z.number().positive(),
  }),
  pacing: z.object({
    totalShots: z.number().int().positive(),
    cutsPerMinute: z.number().nonnegative(),
    avgShotSec: z.number().positive(),
    medianShotSec: z.number().positive(),
    minShotSec: z.number().positive(),
    maxShotSec: z.number().positive(),
    fastCutSharePct: z.number().min(0).max(100),
    mediumShotSharePct: z.number().min(0).max(100),
    longHoldSharePct: z.number().min(0).max(100),
  }),
  visualTone: z.object({
    avgLuma: z.number().min(0).max(255),
    avgContrast: z.number().nonnegative(),
    avgSaturation: z.number().min(0).max(255),
    theme: z.enum([
      "dark_noir",
      "high_contrast_mono",
      "balanced_editorial",
      "bright_clean",
      "vibrant_social",
      "cinematic_warm",
      "minimal_corporate",
    ]),
    palette: z.array(ExtractedColorSwatchSchema).min(1),
  }),
  detectedFormat: z
    .object({
      suggestedAspectRatio: z.enum(["16:9", "9:16", "1:1", "4:5"]).optional(),
      suggestedCategory: z
        .enum([
          "documentary",
          "short_vertical",
          "explainer",
          "commercial_ad",
          "news_recap",
          "tutorial",
          "storytelling",
          "podcast_clip",
          "reference_custom",
        ])
        .optional(),
      hasBackgroundMusic: z.boolean().optional(),
      estimatedWpm: z.number().positive().optional(),
      suggestedPresenterMode: z.enum(["none", "tv-head", "talking-head", "avatar"]).optional(),
      hasCaptions: z.boolean().optional(),
    })
    .optional(),
  rules: z.object({
    recommendedBeatRangeSec: z.tuple([z.number().positive(), z.number().positive()]),
    cardlessCinema: z.boolean().default(true),
    forbidDevHudJunkLabels: z.boolean().default(true),
    forbidDevAndEnglishJunkLabels: z.boolean().default(true).optional(),
    cleanBlankCrtScreen: z.boolean().default(true),
    zeroMusic: z.boolean().default(true),
    cameraSafety: z.object({
      maxZoom: z.number().default(1.1),
      maxPanX: z.number().default(36),
      maxPanY: z.number().default(20),
      minSafePaddingPx: z.number().default(56),
    }),
    typographyNotes: z.array(z.string()).default([]),
    transitionNotes: z.array(z.string()).default([]),
    compositionNotes: z.array(z.string()).default([]),
  }),
  artifacts: z.object({
    contactSheetPath: z.string().optional(),
    scenesJsonPath: z.string(),
    sourceJsonPath: z.string(),
  }),
  meta: VersionMetaSchema,
});

export type StyleDna = z.infer<typeof StyleDnaSchema>;
