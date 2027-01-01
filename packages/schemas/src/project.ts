import { z } from "zod";
import { ExecutionStatusSchema, VersionMetaSchema } from "./common.js";
import { AspectRatioSchema, AudioPolicySchema } from "./format-profile.js";

/** source.json — Section 6 & 16.2 */
export const SourceSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  type: z.enum(["youtube_url", "local_file", "brief_only"]),
  url: z.string().url().optional(),
  localPath: z.string().optional(),
  title: z.string().min(1),
  language: z.string().default("en"),
  durationSec: z.number().nonnegative().optional(),
  resolution: z
    .object({
      width: z.number().int().positive(),
      height: z.number().int().positive(),
      fps: z.number().positive(),
    })
    .optional(),
  sha256: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).default({}),
  meta: VersionMetaSchema,
});

/** project-config.json — Universal video project configuration */
export const ProjectConfigSchema = z.object({
  projectId: z.string().min(1),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(1),
  formatProfileId: z.string().default("reference-adaptive"),
  brandKitId: z.string().default("default-editorial"),
  language: z.string().default("en"),
  rtl: z.boolean().default(false),
  referenceSource: z
    .object({
      url: z.string().optional(),
      localPath: z.string().optional(),
      styleDnaPath: z.string().optional(),
      referenceProjectId: z.string().optional(),
    })
    .optional(),
  audioPolicy: AudioPolicySchema.optional(),
  stage: z.enum([
    "ingest",
    "analysis",
    "story",
    "script",
    "assets",
    "audio",
    "visual_production",
    "editing",
    "review",
    "ready_to_publish",
  ]),
  status: ExecutionStatusSchema,
  targetDurationMin: z.object({
    min: z.number().positive().default(1),
    max: z.number().positive().default(12),
  }),
  targetDurationSec: z
    .object({
      min: z.number().positive(),
      max: z.number().positive(),
    })
    .optional(),
  videoSettings: z.object({
    fps: z.number().int().default(30),
    previewResolution: z.enum(["360p", "480p"]).default("360p"),
    finalResolution: z.enum(["720p", "1080p", "4k"]).default("1080p"),
    aspectRatio: AspectRatioSchema.default("16:9"),
  }),
  concurrency: z.object({
    maxRenderWorkers: z.number().int().min(1).max(8).default(2),
    maxAnalysisWorkers: z.number().int().min(1).max(4).default(1),
    maxAgentCalls: z.number().int().min(1).max(10).default(4),
  }),
  meta: VersionMetaSchema,
});

export type SourceFile = z.infer<typeof SourceSchema>;
export type ProjectConfig = z.infer<typeof ProjectConfigSchema>;
