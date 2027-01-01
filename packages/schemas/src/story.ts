import { z } from "zod";
import {
  ExecutionStatusSchema,
  RenderEngineSchema,
  RollTypeSchema,
  VersionMetaSchema,
} from "./common.js";

/** story-blueprint.json — Section 8.1 & 8.2 */
export const StoryChapterOutlineSchema = z.object({
  chapterId: z.string().regex(/^CH\d{2}$/),
  order: z.number().int().min(1),
  title: z.string().min(1),
  narrativeGoal: z.string().min(1),
  keyEvents: z.array(z.string()).min(1),
  turningPoint: z.string().optional(),
  estimatedDurationSec: z.number().positive(),
});

export const StoryBlueprintSchema = z.object({
  projectId: z.string().min(1),
  topic: z.string().min(1),
  narrativeAngle: z.string().min(1),
  coreMessage: z.string().min(1),
  packaging: z.object({
    titleCandidates: z.array(z.string()).min(1),
    thumbnailConcepts: z.array(z.string()).min(1),
    hookStrategy: z.string().min(1),
  }),
  hook: z.string().min(1),
  chapters: z.array(StoryChapterOutlineSchema).min(1),
  climax: z.string().min(1),
  conclusion: z.string().min(1),
  status: ExecutionStatusSchema,
  meta: VersionMetaSchema,
});

/** script.json — Section 8.3 & 13 */
export const ScriptSceneSchema = z.object({
  sceneId: z.string().regex(/^CH\d{2}_SC\d{2,3}$/),
  chapterId: z.string().regex(/^CH\d{2}$/),
  order: z.number().int().min(1),
  voiceoverText: z.string(),
  narrativeGoal: z.string().min(1),
  visualDescription: z.string().min(1),
  rollType: RollTypeSchema,
  semanticWeight: z.enum(["main", "sub"]).default("main"),
  aRollPoseId: z.string().optional(),
  shotType: z.string().min(1),
  requiredAssets: z.array(z.string()).default([]),
  suggestedTemplateId: z.string().optional(),
  suggestedEngine: RenderEngineSchema.optional(),
  sfxCues: z.array(z.string()).default([]),
  /** Estimated duration during planning BEFORE final chapter audio exists */
  estimatedDurationMs: z.number().int().positive(),
});

export const ScriptChapterSchema = z.object({
  chapterId: z.string().regex(/^CH\d{2}$/),
  title: z.string().min(1),
  fullVoiceoverText: z.string().min(1),
  scenes: z.array(ScriptSceneSchema).min(1),
});

export const ScriptSchema = z.object({
  projectId: z.string().min(1),
  chapters: z.array(ScriptChapterSchema).min(1),
  status: ExecutionStatusSchema,
  meta: VersionMetaSchema,
});

export type StoryBlueprint = z.infer<typeof StoryBlueprintSchema>;
export type ScriptScene = z.infer<typeof ScriptSceneSchema>;
export type ScriptFile = z.infer<typeof ScriptSchema>;
