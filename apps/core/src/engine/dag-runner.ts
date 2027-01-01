import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { EventEmitter } from "node:events";
import { z } from "zod";
import {
  MediaRequestsSchema,
  SceneCritiqueSchema,
  SceneModuleOutputSchema,
  SceneTypeIdSchema,
  TransitionsManifestSchema,
  type FormatProfile,
  type SceneModuleOutput,
  type ScenePacketSpec,
  type SceneTypeId,
  type TransitionsManifest,
} from "@propaganda/schemas";
import { ModelRouter } from "@propaganda/model-router";
import { selectTalkingSegment } from "@propaganda/brand-kit";
import { CoreDatabase } from "../db/client.js";
import { TemplateRegistry, type RegisteredTemplate } from "./template-registry.js";
import { stitchChapterComposition, type StitchResult } from "./slot-stitcher.js";
import { loadProjectFormatProfile } from "./format-loader.js";

export interface SceneTypeCatalogEntry {
  sceneTypeId: SceneTypeId;
  activationRatio: number;
  cutRatio: number;
  maxConsecutive: number;
  preferredTemplates: string[];
}

export interface RunChapterOptions {
  projectSlug: string;
  chapterId: string;
  mode: "auto-pilot" | "interactive";
  useLiveLlm?: boolean;
  maxParallelWorkers?: number;
}

const RouterOutputSchema = z.object({
  assignments: z.array(
    z.object({
      sceneId: z.string(),
      sceneType: SceneTypeIdSchema,
      selectedTemplateId: z.string().nullable().optional(),
      buildMode: z.enum(["template", "custom"]),
    })
  ),
});

export class PropagandaWorkflowEngine extends EventEmitter {
  public readonly repoRoot: string;
  public readonly db: CoreDatabase;
  public readonly router: ModelRouter;
  public readonly templateRegistry: TemplateRegistry;
  public readonly sceneCatalog: SceneTypeCatalogEntry[];
  private readonly pythonExe: string;

  constructor(opts?: { repoRoot?: string; dbPath?: string }) {
    super();
    this.repoRoot = resolve(opts?.repoRoot ?? process.cwd());
    this.db = new CoreDatabase(opts?.dbPath ?? join(this.repoRoot, "data/propaganda.db"));
    this.router = new ModelRouter({
      configPath: join(this.repoRoot, "config/model_tiers.json"),
      envPath: join(this.repoRoot, ".env"),
      quotaDbPath: join(this.repoRoot, "data/model_quotas.db"),
    });
    this.templateRegistry = new TemplateRegistry(join(this.repoRoot, "templates"));
    const rawCatalog = JSON.parse(
      readFileSync(join(this.repoRoot, "config/scene_types_catalog.json"), "utf8")
    ) as { sceneTypes: SceneTypeCatalogEntry[] };
    this.sceneCatalog = rawCatalog.sceneTypes;
    this.pythonExe = join(this.repoRoot, "workers/python-media/.venv/Scripts/python.exe");
  }

  private emitEvent(type: string, payload: Record<string, unknown>): void {
    this.emit("event", { type, ts: new Date().toISOString(), ...payload });
  }

  private runPython(scriptRel: string, args: string[]): string {
    const scriptPath = join(this.repoRoot, "workers/python-media/cli", scriptRel);
    return execFileSync(this.pythonExe, [scriptPath, ...args], {
      cwd: this.repoRoot,
      encoding: "utf8",
      maxBuffer: 10 * 1024 * 1024,
    });
  }

  public async runChapterPipeline(opts: RunChapterOptions): Promise<{
    chapterKey: string;
    packetCount: number;
    builtCount: number;
    stitch: StitchResult;
    pausedAtCheckpoint?: string;
  }> {
    const chapterKey = opts.chapterId.toUpperCase();
    const projectDir = join(this.repoRoot, "projects", opts.projectSlug);
    const timelinePath = join(
      projectDir,
      "audio/chapters",
      `${chapterKey.toLowerCase()}_audio_timeline.json`
    );
    const audioPath = join(projectDir, "audio/sfx", `${chapterKey.toLowerCase()}_master.wav`);
    const packetsDir = join(projectDir, "packets", chapterKey.toLowerCase());
    const outputDir = join(projectDir, "scenes", `${chapterKey.toLowerCase()}_core`);

    if (!existsSync(timelinePath)) {
      throw new Error(`Chapter timeline not found: ${timelinePath}`);
    }

    const dbChapterId = `${opts.projectSlug}:${chapterKey}`;
    this.db.upsertProject({
      id: opts.projectSlug,
      slug: opts.projectSlug,
      rootPath: projectDir,
      stage: "stage1_ingest",
    });

    // STAGE 1: Deterministic Python Ingest (pysbd + spaCy + word-gap fusion)
    this.emitEvent("stage_start", { chapterId: dbChapterId, stage: "stage1_ingest" });
    this.runPython("build_scene_packets.py", [
      "ingest",
      "--timeline",
      timelinePath,
      "--out-dir",
      packetsDir,
      "--chapter",
      chapterKey,
    ]);

    const indexJson = JSON.parse(
      readFileSync(join(packetsDir, "packets_index.json"), "utf8")
    ) as {
      durationSec: number;
      packetCount: number;
      packets: Array<{
        sceneId: string;
        orderIndex: number;
        startSec: number;
        endSec: number;
        specPath: string;
      }>;
    };

    this.db.upsertChapter({
      id: dbChapterId,
      projectId: opts.projectSlug,
      chapterKey,
      audioPath: existsSync(audioPath) ? audioPath : undefined,
      timelinePath,
      packetsDir,
      durationMs: Math.round(indexJson.durationSec * 1000),
      status: "ingested",
    });

    for (const p of indexJson.packets) {
      const specRaw = readFileSync(p.specPath, "utf8");
      const inputHash = createHash("sha256").update(specRaw).digest("hex").slice(0, 16);
      this.db.upsertScenePacket({
        id: `${dbChapterId}:${p.sceneId}`,
        chapterId: dbChapterId,
        orderIndex: p.orderIndex,
        startMs: Math.round(p.startSec * 1000),
        endMs: Math.round(p.endSec * 1000),
        specPath: p.specPath,
        inputHash,
      });
    }

    // STAGE 2: Scene Router + Ratio Triggers + Asset Planner + Asset Usage Ledger
    this.emitEvent("stage_start", { chapterId: dbChapterId, stage: "stage2_routing" });
    await this.runStage2Routing(dbChapterId, packetsDir, Boolean(opts.useLiveLlm));

    this.runPython("build_scene_packets.py", [
      "apply-ratios",
      "--packets-dir",
      packetsDir,
      "--catalog",
      join(this.repoRoot, "config/scene_types_catalog.json"),
    ]);

    await this.runStage2AssetPlanning(dbChapterId, packetsDir, projectDir);

    if (opts.mode === "interactive") {
      this.db.setApproval(`${dbChapterId}:checkpoint_1`, dbChapterId, "checkpoint_1", "pending");
      this.emitEvent("checkpoint_pause", { chapterId: dbChapterId, checkpoint: "checkpoint_1" });
      return {
        chapterKey,
        packetCount: indexJson.packetCount,
        builtCount: 0,
        stitch: {
          indexHtmlPath: "",
          sceneCount: 0,
          totalSubShots: 0,
          v1ARollRevealCount: 0,
          mountedTemplateCount: 0,
          linkedMediaCount: 0,
        },
        pausedAtCheckpoint: "checkpoint_1",
      };
    }

    // STAGE 3: Deterministic Media Prep & Hardlink Packager
    this.emitEvent("stage_start", { chapterId: dbChapterId, stage: "stage3_media" });
    this.runPython("fetch_media_requests.py", [
      "--packets-dir",
      packetsDir,
      "--project-dir",
      projectDir,
      "--repo-root",
      this.repoRoot,
    ]);

    // STAGE 4A: Parallel Unrendered Scene Workers (up to maxParallelWorkers)
    const formatProfile = loadProjectFormatProfile(this.repoRoot, opts.projectSlug);
    this.emitEvent("stage_start", { chapterId: dbChapterId, stage: "stage4_workers", formatProfileId: formatProfile.profileId });
    const builtCount = await this.runStage4ParallelWorkers(
      dbChapterId,
      opts.maxParallelWorkers ?? 6,
      Boolean(opts.useLiveLlm),
      formatProfile
    );

    // STAGE 4B: Chapter Supervisor (lightweight summary only -> transitions_manifest.json)
    this.emitEvent("stage_start", { chapterId: dbChapterId, stage: "stage4_supervisor" });
    const transitions = await this.runChapterSupervisor(
      dbChapterId,
      chapterKey,
      packetsDir,
      Boolean(opts.useLiveLlm),
      formatProfile
    );

    // STAGE 4C: Deterministic Slot Stitcher (places unrendered scenes into index.html)
    this.emitEvent("stage_start", { chapterId: dbChapterId, stage: "stage4_stitch" });
    mkdirSync(outputDir, { recursive: true });
    const stitch = stitchChapterComposition({
      chapterId: chapterKey,
      compositionId: `${opts.projectSlug}_${chapterKey.toLowerCase()}`,
      durationSec: indexJson.durationSec,
      packetsDir,
      outputDir,
      templateRegistry: this.templateRegistry,
      transitionsManifest: transitions,
    });

    this.emitEvent("chapter_complete", {
      chapterId: dbChapterId,
      sceneCount: stitch.sceneCount,
      indexHtmlPath: stitch.indexHtmlPath,
    });

    return {
      chapterKey,
      packetCount: indexJson.packetCount,
      builtCount,
      stitch,
    };
  }

  private async runStage2Routing(
    dbChapterId: string,
    packetsDir: string,
    useLiveLlm: boolean
  ): Promise<void> {
    const projectSlug = dbChapterId.split(":")[0] ?? dbChapterId;
    const formatProfile = loadProjectFormatProfile(this.repoRoot, projectSlug);
    const allowARoll =
      formatProfile.presenterPolicy.mode !== "none" &&
      formatProfile.allowedSceneTypes.includes("aroll_studio");
    const activeCatalog = this.sceneCatalog.filter((c) =>
      formatProfile.allowedSceneTypes.includes(c.sceneTypeId)
    );
    const effectiveCatalog = activeCatalog.length > 0 ? activeCatalog : this.sceneCatalog;
    const maxPresenterGap = formatProfile.presenterPolicy.maxGapSec ?? 25;

    const packets = this.db.listChapterPackets(dbChapterId);
    const specs = packets.map((p) => ({
      row: p,
      spec: JSON.parse(readFileSync(p.specPath, "utf8")) as ScenePacketSpec,
    }));

    let routedMap = new Map<
      string,
      { sceneType: SceneTypeId; selectedTemplateId?: string | null; buildMode: "template" | "custom" }
    >();

    if (useLiveLlm) {
      try {
        const compactList = specs.map(({ spec }) => ({
          sceneId: spec.sceneId,
          isHook: spec.isHook,
          durationSec: spec.durationSec,
          text: spec.narrationText.slice(0, 160),
          entities: spec.entities.map((e) => `${e.label}:${e.text}`).slice(0, 5),
        }));
        const res = await this.router.callStructured({
          tier: "tier1_fast_router",
          taskName: `scene_router_${dbChapterId}`,
          schema: RouterOutputSchema,
          messages: [
            {
              role: "system",
              content: formatProfile.prompts.routerSystemPrompt,
            },
            {
              role: "user",
              content: JSON.stringify({
                formatProfileId: formatProfile.profileId,
                category: formatProfile.category,
                presenterMode: formatProfile.presenterPolicy.mode,
                catalog: effectiveCatalog.map((c) => ({
                  sceneTypeId: c.sceneTypeId,
                  maxConsecutive: c.maxConsecutive,
                  preferredTemplates: c.preferredTemplates.slice(0, 5),
                })),
                scenes: compactList,
              }),
            },
          ],
        });
        for (const a of res.data.assignments) {
          routedMap.set(a.sceneId, a);
        }
      } catch {
        // Fall through to deterministic rhythm-diverse router
      }
    }

    // Narrative-Driven Semantic Classifier honoring active FormatProfile
    let lastType: SceneTypeId | null = null;
    let lastTemplate: string | null = null;
    let timeSinceARoll = 0;

    for (let i = 0; i < specs.length; i++) {
      const { row, spec } = specs[i];
      let chosen = routedMap.get(spec.sceneId);

      if (!chosen) {
        const txt = spec.narrationText.toLowerCase();
        const hasMoneyOrPct = spec.entities.some((e) => e.label === "MONEY" || e.label === "PERCENT") || /\$|\bbillion\b|\bmillion\b|%/.test(txt);
        const orgCount = spec.entities.filter((e) => e.label === "ORG").length;
        let st: SceneTypeId;
        let preferredContracts: Array<"stat_impact" | "chart_series" | "document_lines" | "network_nodes" | "timeline_events" | "kinetic_quote" | "terminal_ui" | "general"> = [];

        if (spec.isHook && i === 0) {
          st = "hook_montage";
          preferredContracts = hasMoneyOrPct ? ["stat_impact", "kinetic_quote"] : ["kinetic_quote"];
        } else if (/(sec|filing|disclosure|family office|regulator|banned|convicted|lawsuit|blacklisted|compliance|audit)/.test(txt)) {
          st = "evidence_dossier";
          preferredContracts = ["document_lines"];
        } else if (hasMoneyOrPct && /(crash|drop|plunge|wiped|vanished|fell|lost|value|exposure|swing|market)/.test(txt)) {
          st = "data_chart_crash";
          preferredContracts = ["stat_impact", "chart_series"];
        } else if (orgCount >= 2 || /(banks|lenders|syndicate|swaps|connected|credit|broker|prime)/.test(txt)) {
          st = "system_diagram";
          preferredContracts = ["network_nodes"];
        } else if (/(terminal|trading|screen|ticker|desk|margin call|tape|order)/.test(txt)) {
          st = "software_terminal";
          preferredContracts = ["terminal_ui"];
        } else if (/(nobody|secret|wrong|never|actually|\?)/.test(txt) && lastType !== "kinetic_statement") {
          st = "kinetic_statement";
          preferredContracts = ["kinetic_quote"];
        } else if (allowARoll && !spec.isHook && timeSinceARoll >= Math.max(14, maxPresenterGap - 10)) {
          st = "aroll_studio";
        } else {
          st = "cinematic_broll";
        }

        if (st === lastType && st !== "hook_montage" && !spec.isHook) {
          if (allowARoll && timeSinceARoll >= 14) {
            st = "aroll_studio";
          } else {
            st = lastType === "cinematic_broll" ? "kinetic_statement" : "cinematic_broll";
          }
        }

        if (!effectiveCatalog.some((c) => c.sceneTypeId === st)) {
          st = effectiveCatalog[i % effectiveCatalog.length].sceneTypeId;
        }

        const cat: SceneTypeCatalogEntry =
          effectiveCatalog.find((c) => c.sceneTypeId === st) ?? this.sceneCatalog[0];
        const bestTpl: RegisteredTemplate | undefined =
          st === "aroll_studio" || st === "cinematic_broll"
            ? undefined
            : this.templateRegistry.findBestForDuration(
                cat.preferredTemplates,
                spec.durationSec,
                lastTemplate,
                preferredContracts
              );
        const selectedTplId: string | null = bestTpl ? bestTpl.id : null;
        chosen = {
          sceneType: st,
          selectedTemplateId: selectedTplId,
          buildMode: selectedTplId ? "template" : "custom",
        };
      }

      if (chosen.sceneType === "aroll_studio") {
        timeSinceARoll = 0;
      } else {
        timeSinceARoll += spec.durationSec;
      }
      lastType = chosen.sceneType;
      lastTemplate = chosen.selectedTemplateId ?? null;

      spec.sceneType = chosen.sceneType;
      spec.selectedTemplateId = chosen.selectedTemplateId ?? undefined;
      spec.buildMode = chosen.buildMode;
      writeFileSync(row.specPath, JSON.stringify(spec, null, 2) + "\n", "utf8");
      this.db.updatePacketState(row.id, {
        status: "routed",
        sceneType: chosen.sceneType,
        templateId: chosen.selectedTemplateId ?? null,
        buildMode: chosen.buildMode,
      });
    }
  }

  private async runStage2AssetPlanning(
    dbChapterId: string,
    packetsDir: string,
    projectDir: string
  ): Promise<void> {
    const packets = this.db.listChapterPackets(dbChapterId);
    const standingPoses = [
      "assets/tv-head/standing/STAND_02.png",
      "assets/tv-head/standing/STAND_03.png",
      "assets/tv-head/standing/STAND_05.png",
      "assets/tv-head/standing/STAND_08.png",
      "assets/tv-head/standing/STAND_10.png",
    ];
    let standIdx = 0;

    for (const row of packets) {
      if (row.status === "built") continue;
      const spec = JSON.parse(readFileSync(row.specPath, "utf8")) as ScenePacketSpec;
      const reqs: Array<Record<string, unknown>> = [];

      if (spec.sceneType === "aroll_studio") {
        if (spec.durationSec <= 4.5 && standIdx < standingPoses.length) {
          const poseRef = standingPoses[standIdx++];
          this.db.recordAssetUsage({
            chapterId: dbChapterId,
            sceneId: spec.sceneId,
            assetKey: `standing:${poseRef}:${spec.sceneId}`,
            assetType: "brand_kit_standing",
          });
          reqs.push({
            requestId: `${spec.sceneId}_AROLL`,
            slotRole: "aroll_standing_png",
            assetType: "brand_kit_standing",
            brandKitRef: poseRef,
            rationale: "Quick emphasis A-Roll beat using approved transparent standing PNG.",
          });
        } else {
          const cursor = this.db.getAndAdvanceARollCursor(dbChapterId, spec.durationSec);
          const slice = selectTalkingSegment(spec.durationSec, cursor);
          this.db.recordAssetUsage({
            chapterId: dbChapterId,
            sceneId: spec.sceneId,
            assetKey: `aroll:${slice.clipId}@${slice.startOffsetSec}`,
            assetType: "brand_kit_aroll",
            arollOffsetSec: slice.startOffsetSec,
          });
          reqs.push({
            requestId: `${spec.sceneId}_AROLL`,
            slotRole: "aroll_clip",
            assetType: "brand_kit_aroll",
            brandKitRef: slice.transparentWebmPath,
            arollOffsetSec: slice.startOffsetSec,
            arollMirrored: slice.mirrored,
            rationale: `Unique non-repeating talking slice [${slice.startOffsetSec}s..${slice.endOffsetSec}s] from 1080p VP9 master.`,
          });
        }
      } else {
        const keywords = spec.entities.map((e) => e.text).slice(0, 3).join(" ") || spec.sceneType || "documentary finance";
        reqs.push({
          requestId: `${spec.sceneId}_BG`,
          slotRole: "background_video",
          assetType: "stock_video",
          query: keywords,
          rationale: `Contextual visual backing for ${spec.sceneType} (${spec.sceneId}).`,
        });
      }

      const payload = MediaRequestsSchema.parse({
        schemaVersion: "propaganda.media-requests.v1",
        sceneId: spec.sceneId,
        chapterId: spec.chapterId,
        requests: reqs,
      });

      const reqPath = join(packetsDir, spec.sceneId, "requirements", "media_requests.json");
      writeFileSync(reqPath, JSON.stringify(payload, null, 2) + "\n", "utf8");
      this.db.updatePacketState(row.id, { status: "assets_ready" });
    }

    // Export asset_usage_ledger.json snapshot for gatekeeper.py
    const ledgerPath = join(packetsDir, "asset_usage_ledger.json");
    writeFileSync(
      ledgerPath,
      JSON.stringify(
        {
          schemaVersion: "propaganda.asset-usage-ledger.v1",
          chapterId: dbChapterId,
          entries: this.db.listChapterAssets(dbChapterId),
        },
        null,
        2
      ) + "\n",
      "utf8"
    );
  }

  private async runStage4ParallelWorkers(
    dbChapterId: string,
    maxParallel: number,
    useLiveLlm: boolean,
    formatProfile: FormatProfile
  ): Promise<number> {
    let builtCount = 0;

    const workerLoop = async (workerIdx: number): Promise<void> => {
      while (true) {
        const pkt = this.db.claimNextPacketForBuild(dbChapterId);
        if (!pkt) break;

        try {
          const spec = JSON.parse(readFileSync(pkt.specPath, "utf8")) as ScenePacketSpec;
          const pktDir = join(pkt.specPath, "..");
          let output: SceneModuleOutput;
          let workerModel = "deterministic_local";
          let critiqueScore = 92;

          if (useLiveLlm) {
            const tpl = spec.selectedTemplateId
              ? this.templateRegistry.get(spec.selectedTemplateId)
              : undefined;
            const res = await this.router.generateCritiqueRefine({
              taskName: `scene_worker_${spec.sceneId}`,
              workerTier: "tier2_scene_workers",
              criticTier: "tier2_scene_workers",
              escalationTier: "tier3_heavy_directors",
              outputSchema: SceneModuleOutputSchema,
              critiqueSchema: SceneCritiqueSchema,
              spreadIndex: workerIdx - 1,
              buildMessages: [
                {
                  role: "system",
                  content: formatProfile.prompts.sceneWorkerSystemPrompt,
                },
                {
                  role: "user",
                  content: JSON.stringify({
                    formatProfileId: formatProfile.profileId,
                    category: formatProfile.category,
                    aspectRatio: formatProfile.visualPolicy.aspectRatio,
                    sceneSpec: {
                      sceneId: spec.sceneId,
                      sceneType: spec.sceneType,
                      durationSec: spec.durationSec,
                      narrationText: spec.narrationText,
                      entities: spec.entities,
                      activeTriggers: spec.activeTriggers,
                    },
                    template: tpl
                      ? {
                          id: tpl.id,
                          naturalDurationSec: tpl.naturalDurationSec,
                          schema: tpl.schema,
                          defaultConfig: tpl.defaultConfig,
                        }
                      : null,
                  }),
                },
              ],
              makeCritiqueMessages: (cand) => [
                {
                  role: "system",
                  content: `You are a cross-family PROPAGANDA Scene Critic. Score 0-100. Rubric: ${formatProfile.prompts.qaRubric} Deduct 40 points if templateConfig still contains any default placeholder text instead of real facts from sceneSpec.narrationText. Return strict JSON.`,
                },
                { role: "user", content: JSON.stringify({ narrationText: spec.narrationText, entities: spec.entities, candidate: cand }) },
              ],
              makeRefineMessages: (cand, crit) => [
                {
                  role: "system",
                  content: "Fix all critique issues and return improved SceneModuleOutput JSON.",
                },
                { role: "user", content: JSON.stringify({ spec, candidate: cand, critique: crit }) },
              ],
            });
            output = res.output.data;
            workerModel = `${res.output.provider}/${res.output.model}`;
            critiqueScore = res.critique.data.score;
          } else {
            const tpl = spec.selectedTemplateId
              ? this.templateRegistry.get(spec.selectedTemplateId)
              : undefined;
            output = SceneModuleOutputSchema.parse({
              schemaVersion: "propaganda.scene-module.v1",
              sceneId: spec.sceneId,
              mode: tpl ? "template" : "custom",
              templateId: tpl?.id,
              templateConfig: tpl
                ? this.templateRegistry.populateConfigFromNarration(tpl.id, spec)
                : undefined,
              cameraPreset: spec.sceneType === "aroll_studio" ? "studio_breath" : spec.isHook ? "cut_zoom_in" : "wide_push",
              openingVisual: spec.clauses[0]?.text.slice(0, 72) ?? spec.narrationText.slice(0, 72),
              closingVisual: spec.clauses[spec.clauses.length - 1]?.text.slice(0, 72) ?? spec.narrationText.slice(-72),
              appliedTriggerIds: spec.activeTriggers.map((t) => t.triggerId),
            });
          }

          const modPath = join(pktDir, "scene.module.json");
          writeFileSync(modPath, JSON.stringify(output, null, 2) + "\n", "utf8");
          this.db.updatePacketState(pkt.id, {
            status: "built",
            workerModel,
            critiqueScore,
            modulePath: modPath,
          });
          builtCount++;
          this.emitEvent("packet_built", {
            workerIdx,
            sceneId: spec.sceneId,
            mode: output.mode,
            workerModel,
            critiqueScore,
          });
        } catch (err) {
          this.db.updatePacketState(pkt.id, { status: "failed" });
          this.emitEvent("packet_failed", {
            workerIdx,
            packetId: pkt.id,
            error: err instanceof Error ? err.message : String(err),
          });
        }
      }
    };

    const concurrency = Math.max(1, Math.min(8, maxParallel));
    await Promise.all(Array.from({ length: concurrency }, (_, i) => workerLoop(i + 1)));
    return builtCount;
  }

  private async runChapterSupervisor(
    dbChapterId: string,
    chapterKey: string,
    packetsDir: string,
    useLiveLlm: boolean,
    formatProfile: FormatProfile
  ): Promise<TransitionsManifest> {
    const packets = this.db.listChapterPackets(dbChapterId);
    const lightweightSummary = packets.map((p) => {
      const spec = JSON.parse(readFileSync(p.specPath, "utf8")) as ScenePacketSpec;
      const mod =
        p.modulePath && existsSync(p.modulePath)
          ? (JSON.parse(readFileSync(p.modulePath, "utf8")) as SceneModuleOutput)
          : null;
      return {
        sceneId: spec.sceneId,
        isHook: spec.isHook,
        durationSec: spec.durationSec,
        sceneType: spec.sceneType,
        openingVisual: mod?.openingVisual ?? "",
        closingVisual: mod?.closingVisual ?? "",
        pauseAfterMs: spec.pauseAfterMs,
      };
    });

    let manifest: TransitionsManifest;
    if (useLiveLlm) {
      try {
        const res = await this.router.callStructured({
          tier: "tier3_heavy_directors",
          taskName: `chapter_supervisor_${chapterKey}`,
          schema: TransitionsManifestSchema,
          messages: [
            {
              role: "system",
              content: formatProfile.prompts.supervisorSystemPrompt,
            },
            {
              role: "user",
              content: JSON.stringify({
                chapterId: chapterKey,
                formatProfileId: formatProfile.profileId,
                pacingProfile: formatProfile.pacingProfile,
                scenes: lightweightSummary,
              }),
            },
          ],
        });
        manifest = res.data;
      } catch {
        manifest = this.buildDeterministicTransitions(chapterKey, lightweightSummary);
      }
    } else {
      manifest = this.buildDeterministicTransitions(chapterKey, lightweightSummary);
    }

    writeFileSync(
      join(packetsDir, "transitions_manifest.json"),
      JSON.stringify(manifest, null, 2) + "\n",
      "utf8"
    );
    return manifest;
  }

  private buildDeterministicTransitions(
    chapterKey: string,
    summary: Array<{
      sceneId: string;
      isHook: boolean;
      sceneType?: string;
      pauseAfterMs: number;
    }>
  ): TransitionsManifest {
    return TransitionsManifestSchema.parse({
      schemaVersion: "propaganda.transitions-manifest.v1",
      chapterId: chapterKey,
      supervisorSummary: `Auto-directed ${summary.length} scene transitions with Hook whip/flash pacing and A-Roll cross-dissolve continuity.`,
      transitions: summary.map((s, idx) => ({
        sceneId: s.sceneId,
        transitionIn:
          idx === 0
            ? "fade"
            : s.isHook
              ? idx % 2 === 0
                ? "whip"
                : "cut_zoom"
              : s.sceneType === "aroll_studio"
                ? "cross_dissolve"
                : "hard_cut",
        durationMs: s.isHook ? 180 : s.sceneType === "aroll_studio" ? 320 : 120,
        audioBridge: s.pauseAfterMs >= 400 ? "j_cut" : "none",
      })),
    });
  }

  public close(): void {
    this.router.close();
    this.db.close();
  }
}
