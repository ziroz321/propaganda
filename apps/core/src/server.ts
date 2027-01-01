import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import Fastify from "fastify";
import cors from "@fastify/cors";
import { PropagandaWorkflowEngine } from "./engine/dag-runner.js";
import {
  createProjectScaffold,
  runStage0Scriptwriter,
  runStage0StoryArchitect,
  runStage0VoiceoverAndTimeScript,
} from "./engine/stage0-creator.js";
import {
  buildSubShotsForScene,
  stitchChapterComposition,
} from "./engine/slot-stitcher.js";
import {
  deriveFormatProfileFromStyleDna,
  listBrandKits,
  listFormatProfiles,
  writeProjectFormatProfile,
} from "./engine/format-loader.js";
import { StyleDnaSchema, type SceneModuleOutput, type ScenePacketSpec } from "@propaganda/schemas";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PROPAGANDA_CORE_PORT ?? 4100);
const REPO_ROOT = process.env.PROPAGANDA_REPO_ROOT ?? resolve(__dirname, "../../..");

export async function startCoreServer() {
  const app = Fastify({ logger: false });
  await app.register(cors, { origin: true });

  const engine = new PropagandaWorkflowEngine({ repoRoot: REPO_ROOT });
  const studioHtmlPath = resolve(__dirname, "../public/studio.html");

  app.get("/", async (_req, reply) => {
    const html = readFileSync(studioHtmlPath, "utf8");
    reply.type("text/html; charset=utf-8").send(html);
  });

  app.get("/api/health", async () => ({
    ok: true,
    service: "@propaganda/core",
    repoRoot: REPO_ROOT,
    templateCount: engine.templateRegistry.listAll().length,
  }));

  app.get("/api/projects", async () => ({
    projects: engine.db.listProjects(),
  }));

  app.get("/api/formats", async () => ({
    formats: listFormatProfiles(REPO_ROOT),
  }));

  app.get("/api/brand-kits", async () => ({
    brandKits: listBrandKits(REPO_ROOT),
  }));

  app.post<{
    Body: {
      styleDnaPath: string;
      projectSlug?: string;
      profileId?: string;
      label?: string;
      language?: string;
      allowMusic?: boolean;
      presenterMode?: "none" | "tv-head" | "talking-head" | "avatar";
    };
  }>("/api/formats/derive-from-reference", async (req, reply) => {
    const absPath = resolve(REPO_ROOT, req.body.styleDnaPath);
    if (!absPath.startsWith(resolve(REPO_ROOT)) || !existsSync(absPath)) {
      return reply.code(404).send({ error: "style_dna_not_found", path: req.body.styleDnaPath });
    }
    const dna = StyleDnaSchema.parse(JSON.parse(readFileSync(absPath, "utf8")));
    const profile = deriveFormatProfileFromStyleDna(dna, {
      repoRoot: REPO_ROOT,
      profileId: req.body.profileId,
      label: req.body.label,
      language: req.body.language,
      allowMusicOverride: req.body.allowMusic,
      presenterModeOverride: req.body.presenterMode,
      derivedFromStyleDnaPath: req.body.styleDnaPath,
    });
    let savedPath: string | null = null;
    if (req.body.projectSlug) {
      savedPath = writeProjectFormatProfile(join(REPO_ROOT, "projects", req.body.projectSlug), profile);
    }
    return { ok: true, profile, savedPath };
  });

  app.get("/api/templates", async () => ({
    count: engine.templateRegistry.listAll().length,
    templates: engine.templateRegistry.listAll().map((t) => ({
      id: t.id,
      name: t.name,
      category: t.category,
      engine: t.engine,
      naturalDurationSec: t.naturalDurationSec,
      activeWindowSec: t.activeWindowSec,
      description: t.description,
      defaultConfig: t.defaultConfig,
      contactSheetUrl: `/templates-assets/${t.id}/contact-sheet.png`,
    })),
  }));

  app.get<{ Params: { templateId: string } }>(
    "/templates-assets/:templateId/contact-sheet.png",
    async (req, reply) => {
      const tpl = engine.templateRegistry.get(req.params.templateId);
      if (!tpl) return reply.code(404).send({ error: "template_not_found" });
      const imgPath = join(tpl.dirPath, "preview", "contact-sheet.png");
      if (!existsSync(imgPath)) return reply.code(404).send({ error: "contact_sheet_not_found" });
      return reply.type("image/png").send(readFileSync(imgPath));
    }
  );

  // Live compiled template preview endpoint (used by Studio UI 16:9 scrubber!)
  app.get<{ Params: { templateId: string }; Querystring: { cfg?: string } }>(
    "/preview/template/:templateId",
    async (req, reply) => {
      const tpl = engine.templateRegistry.get(req.params.templateId);
      if (!tpl) return reply.code(404).send("Template not found");
      let customCfg: Record<string, unknown> = {};
      if (req.query.cfg) {
        try {
          customCfg = JSON.parse(req.query.cfg) as Record<string, unknown>;
        } catch {
          // ignore malformed query json
        }
      }
      const merged = { ...tpl.defaultConfig, ...customCfg };
      const rawHtml = readFileSync(tpl.templateHtmlPath, "utf8");
      const injection = `window.__PROPAGANDA_CONFIG__ = ${JSON.stringify(merged)};`;
      const compiled = rawHtml.includes("/*__PROPAGANDA_CONFIG__*/")
        ? rawHtml.replace("/*__PROPAGANDA_CONFIG__*/", injection)
        : rawHtml.replace("<script>", `<script>\n${injection}\n`);
      return reply.type("text/html; charset=utf-8").send(compiled);
    }
  );

  app.get<{ Params: { project: string; chapter: string } }>(
    "/api/packets/:project/:chapter",
    async (req, reply) => {
      const packetsDir = join(
        REPO_ROOT,
        "projects",
        req.params.project,
        "packets",
        req.params.chapter.toLowerCase()
      );
      const indexPath = join(packetsDir, "packets_index.json");
      if (!existsSync(indexPath)) {
        return reply.code(404).send({ error: "packets_not_found", packetsDir });
      }
      const indexData = JSON.parse(readFileSync(indexPath, "utf8")) as {
        chapterId: string;
        durationSec: number;
        packets: Array<{ sceneId: string; orderIndex: number }>;
      };

      const packets = indexData.packets.map((p) => {
        const pktDir = join(packetsDir, p.sceneId);
        const spec = JSON.parse(
          readFileSync(join(pktDir, "scene_spec.json"), "utf8")
        ) as ScenePacketSpec;
        const modPath = join(pktDir, "scene.module.json");
        const mod = existsSync(modPath)
          ? (JSON.parse(readFileSync(modPath, "utf8")) as SceneModuleOutput)
          : null;
        const resAssetsPath = join(pktDir, "assets", "resolved_assets.json");
        const assets = existsSync(resAssetsPath)
          ? (JSON.parse(readFileSync(resAssetsPath, "utf8")).assets ?? [])
          : [];
        const hasARoll = assets.some(
          (a: { assetType?: string }) =>
            a.assetType === "brand_kit_aroll" || a.assetType === "brand_kit_standing"
        );
        const computedShots = mod
          ? buildSubShotsForScene(spec, mod, hasARoll, engine.templateRegistry)
          : [];
        return { spec, module: mod, assets, subShots: computedShots };
      });

      return {
        project: req.params.project,
        chapterId: indexData.chapterId,
        durationSec: indexData.durationSec,
        sceneTypes: engine.sceneCatalog,
        packets,
      };
    }
  );

  app.put<{
    Params: { project: string; chapter: string; sceneId: string };
    Body: {
      sceneType?: string;
      mode?: "template" | "custom";
      templateId?: string | null;
      templateConfig?: Record<string, unknown>;
      templateOffsetSec?: number;
      templateSpeed?: number;
      overlayTitle?: string;
      activeTriggers?: ScenePacketSpec["activeTriggers"];
    };
  }>("/api/packets/:project/:chapter/:sceneId", async (req, reply) => {
    const pktDir = join(
      REPO_ROOT,
      "projects",
      req.params.project,
      "packets",
      req.params.chapter.toLowerCase(),
      req.params.sceneId
    );
    const specPath = join(pktDir, "scene_spec.json");
    if (!existsSync(specPath)) return reply.code(404).send({ error: "packet_not_found" });

    const spec = JSON.parse(readFileSync(specPath, "utf8")) as ScenePacketSpec;
    if (req.body.sceneType) spec.sceneType = req.body.sceneType as ScenePacketSpec["sceneType"];
    if (req.body.mode) spec.buildMode = req.body.mode;
    if (req.body.templateId !== undefined) {
      spec.selectedTemplateId = req.body.templateId ?? undefined;
    }
    if (req.body.activeTriggers) {
      spec.activeTriggers = req.body.activeTriggers;
    }
    writeFileSync(specPath, JSON.stringify(spec, null, 2) + "\n", "utf8");

    const modPath = join(pktDir, "scene.module.json");
    const existingMod: SceneModuleOutput = existsSync(modPath)
      ? (JSON.parse(readFileSync(modPath, "utf8")) as SceneModuleOutput)
      : {
          schemaVersion: "propaganda.scene-module.v1",
          sceneId: spec.sceneId,
          mode: req.body.mode ?? "template",
          cameraPreset: "wide_push",
          openingVisual: "edited",
          closingVisual: "edited",
          appliedTriggerIds: [],
        };

    if (req.body.mode) existingMod.mode = req.body.mode;
    if (req.body.templateId !== undefined) {
      existingMod.templateId = req.body.templateId ?? undefined;
    }
    if (req.body.templateConfig) existingMod.templateConfig = req.body.templateConfig;
    if (req.body.templateOffsetSec !== undefined) {
      existingMod.templateOffsetSec = Number(req.body.templateOffsetSec);
    }
    if (req.body.templateSpeed !== undefined) {
      existingMod.templateSpeed = Number(req.body.templateSpeed);
    }
    if (req.body.overlayTitle !== undefined) {
      existingMod.overlayTitle = req.body.overlayTitle || undefined;
    }
    writeFileSync(modPath, JSON.stringify(existingMod, null, 2) + "\n", "utf8");

    return { ok: true, spec, module: existingMod };
  });

  app.post<{
    Params: { project: string; chapter: string; sceneId: string };
    Body: { templateId: string };
  }>("/api/packets/:project/:chapter/:sceneId/autofill", async (req, reply) => {
    const pktDir = join(
      REPO_ROOT,
      "projects",
      req.params.project,
      "packets",
      req.params.chapter.toLowerCase(),
      req.params.sceneId
    );
    const specPath = join(pktDir, "scene_spec.json");
    if (!existsSync(specPath)) return reply.code(404).send({ error: "packet_not_found" });
    const spec = JSON.parse(readFileSync(specPath, "utf8")) as ScenePacketSpec;
    const populated = engine.templateRegistry.populateConfigFromNarration(req.body.templateId, spec);
    return { ok: true, templateConfig: populated };
  });

  app.post<{ Params: { project: string; chapter: string } }>(
    "/api/chapters/:project/:chapter/stitch",
    async (req, reply) => {
      const chLower = req.params.chapter.toLowerCase();
      const packetsDir = join(REPO_ROOT, "projects", req.params.project, "packets", chLower);
      const outputDir = join(REPO_ROOT, "projects", req.params.project, "scenes", `${chLower}_core`);
      const indexPath = join(packetsDir, "packets_index.json");
      if (!existsSync(indexPath)) return reply.code(404).send({ error: "packets_not_found" });

      const idx = JSON.parse(readFileSync(indexPath, "utf8")) as {
        chapterId: string;
        durationSec: number;
      };
      const trPath = join(packetsDir, "transitions_manifest.json");
      const transitions = existsSync(trPath)
        ? JSON.parse(readFileSync(trPath, "utf8"))
        : undefined;

      const res = stitchChapterComposition({
        chapterId: idx.chapterId,
        compositionId: `${req.params.project}_${chLower}`,
        durationSec: idx.durationSec,
        packetsDir,
        outputDir,
        templateRegistry: engine.templateRegistry,
        transitionsManifest: transitions,
      });
      return { ok: true, ...res };
    }
  );

  // Serve stitched chapter files (index.html, mounted_templates/*, media/*) for Full-Chapter Studio Playback
  app.get<{ Params: { project: string; chapter: string; "*": string } }>(
    "/chapter-preview/:project/:chapter/*",
    async (req, reply) => {
      const chLower = req.params.chapter.toLowerCase();
      const rel = req.params["*"] || "index.html";
      const baseDir = resolve(REPO_ROOT, "projects", req.params.project, "scenes", `${chLower}_core`);
      const filePath = resolve(baseDir, rel);
      if (!filePath.startsWith(baseDir) || !existsSync(filePath)) {
        return reply.code(404).send("File not found");
      }
      const ext = filePath.split(".").pop()?.toLowerCase() ?? "";
      const mimeMap: Record<string, string> = {
        html: "text/html; charset=utf-8",
        js: "application/javascript; charset=utf-8",
        css: "text/css; charset=utf-8",
        mp4: "video/mp4",
        webm: "video/webm",
        png: "image/png",
        jpg: "image/jpeg",
        jpeg: "image/jpeg",
        json: "application/json",
      };
      return reply.type(mimeMap[ext] ?? "application/octet-stream").send(readFileSync(filePath));
    }
  );

  // Serve chapter master audio (chXX_master.wav) synced to Full-Chapter Preview
  app.get<{ Params: { project: string; chapter: string } }>(
    "/chapter-audio/:project/:chapter",
    async (req, reply) => {
      const chLower = req.params.chapter.toLowerCase();
      const wavPath = join(REPO_ROOT, "projects", req.params.project, "audio", "sfx", `${chLower}_master.wav`);
      if (!existsSync(wavPath)) return reply.code(404).send("Audio not found");
      return reply.type("audio/wav").send(readFileSync(wavPath));
    }
  );

  // Trigger live OmniRoute AI pipeline asynchronously with SSE progress
  app.post<{
    Params: { project: string; chapter: string };
    Body?: { mode?: "auto-pilot" | "interactive" };
  }>("/api/chapters/:project/:chapter/run-live", async (req) => {
    const projectSlug = req.params.project;
    const chapterId = req.params.chapter.toUpperCase();
    const mode = req.body?.mode ?? "auto-pilot";

    // Run asynchronously so UI gets instant response + live SSE events
    engine
      .runChapterPipeline({
        projectSlug,
        chapterId,
        mode,
        useLiveLlm: true,
      })
      .catch((err) => {
        engine.emit("event", {
          type: "pipeline_error",
          ts: new Date().toISOString(),
          chapterId: `${projectSlug}:${chapterId}`,
          error: err instanceof Error ? err.message : String(err),
        });
      });

    return { ok: true, started: true, projectSlug, chapterId, mode };
  });

  // Trigger HyperFrames 360p/1080p render + FFmpeg audio mux + gate-render with live SSE progress
  app.post<{
    Params: { project: string; chapter: string };
    Body?: { quality?: "draft" | "standard" };
  }>("/api/chapters/:project/:chapter/render", async (req, reply) => {
    const projectSlug = req.params.project;
    const chLower = req.params.chapter.toLowerCase();
    const quality = req.body?.quality ?? "draft";
    const sceneDir = join(REPO_ROOT, "projects", projectSlug, "scenes", `${chLower}_core`);
    const rendersDir = join(REPO_ROOT, "projects", projectSlug, "renders");
    const rawVideo = join(rendersDir, `${chLower}_studio_video.mp4`);
    const finalVideo = join(rendersDir, `${chLower}_studio_360p.mp4`);
    const audioWav = join(REPO_ROOT, "projects", projectSlug, "audio", "sfx", `${chLower}_master.wav`);

    if (!existsSync(join(sceneDir, "index.html"))) {
      return reply.code(404).send({ error: "stitched_chapter_not_found" });
    }

    const env = {
      ...process.env,
      HYPERFRAMES_BROWSER_PATH:
        process.env.HYPERFRAMES_BROWSER_PATH ??
        "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
      HYPERFRAMES_RENDER_LOCK: "off",
    };

    const child = spawn(
      "npx",
      [
        "--prefix",
        "engines/hyperframes",
        "hyperframes",
        "render",
        sceneDir,
        "--output",
        rawVideo,
        "--fps",
        "24",
        "--quality",
        quality,
        "--sdr",
      ],
      { cwd: REPO_ROOT, env, shell: true }
    );

    engine.emit("event", {
      type: "render_start",
      ts: new Date().toISOString(),
      chapter: chLower,
      quality,
    });

    child.stdout.on("data", (buf: Buffer) => {
      const txt = buf.toString("utf8");
      for (const line of txt.split(/\r?\n/)) {
        if (line.startsWith("@hf-progress ")) {
          try {
            const p = JSON.parse(line.slice("@hf-progress ".length));
            engine.emit("event", { type: "render_progress", ts: new Date().toISOString(), ...p });
          } catch {}
        }
      }
    });

    child.on("close", (code) => {
      if (code !== 0 || !existsSync(rawVideo)) {
        engine.emit("event", {
          type: "render_error",
          ts: new Date().toISOString(),
          code,
        });
        return;
      }
      // Mux master audio if available
      if (existsSync(audioWav)) {
        const mux = spawn(
          "ffmpeg",
          [
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            rawVideo,
            "-i",
            audioWav,
            "-map",
            "0:v:0",
            "-map",
            "1:a:0",
            "-c:v",
            "copy",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-shortest",
            finalVideo,
          ],
          { cwd: REPO_ROOT }
        );
        mux.on("close", () => {
          engine.emit("event", {
            type: "render_complete",
            ts: new Date().toISOString(),
            videoUrl: `/chapter-render/${projectSlug}/${chLower}`,
            outputPath: finalVideo,
          });
        });
      } else {
        engine.emit("event", {
          type: "render_complete",
          ts: new Date().toISOString(),
          videoUrl: `/chapter-render/${projectSlug}/${chLower}`,
          outputPath: rawVideo,
        });
      }
    });

    return { ok: true, started: true, quality };
  });

  app.get<{ Params: { project: string; chapter: string } }>(
    "/chapter-render/:project/:chapter",
    async (req, reply) => {
      const chLower = req.params.chapter.toLowerCase();
      const mp4 = join(
        REPO_ROOT,
        "projects",
        req.params.project,
        "renders",
        `${chLower}_studio_360p.mp4`
      );
      if (!existsSync(mp4)) return reply.code(404).send("Rendered MP4 not found");
      return reply.type("video/mp4").send(readFileSync(mp4));
    }
  );

  // STAGE 0 Endpoints: Idea/Topic (+ FormatProfile or Reference style-dna.json) -> Story -> Script -> TTS -> TimeScript -> Stage 1-4
  app.post<{
    Body: {
      slug: string;
      topic: string;
      sourceUrl?: string;
      targetDurationMin?: number;
      targetDurationSec?: number;
      formatProfileId?: string;
      brandKitId?: string;
      language?: string;
      allowMusic?: boolean;
      referenceStyleDnaPath?: string;
      generateBlueprint?: boolean;
    };
  }>("/api/stage0/create", async (req) => {
    if (req.body.generateBlueprint) {
      const blueprint = await runStage0StoryArchitect(engine, req.body);
      return { ok: true, slug: blueprint.slug, blueprint };
    }
    const scaffold = createProjectScaffold(engine, req.body);
    return { ok: true, ...scaffold };
  });

  app.post<{
    Params: { project: string; chapter: string };
  }>("/api/stage0/:project/script/:chapter", async (req) => {
    const res = await runStage0Scriptwriter(engine, {
      slug: req.params.project,
      chapterId: req.params.chapter,
    });
    return { ok: true, ...res };
  });

  app.post<{
    Params: { project: string; chapter: string };
    Body?: { voice?: string; language?: string };
  }>("/api/stage0/:project/voiceover/:chapter", async (req) => {
    const res = runStage0VoiceoverAndTimeScript(engine, {
      slug: req.params.project,
      chapterId: req.params.chapter,
      voice: req.body?.voice,
      language: req.body?.language,
    });
    return { ok: true, ...res };
  });

  app.post<{
    Body: {
      slug: string;
      topic: string;
      targetDurationMin?: number;
      targetDurationSec?: number;
      formatProfileId?: string;
      brandKitId?: string;
      language?: string;
      allowMusic?: boolean;
      referenceStyleDnaPath?: string;
      voice?: string;
      runVisualPipeline?: boolean;
    };
  }>("/api/stage0/full-chapter", async (req) => {
    const {
      slug,
      topic,
      targetDurationMin,
      targetDurationSec,
      formatProfileId,
      brandKitId,
      language,
      allowMusic,
      referenceStyleDnaPath,
      voice,
      runVisualPipeline,
    } = req.body;
    (async () => {
      try {
        const bp = await runStage0StoryArchitect(engine, {
          slug,
          topic,
          targetDurationMin,
          targetDurationSec,
          formatProfileId,
          brandKitId,
          language,
          allowMusic,
          referenceStyleDnaPath,
        });
        const chId = bp.chapters[0]?.chapterId ?? "CH01";
        await runStage0Scriptwriter(engine, { slug: bp.slug, chapterId: chId });
        runStage0VoiceoverAndTimeScript(engine, {
          slug: bp.slug,
          chapterId: chId,
          voice,
          language,
        });
        if (runVisualPipeline !== false) {
          await engine.runChapterPipeline({
            projectSlug: bp.slug,
            chapterId: chId,
            mode: "auto-pilot",
            useLiveLlm: false,
          });
        }
      } catch (err) {
        engine.emit("event", {
          type: "pipeline_error",
          ts: new Date().toISOString(),
          error: err instanceof Error ? err.message : String(err),
        });
      }
    })();
    return { ok: true, started: true, slug };
  });

  app.get("/api/quotas", async () => ({
    quotas: engine.router.quotas.listAll(),
  }));

  app.get("/api/events", async (req, reply) => {
    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    const onEvent = (evt: Record<string, unknown>) => {
      reply.raw.write(`data: ${JSON.stringify(evt)}\n\n`);
    };
    engine.on("event", onEvent);
    req.raw.on("close", () => {
      engine.off("event", onEvent);
    });
    return reply;
  });

  await app.listen({ port: PORT, host: "127.0.0.1" });
  console.log(`PROPAGANDA Core Studio running at http://127.0.0.1:${PORT}`);
  return { app, engine };
}

if (import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, "/")}`) {
  startCoreServer().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
