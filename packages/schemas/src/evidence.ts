import { z } from "zod";
import { VersionMetaSchema } from "./common.js";

/** evidence-catalog.json — Extracted Audio & Visual Evidence from Reference Videos */

export const SpeakerRoleSchema = z.enum([
  "narrator",
  "guest_evidence",
  "archive_clip",
  "unknown",
]);

export const EvidenceReusePolicySchema = z.enum([
  "reuse_raw",
  "recreate_in_brand_style",
  "quote_only",
  "reference_only",
]);

export const EvidenceVerificationStatusSchema = z.enum([
  "extracted",
  "watch_verified",
  "approved",
  "rejected",
]);

export const SpeakerProfileSchema = z.object({
  speakerId: z.string().min(1),
  role: SpeakerRoleSchema,
  displayName: z.string().optional(),
  totalSpeechSec: z.number().nonnegative(),
  sharePct: z.number().min(0).max(100),
  segmentCount: z.number().int().nonnegative(),
  notes: z.string().optional(),
});

export const AudioEvidenceClipSchema = z.object({
  evidenceId: z.string().min(1),
  speakerId: z.string().min(1),
  speakerRole: SpeakerRoleSchema,
  speakerLabel: z.string().optional(),
  startSec: z.number().nonnegative(),
  endSec: z.number().positive(),
  durationSec: z.number().positive(),
  segmentIds: z.array(z.string()).default([]),
  transcriptText: z.string(),
  audioClipPath: z.string().min(1),
  videoClipPath: z.string().optional(),
  reusePolicy: EvidenceReusePolicySchema.default("reference_only"),
  verificationStatus: EvidenceVerificationStatusSchema.default("extracted"),
  contextSummary: z.string().optional(),
});

export const DeicticCueFrameSchema = z.object({
  cueId: z.string().min(1),
  segmentId: z.string().min(1),
  shotId: z.string().optional(),
  timestampSec: z.number().nonnegative(),
  matchedPhrases: z.array(z.string()).min(1),
  transcriptText: z.string(),
  framePaths: z.array(z.string().min(1)).min(1),
  primaryFramePath: z.string().min(1),
  ocrText: z.string().default(""),
  visualDescription: z.string().optional(),
  reusePolicy: EvidenceReusePolicySchema.default("reference_only"),
  verificationStatus: EvidenceVerificationStatusSchema.default("extracted"),
});

export const VisualDocumentCategorySchema = z.enum([
  "document",
  "social_post",
  "chart_data",
  "news_headline",
  "interview_clip",
  "screenshot_ui",
  "other",
]);

export const VisualDocumentEvidenceSchema = z.object({
  docId: z.string().min(1),
  shotId: z.string().optional(),
  timestampSec: z.number().nonnegative(),
  category: VisualDocumentCategorySchema.default("document"),
  framePath: z.string().min(1),
  ocrText: z.string(),
  ocrLineCount: z.number().int().nonnegative(),
  ocrWordCount: z.number().int().nonnegative(),
  avgOcrConfidence: z.number().min(0).max(1).default(0),
  titleOrSummary: z.string().optional(),
  linkedSegmentIds: z.array(z.string()).default([]),
  reusePolicy: EvidenceReusePolicySchema.default("recreate_in_brand_style"),
  verificationStatus: EvidenceVerificationStatusSchema.default("extracted"),
});

export const EvidenceCatalogSchema = z.object({
  projectId: z.string().min(1),
  sourceVideoPath: z.string().min(1),
  engines: z.object({
    diarization: z.string().default("none"),
    ocr: z.string().default("none"),
    cueDetector: z.string().default("regex_deictic_v1"),
  }),
  speakers: z.array(SpeakerProfileSchema).default([]),
  audioEvidence: z.array(AudioEvidenceClipSchema).default([]),
  deicticCues: z.array(DeicticCueFrameSchema).default([]),
  visualDocuments: z.array(VisualDocumentEvidenceSchema).default([]),
  summaryStats: z.object({
    totalSpeakers: z.number().int().nonnegative(),
    audioEvidenceCount: z.number().int().nonnegative(),
    deicticCueCount: z.number().int().nonnegative(),
    visualDocumentCount: z.number().int().nonnegative(),
  }),
  meta: VersionMetaSchema,
});

export type SpeakerRole = z.infer<typeof SpeakerRoleSchema>;
export type EvidenceReusePolicy = z.infer<typeof EvidenceReusePolicySchema>;
export type SpeakerProfile = z.infer<typeof SpeakerProfileSchema>;
export type AudioEvidenceClip = z.infer<typeof AudioEvidenceClipSchema>;
export type DeicticCueFrame = z.infer<typeof DeicticCueFrameSchema>;
export type VisualDocumentEvidence = z.infer<typeof VisualDocumentEvidenceSchema>;
export type EvidenceCatalog = z.infer<typeof EvidenceCatalogSchema>;
