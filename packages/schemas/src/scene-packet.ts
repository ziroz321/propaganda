import { z } from "zod";

export const SceneTypeIdSchema = z.enum([
  "hook_montage",
  "aroll_studio",
  "evidence_dossier",
  "data_chart_crash",
  "system_diagram",
  "kinetic_statement",
  "cinematic_broll",
  "software_terminal",
]);

export type SceneTypeId = z.infer<typeof SceneTypeIdSchema>;

export const TriggerKindSchema = z.enum(["shot_cut", "in_scene_motion"]);
export type TriggerKind = z.infer<typeof TriggerKindSchema>;

export const TriggerSourceSchema = z.enum([
  "numeric_fact",
  "entity_mention",
  "contrast_pivot",
  "dramatic_pause",
  "clause_boundary",
]);

export const RawTriggerSchema = z.object({
  triggerId: z.string().min(1),
  timeSec: z.number().nonnegative(),
  localTimeSec: z.number().nonnegative(),
  word: z.string().min(1),
  source: TriggerSourceSchema,
  weight: z.number().min(0).max(1),
  entityLabel: z.string().optional(),
});

export const ActiveTriggerSchema = RawTriggerSchema.extend({
  kind: TriggerKindSchema,
  motionHint: z.string().optional(),
});

export const ExtractedEntitySchema = z.object({
  text: z.string().min(1),
  label: z.string().min(1),
  startSec: z.number().nonnegative(),
  endSec: z.number().nonnegative(),
});

export const SceneClauseSchema = z.object({
  clauseIndex: z.number().int().nonnegative(),
  text: z.string().min(1),
  startSec: z.number().nonnegative(),
  endSec: z.number().nonnegative(),
  wordCount: z.number().int().nonnegative(),
});

export const ScenePacketSpecSchema = z.object({
  schemaVersion: z.literal("propaganda.scene-spec.v1").default("propaganda.scene-spec.v1"),
  sceneId: z.string().min(1),
  chapterId: z.string().min(1),
  orderIndex: z.number().int().nonnegative(),
  isHook: z.boolean().default(false),
  startSec: z.number().nonnegative(),
  endSec: z.number().positive(),
  durationSec: z.number().positive(),
  narrationText: z.string().min(1),
  clauses: z.array(SceneClauseSchema).min(1),
  entities: z.array(ExtractedEntitySchema).default([]),
  sceneType: SceneTypeIdSchema.optional(),
  selectedTemplateId: z.string().optional(),
  buildMode: z.enum(["template", "custom"]).optional(),
  activationRatio: z.number().min(0).max(1).optional(),
  cutRatio: z.number().min(0).max(1).optional(),
  rawTriggers: z.array(RawTriggerSchema).default([]),
  activeTriggers: z.array(ActiveTriggerSchema).default([]),
  pauseAfterMs: z.number().nonnegative().default(0),
});

export type ScenePacketSpec = z.infer<typeof ScenePacketSpecSchema>;

export const MediaRequestItemSchema = z.object({
  requestId: z.string().min(1),
  slotRole: z.enum(["background_video", "hero_plate", "aroll_clip", "aroll_standing_png", "overlay_graphic"]),
  assetType: z.enum(["stock_video", "stock_image", "brand_kit_aroll", "brand_kit_standing", "hero_local", "flow_i2v"]),
  query: z.string().optional(),
  brandKitRef: z.string().optional(),
  localRef: z.string().optional(),
  arollOffsetSec: z.number().nonnegative().optional(),
  arollMirrored: z.boolean().optional(),
  rationale: z.string().min(1),
});

export const MediaRequestsSchema = z.object({
  schemaVersion: z.literal("propaganda.media-requests.v1").default("propaganda.media-requests.v1"),
  sceneId: z.string().min(1),
  chapterId: z.string().min(1),
  requests: z.array(MediaRequestItemSchema).min(1),
});

export type MediaRequests = z.infer<typeof MediaRequestsSchema>;

export const AssetUsageLedgerEntrySchema = z.object({
  sceneId: z.string().min(1),
  assetKey: z.string().min(1),
  assetType: z.string().min(1),
  queryText: z.string().optional(),
  templateId: z.string().optional(),
  arollOffsetSec: z.number().nonnegative().optional(),
  sha256: z.string().optional(),
  recordedAt: z.string().min(1),
});

export const AssetUsageLedgerSchema = z.object({
  schemaVersion: z.literal("propaganda.asset-usage-ledger.v1").default("propaganda.asset-usage-ledger.v1"),
  chapterId: z.string().min(1),
  aRollCursorSec: z.number().nonnegative().default(0),
  entries: z.array(AssetUsageLedgerEntrySchema).default([]),
});

export type AssetUsageLedger = z.infer<typeof AssetUsageLedgerSchema>;

export const SubShotSpecSchema = z.object({
  shotIndex: z.number().int().nonnegative(),
  startLocalSec: z.number().nonnegative(),
  endLocalSec: z.number().positive(),
  mode: z.enum(["template", "broll", "aroll"]),
  templateId: z.string().optional(),
  templateConfig: z.record(z.string(), z.unknown()).optional(),
  templateOffsetSec: z.number().nonnegative().default(0.15),
  templateSpeed: z.number().min(0.6).max(2.0).default(1.0),
  framing: z.enum(["wide", "medium", "punch_in", "pan_left", "pan_right"]).default("wide"),
  cutTransition: z.enum(["hard_cut", "cut_zoom", "whip", "flash_cut"]).default("hard_cut"),
});

export type SubShotSpec = z.infer<typeof SubShotSpecSchema>;

export const SceneModuleOutputSchema = z.object({
  schemaVersion: z.literal("propaganda.scene-module.v1").default("propaganda.scene-module.v1"),
  sceneId: z.string().min(1),
  mode: z.enum(["template", "custom"]),
  templateId: z.string().optional(),
  templateConfig: z.record(z.string(), z.unknown()).optional(),
  templateOffsetSec: z.number().nonnegative().optional(),
  templateSpeed: z.number().min(0.6).max(2.0).optional(),
  customHtml: z.string().optional(),
  overlayTitle: z.string().max(48).optional(),
  shots: z.array(SubShotSpecSchema).optional(),
  cameraPreset: z.string().default("wide_push"),
  openingVisual: z.string().min(1),
  closingVisual: z.string().min(1),
  appliedTriggerIds: z.array(z.string()).default([]),
});

export type SceneModuleOutput = z.infer<typeof SceneModuleOutputSchema>;

export const SceneCritiqueSchema = z.object({
  schemaVersion: z.literal("propaganda.critique-report.v1").default("propaganda.critique-report.v1"),
  sceneId: z.string().min(1),
  score: z.number().min(0).max(100),
  passed: z.boolean(),
  criticModel: z.string().optional(),
  issues: z.array(z.string()).default([]),
  fixInstructions: z.array(z.string()).default([]),
});

export type SceneCritique = z.infer<typeof SceneCritiqueSchema>;

export const TransitionEntrySchema = z.object({
  sceneId: z.string().min(1),
  transitionIn: z.enum(["hard_cut", "whip", "cross_dissolve", "cut_zoom", "flash_cut", "fade"]),
  durationMs: z.number().int().min(0).max(1500).default(240),
  audioBridge: z.enum(["none", "j_cut", "l_cut"]).default("none"),
  pacingNote: z.string().optional(),
});

export const TransitionsManifestSchema = z.object({
  schemaVersion: z.literal("propaganda.transitions-manifest.v1").default("propaganda.transitions-manifest.v1"),
  chapterId: z.string().min(1),
  supervisorSummary: z.string().min(1),
  transitions: z.array(TransitionEntrySchema).min(1),
});

export type TransitionsManifest = z.infer<typeof TransitionsManifestSchema>;

export const ModelTierEntrySchema = z.object({
  provider: z.enum(["nvidia", "gemini_direct", "openrouter", "groq", "huggingface", "ollama"]),
  routeVia: z.enum(["omniroute_or_direct", "omniroute_only", "direct_sdk_recommended"]),
  role: z.string().optional(),
  model: z.string().min(1),
  rpm: z.number().int().positive().nullable().optional(),
  rpd: z.number().int().positive().nullable().optional(),
  rpdWith10UsdCredit: z.number().int().positive().nullable().optional(),
  tpm: z.number().int().positive().nullable().optional(),
  tpd: z.number().int().positive().nullable().optional(),
  contextWindow: z.number().int().positive().optional(),
  jsonMode: z.enum(["strict", "verify_on_ping", "response_format_only"]).optional(),
  plugins: z.array(z.string()).optional(),
  defaultParams: z.record(z.string(), z.unknown()).optional(),
  vision: z.boolean().optional(),
  audio: z.enum(["tts", "stt"]).optional(),
  priority: z.number().int().positive(),
  alive: z.boolean().nullable().optional(),
  notes: z.string().optional(),
});

export type ModelTierEntry = z.infer<typeof ModelTierEntrySchema>;

export const ModelTierPoolSchema = z.object({
  roles: z.array(z.string()).min(1),
  maxParallel: z.number().int().positive().optional(),
  bestOfN: z.number().int().positive().optional(),
  requireJson: z.boolean().optional(),
  requireVision: z.boolean().optional(),
  models: z.array(ModelTierEntrySchema).min(1),
});

export const ModelTiersConfigSchema = z.object({
  schemaVersion: z.literal("propaganda.model-tiers.v1"),
  lastResearched: z.string().min(1),
  gateway: z.object({
    omnirouteBaseUrl: z.string().min(1),
    fallbackToDirectEnvKeys: z.boolean().default(true),
    directEndpoints: z.record(z.string(), z.string()),
    governanceDefaults: z.object({
      rpmCooldownSeconds: z.number().int().positive().default(65),
      nvidiaSafeClientRpmCap: z.number().int().positive().default(35),
      openrouterRpdResetUtc: z.string().default("00:00"),
      escalateToTier3AfterGatekeeperFailures: z.number().int().positive().default(2),
    }),
  }),
  tiers: z.object({
    tier1_fast_router: ModelTierPoolSchema,
    tier2_scene_workers: ModelTierPoolSchema,
    tier3_heavy_directors: ModelTierPoolSchema,
    tier4_vision_qa: ModelTierPoolSchema,
    tier5_audio_ops: ModelTierPoolSchema,
  }),
  optionalCreditProviders: z.record(z.string(), z.unknown()).optional(),
});

export type ModelTiersConfig = z.infer<typeof ModelTiersConfigSchema>;
export type ModelTierName = keyof ModelTiersConfig["tiers"];
