import { z } from "zod";
import { VersionMetaSchema } from "./common.js";

/** 14 canonical shot types shared between propaganda-rhythm-editor & @propaganda/rhythm-composer */
export const ShotTypeSchema = z.enum([
  "a_roll",
  "video",
  "image",
  "chart",
  "motion_graphics",
  "kinetic_typography",
  "chapter",
  "document",
  "map",
  "scene_3d",
  "screen_recording",
  "meme",
  "silent_scene",
  "audio_only",
]);

/** 9 canonical editorial transitions */
export const TransitionTypeSchema = z.enum([
  "hard_cut",
  "cross_dissolve",
  "fade",
  "flash_cut",
  "zoom_transition",
  "motion_transition",
  "match_cut",
  "j_cut",
  "l_cut",
]);

export const RhythmBandIdSchema = z.enum(["flash", "fast", "medium", "calm", "long"]);

export const RhythmPatternIdSchema = z.enum([
  "fast_varied",
  "escalating",
  "alternating",
  "calm",
  "shock",
  "narrative_continuous",
]);

export const PacingModeSchema = z.enum([
  "tension_impact",
  "investigative_flow",
  "calm_verdict",
]);

export const RhythmShotSchema = z.object({
  id: z.string().min(1),
  type: ShotTypeSchema,
  pacingMode: PacingModeSchema.optional(),
  name: z.string().min(1),
  description: z.string(),
  start: z.number().nonnegative().optional(),
  end: z.number().positive().optional(),
  duration: z.number().min(0.15),
  chapter: z.string().min(1),
  transitionIn: TransitionTypeSchema.default("hard_cut"),
  transitionOut: TransitionTypeSchema.default("hard_cut"),
  notes: z.string().default(""),
});

/** timeline/rhythm-plan.json — Pre-production & Audio-Locked Rhythm Plan */
export const RhythmPlanSchema = z.object({
  schema: z.string().default("propaganda.rhythm-plan.v1").optional(),
  projectId: z.string().min(1).optional(),
  title: z.string().min(1).optional(),
  totalDurationSec: z.number().positive().optional(),
  rhythmPattern: RhythmPatternIdSchema.optional(),
  pattern: RhythmPatternIdSchema.optional(),
  shots: z.array(RhythmShotSchema).min(1),
  meta: VersionMetaSchema.optional(),
});

export type ShotType = z.infer<typeof ShotTypeSchema>;
export type TransitionType = z.infer<typeof TransitionTypeSchema>;
export type RhythmBandId = z.infer<typeof RhythmBandIdSchema>;
export type RhythmPatternId = z.infer<typeof RhythmPatternIdSchema>;
export type PacingMode = z.infer<typeof PacingModeSchema>;
export type RhythmShot = z.infer<typeof RhythmShotSchema>;
export type RhythmPlan = z.infer<typeof RhythmPlanSchema>;
