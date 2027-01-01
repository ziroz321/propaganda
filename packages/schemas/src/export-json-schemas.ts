import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { ProjectConfigSchema, SourceSchema } from "./project.js";
import { ScriptSchema, StoryBlueprintSchema } from "./story.js";
import { AssetsManifestSchema, AudioTimelineSchema, TimelineSchema } from "./media.js";
import { FeedbackItemSchema, TemplateManifestSchema } from "./templates.js";
import { StyleDnaSchema } from "./style-dna.js";
import { RhythmPlanSchema } from "./rhythm.js";
import { EvidenceCatalogSchema } from "./evidence.js";
import {
  AssetUsageLedgerSchema,
  MediaRequestsSchema,
  ModelTiersConfigSchema,
  SceneCritiqueSchema,
  SceneModuleOutputSchema,
  ScenePacketSpecSchema,
  TransitionsManifestSchema,
} from "./scene-packet.js";
import { BrandKitConfigSchema, FormatProfileSchema } from "./format-profile.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, "../json-schemas");
mkdirSync(outDir, { recursive: true });

const schemas: Record<string, z.ZodType> = {
  "source.schema.json": SourceSchema,
  "project-config.schema.json": ProjectConfigSchema,
  "story-blueprint.schema.json": StoryBlueprintSchema,
  "script.schema.json": ScriptSchema,
  "assets.schema.json": AssetsManifestSchema,
  "audio-timeline.schema.json": AudioTimelineSchema,
  "timeline.schema.json": TimelineSchema,
  "template-manifest.schema.json": TemplateManifestSchema,
  "feedback-item.schema.json": FeedbackItemSchema,
  "style-dna.schema.json": StyleDnaSchema,
  "rhythm-plan.schema.json": RhythmPlanSchema,
  "evidence-catalog.schema.json": EvidenceCatalogSchema,
  "scene-spec.schema.json": ScenePacketSpecSchema,
  "media-requests.schema.json": MediaRequestsSchema,
  "asset-usage-ledger.schema.json": AssetUsageLedgerSchema,
  "scene-module.schema.json": SceneModuleOutputSchema,
  "critique-report.schema.json": SceneCritiqueSchema,
  "transitions-manifest.schema.json": TransitionsManifestSchema,
  "model-tiers.schema.json": ModelTiersConfigSchema,
  "format-profile.schema.json": FormatProfileSchema,
  "brand-kit.schema.json": BrandKitConfigSchema,
};

for (const [filename, schema] of Object.entries(schemas)) {
  const jsonSchema = z.toJSONSchema(schema);
  writeFileSync(resolve(outDir, filename), JSON.stringify(jsonSchema, null, 2) + "\n", "utf8");
  console.log(`Exported ${filename}`);
}
