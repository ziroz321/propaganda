import { z } from "zod";
import {
  FeedbackCategorySchema,
  FeedbackSeveritySchema,
  FeedbackStatusSchema,
  IsoDateTimeSchema,
  RenderEngineSchema,
} from "./common.js";

/** templates/<id>/manifest.json — Section 10.3 & 10.5 */
export const TemplateManifestSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  category: z.enum([
    "document_book",
    "phone_interface",
    "kinetic_typography",
    "paper_writing",
    "map_2d",
    "map_3d",
    "morphing",
    "whiteboard_diagram",
    "charts_infographics",
    "software_ui_simulation",
    "research",
    "camera_motion",
    "transitions_effects",
  ]),
  engine: RenderEngineSchema,
  entryFile: z.string().min(1),
  schemaFile: z.string().default("schema.json"),
  defaultConfigFile: z.string().default("default.config.json"),
  contactSheetPath: z.string().default("preview/contact-sheet.png"),
  supportsDynamicDuration: z.boolean().default(true),
  description: z.string().min(1),
  tags: z.array(z.string()).default([]),
});

/** reviews/feedback-queue.json — Section 15.5 */
export const FeedbackItemSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  sceneId: z.string().regex(/^CH\d{2}_SC\d{2,3}$/),
  timestampSec: z.number().nonnegative(),
  category: FeedbackCategorySchema,
  severity: FeedbackSeveritySchema,
  observation: z.string().min(1),
  suggestion: z.string().min(1),
  status: FeedbackStatusSchema.default("pending"),
  createdBy: z.string().default("review_quality"),
  createdAt: IsoDateTimeSchema,
  resolvedAt: IsoDateTimeSchema.optional(),
});

export type TemplateManifest = z.infer<typeof TemplateManifestSchema>;
export type FeedbackItem = z.infer<typeof FeedbackItemSchema>;
