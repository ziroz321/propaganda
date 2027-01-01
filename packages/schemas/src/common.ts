import { z } from "zod";

export const IsoDateTimeSchema = z.string().datetime({ offset: true }).or(z.string().min(10));

export const VersionMetaSchema = z.object({
  schemaVersion: z.string().default("1.0.0"),
  version: z.number().int().min(1).default(1),
  parentVersion: z.number().int().min(1).nullable().default(null),
  inputHash: z.string().optional(),
  updatedAt: IsoDateTimeSchema,
  updatedBy: z.string().default("system"),
});

export const ExecutionStatusSchema = z.enum([
  "pending",
  "in_progress",
  "awaiting_approval",
  "approved",
  "rejected",
  "stale",
  "completed",
  "failed",
]);

export const RollTypeSchema = z.enum(["a_roll", "b_roll", "hybrid"]);

export const RenderEngineSchema = z.enum([
  "hyperframes",
  "remotion",
  "motion-canvas",
  "threejs",
  "animejs",
  "blender",
  "ffmpeg",
]);

export const TeamRoleSchema = z.enum([
  "workflow_manager",
  "consultant",
  "research_analysis",
  "story_architect",
  "script_team",
  "asset_team",
  "audio_team",
  "template_visual",
  "editing_team",
  "review_quality",
]);

export const FeedbackStatusSchema = z.enum([
  "pending",
  "accepted",
  "rejected",
  "resolved",
]);

export const FeedbackCategorySchema = z.enum([
  "visual_pacing",
  "visual_repetition",
  "motion_quality",
  "audio_visual_sync",
  "render_artifact",
  "brand_consistency",
  "narrative_clarity",
]);

export const FeedbackSeveritySchema = z.enum(["info", "warning", "critical"]);

export type VersionMeta = z.infer<typeof VersionMetaSchema>;
export type ExecutionStatus = z.infer<typeof ExecutionStatusSchema>;
export type RollType = z.infer<typeof RollTypeSchema>;
export type RenderEngine = z.infer<typeof RenderEngineSchema>;
export type TeamRole = z.infer<typeof TeamRoleSchema>;
