import { z } from "zod";
import {
  ExecutionStatusSchema,
  RenderEngineSchema,
  RollTypeSchema,
  VersionMetaSchema,
} from "./common.js";

/** assets.json — Section 11 & 16.2 */
export const AssetItemSchema = z.object({
  assetId: z.string().min(1),
  type: z.enum([
    "image",
    "video",
    "background",
    "png_element",
    "icon",
    "model_3d",
    "map",
    "audio",
    "sfx",
    "a_roll_pose",
  ]),
  sourceProvider: z.enum([
    "brand_kit",
    "pixabay_mcp",
    "local_upload",
    "reference_extract",
    "nano_banana",
    "google_flow",
    "elevenlabs",
    "custom",
  ]),
  localPath: z.string().min(1),
  sha256: z.string().optional(),
  linkedSceneIds: z.array(z.string()).default([]),
  licenseNote: z.string().optional(),
  tags: z.array(z.string()).default([]),
  status: ExecutionStatusSchema,
});

export const AssetsManifestSchema = z.object({
  projectId: z.string().min(1),
  items: z.array(AssetItemSchema),
  meta: VersionMetaSchema,
});

/** audio-timeline.json — Section 12 & 13 (Authoritative TimeScript) */
export const TimeScriptWordSchema = z.object({
  word: z.string(),
  startMs: z.number().int().nonnegative(),
  endMs: z.number().int().nonnegative(),
});

export const TimeScriptSegmentSchema = z.object({
  segmentId: z.string().min(1),
  text: z.string(),
  startMs: z.number().int().nonnegative(),
  endMs: z.number().int().nonnegative(),
  speakerId: z.string().optional(),
  speakerRole: z.enum(["narrator", "guest_evidence", "archive_clip", "unknown"]).optional(),
  linkedSceneIds: z.array(z.string()).default([]),
  words: z.array(TimeScriptWordSchema).optional(),
});

export const SilenceIntervalSchema = z.object({
  startMs: z.number().int().nonnegative(),
  endMs: z.number().int().nonnegative(),
  classification: z.enum(["unnecessary", "natural_pause", "dramatic_pause", "manual_insert"]),
  removed: z.boolean(),
});

export const ChapterAudioSchema = z.object({
  chapterId: z.string().regex(/^CH\d{2}$/),
  mode: z.enum(["manual_upload", "automatic_tts"]),
  rawAudioPath: z.string().min(1),
  processedAudioPath: z.string().min(1),
  audioSha256: z.string().min(1),
  actualDurationMs: z.number().int().positive(),
  silences: z.array(SilenceIntervalSchema).default([]),
  segments: z.array(TimeScriptSegmentSchema).min(1),
  status: ExecutionStatusSchema,
});

export const AudioTimelineSchema = z.object({
  projectId: z.string().min(1),
  chapters: z.array(ChapterAudioSchema),
  totalActualDurationMs: z.number().int().nonnegative(),
  meta: VersionMetaSchema,
});

/** timeline.json — Section 14 & 16.2 */
export const TimelineSceneClipSchema = z.object({
  sceneId: z.string().regex(/^CH\d{2}_SC\d{2,3}$/),
  chapterId: z.string().regex(/^CH\d{2}$/),
  rollType: RollTypeSchema,
  engine: RenderEngineSchema,
  templateId: z.string().optional(),
  templateVersion: z.string().optional(),
  configPath: z.string().optional(),
  /** Authoritative locked timing derived from AudioTimeline */
  startMs: z.number().int().nonnegative(),
  endMs: z.number().int().positive(),
  timingSource: z.enum(["estimated", "audio_locked"]),
  transitionIn: z.string().optional(),
  transitionOut: z.string().optional(),
  assetIds: z.array(z.string()).default([]),
  sfxTracks: z
    .array(
      z.object({
        assetId: z.string(),
        offsetMs: z.number().int().nonnegative(),
        volumeDb: z.number().default(-6),
      }),
    )
    .default([]),
  previewRenderPath: z.string().optional(),
  finalRenderPath: z.string().optional(),
  renderInputHash: z.string().optional(),
  status: ExecutionStatusSchema,
});

export const TimelineSchema = z.object({
  projectId: z.string().min(1),
  fps: z.number().int().default(30),
  width: z.number().int().default(1920),
  height: z.number().int().default(1080),
  audioTimelineVersion: z.number().int().min(1).optional(),
  scenes: z.array(TimelineSceneClipSchema),
  totalDurationMs: z.number().int().nonnegative(),
  meta: VersionMetaSchema,
});

export type AssetsManifest = z.infer<typeof AssetsManifestSchema>;
export type AudioTimeline = z.infer<typeof AudioTimelineSchema>;
export type TimelineFile = z.infer<typeof TimelineSchema>;
