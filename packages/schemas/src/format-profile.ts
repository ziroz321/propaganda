import { z } from "zod";
import { SceneTypeIdSchema } from "./scene-packet.js";

/** Universal aspect ratios supported across long-form, social, square & feed video */
export const AspectRatioSchema = z.enum(["16:9", "9:16", "1:1", "4:5"]);
export type AspectRatio = z.infer<typeof AspectRatioSchema>;

/** High-level video format categories — reference_custom matches any analyzed reference video */
export const VideoFormatCategorySchema = z.enum([
  "documentary",
  "short_vertical",
  "explainer",
  "commercial_ad",
  "news_recap",
  "tutorial",
  "storytelling",
  "podcast_clip",
  "reference_custom",
]);
export type VideoFormatCategory = z.infer<typeof VideoFormatCategorySchema>;

export const PresenterModeSchema = z.enum([
  "none",
  "tv-head",
  "talking-head",
  "avatar",
]);
export type PresenterMode = z.infer<typeof PresenterModeSchema>;

export const SfxDensitySchema = z.enum(["none", "minimal", "moderate", "dynamic"]);
export type SfxDensity = z.infer<typeof SfxDensitySchema>;

export const PresenterPolicySchema = z.object({
  mode: PresenterModeSchema.default("none"),
  maxGapSec: z.number().positive().nullable().default(null),
  requireBlankCrt: z.boolean().default(false),
});

export const AudioPolicySchema = z.object({
  allowMusic: z.boolean().default(true),
  musicDuckDb: z.number().max(0).default(-14),
  targetLufs: z.number().min(-24).max(-8).default(-14),
  truePeakDbtp: z.number().min(-6).max(0).default(-1.5),
  defaultVoice: z.string().min(1).default("Charon"),
  sfxDensity: SfxDensitySchema.default("moderate"),
});

export const VisualPolicySchema = z.object({
  aspectRatio: AspectRatioSchema.default("16:9"),
  previewResolution: z.enum(["360p", "480p"]).default("360p"),
  finalResolution: z.enum(["720p", "1080p", "4k"]).default("1080p"),
  fps: z.number().int().min(12).max(60).default(24),
  theme: z
    .enum([
      "dark_noir",
      "high_contrast_mono",
      "balanced_editorial",
      "bright_clean",
      "vibrant_social",
      "cinematic_warm",
      "minimal_corporate",
    ])
    .default("balanced_editorial"),
  cardless: z.boolean().default(true),
  forbidHudJunkLabels: z.boolean().default(true),
  captionsEnabled: z.boolean().default(false),
  captionStyle: z
    .enum(["none", "subtitle_clean", "kinetic_word", "bold_social"])
    .default("none"),
  safeZoneMarginPct: z.number().min(0).max(20).default(5),
});

export const PromptOverridesSchema = z.object({
  storySystemPrompt: z.string().min(10),
  scriptSystemPrompt: z.string().min(10),
  routerSystemPrompt: z.string().min(10),
  sceneWorkerSystemPrompt: z.string().min(10),
  supervisorSystemPrompt: z.string().min(10),
  qaRubric: z.string().min(10),
});

/**
 * format-profile.json — Universal video format definition for PROPAGANDA.
 * Decouples the engine from documentaries so any genre can be generated
 * from a preset or derived directly from any reference video's style-dna.json.
 */
export const FormatProfileSchema = z.object({
  schemaVersion: z.literal("propaganda.format-profile.v1").default("propaganda.format-profile.v1"),
  profileId: z.string().regex(/^[a-z0-9-]+$/),
  label: z.string().min(1),
  description: z.string().min(1),
  category: VideoFormatCategorySchema,
  brandKitId: z.string().default("default-editorial"),
  language: z.string().min(2).default("en"),
  rtl: z.boolean().default(false),
  targetDurationSec: z.object({
    min: z.number().positive(),
    max: z.number().positive(),
    default: z.number().positive(),
  }),
  wpmRange: z.object({
    min: z.number().int().positive(),
    max: z.number().int().positive(),
    default: z.number().int().positive(),
  }),
  beatDurationSec: z.object({
    min: z.number().positive(),
    max: z.number().positive(),
  }),
  pacingProfile: z
    .enum(["ultra_fast", "fast_dynamic", "balanced", "steady_educational", "slow_cinematic"])
    .default("balanced"),
  audioPolicy: AudioPolicySchema,
  presenterPolicy: PresenterPolicySchema,
  visualPolicy: VisualPolicySchema,
  allowedSceneTypes: z.array(SceneTypeIdSchema).min(1),
  referenceDriven: z.boolean().default(false),
  derivedFromStyleDnaPath: z.string().nullable().optional(),
  prompts: PromptOverridesSchema,
});

export type FormatProfile = z.infer<typeof FormatProfileSchema>;

/** brand-kit.json — Swappable visual identity pack (decoupled from engine logic) */
export const BrandKitConfigSchema = z.object({
  schemaVersion: z.literal("propaganda.brand-kit.v1").default("propaganda.brand-kit.v1"),
  brandKitId: z.string().regex(/^[a-z0-9-]+$/),
  label: z.string().min(1),
  description: z.string().min(1),
  palette: z.object({
    background: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    surface: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    primary: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    secondary: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    accent: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    text: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  }),
  typography: z.object({
    displayFont: z.string().min(1),
    bodyFont: z.string().min(1),
    monoFont: z.string().min(1),
    rtlFont: z.string().optional(),
  }),
  presenterMode: PresenterModeSchema.default("none"),
  logoPath: z.string().optional(),
  sfxPackId: z.string().default("core-cinema"),
});

export type BrandKitConfig = z.infer<typeof BrandKitConfigSchema>;
