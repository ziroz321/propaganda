import { existsSync, mkdirSync, readFileSync, writeFileSync, linkSync, copyFileSync, unlinkSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import type {
  ActiveTriggerSchema,
  SceneModuleOutput,
  ScenePacketSpec,
  SubShotSpec,
  TransitionsManifest,
} from "@propaganda/schemas";
import type { z } from "zod";
import type { TemplateRegistry } from "./template-registry.js";

type ActiveTrigger = z.infer<typeof ActiveTriggerSchema>;

function safeLink(src: string, dst: string): void {
  if (existsSync(dst)) {
    try {
      unlinkSync(dst);
    } catch {
      // ignore
    }
  }
  try {
    linkSync(src, dst);
  } catch {
    copyFileSync(src, dst);
  }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Compiles one of the 39 ready-made HyperFrames templates (`templates/<id>/template.html`)
 * at its natural duration (NEVER stretched into slow-motion!).
 */
export function compileMountedTemplate(params: {
  templateRegistry: TemplateRegistry;
  templateId: string;
  config: Record<string, unknown>;
  durationSec: number;
  outFilePath: string;
  brandKitRoot?: string;
  mediaDir?: string;
}): { compositionId: string; relativeSrc: string; naturalDurationSec: number } {
  const tpl = params.templateRegistry.get(params.templateId);
  if (!tpl) {
    throw new Error(`Template '${params.templateId}' not found in TemplateRegistry`);
  }
  const naturalDurationSec = tpl.naturalDurationSec;
  const merged: Record<string, unknown> = {
    ...tpl.defaultConfig,
    ...params.config,
    durationSec: naturalDurationSec,
  };

  // Resolve any `@brand-kit/...` asset paths inside templateConfig so HyperFrames never 404s
  if (params.brandKitRoot && params.mediaDir) {
    for (const [k, v] of Object.entries(merged)) {
      if (typeof v === "string" && v.startsWith("@brand-kit/")) {
        const rel = v.slice("@brand-kit/".length);
        const candidates = [
          join(params.brandKitRoot, "assets", rel),
          join(params.brandKitRoot, rel),
        ];
        const found = candidates.find((p) => existsSync(p));
        if (found) {
          const dstName = `bk_${basename(found)}`;
          safeLink(found, join(params.mediaDir, dstName));
          merged[k] = `../media/${dstName}`;
        } else {
          merged[k] = "";
        }
      }
    }
  }

  const rawHtml = readFileSync(tpl.templateHtmlPath, "utf8");
  const injection = `window.__PROPAGANDA_CONFIG__ = ${JSON.stringify(merged)};`;
  const compiled = rawHtml.includes("/*__PROPAGANDA_CONFIG__*/")
    ? rawHtml.replace("/*__PROPAGANDA_CONFIG__*/", injection)
    : rawHtml.replace("<script>", `<script>\n${injection}\n`);

  mkdirSync(join(params.outFilePath, ".."), { recursive: true });
  writeFileSync(params.outFilePath, compiled, "utf8");

  const compMatch = /data-composition-id="([^"]+)"/.exec(rawHtml);
  const compositionId = compMatch?.[1] ?? tpl.id;
  return {
    compositionId,
    relativeSrc: `./mounted_templates/${basename(params.outFilePath)}`,
    naturalDurationSec,
  };
}

/**
 * 2-Track NLE Sub-Shot Planner (V2 Overlay over Continuous V1 A-Roll Base):
 *  - `aroll_studio` scenes leave V2 empty (or use a quick STAND_xx emphasis shot), revealing V1 A-Roll underneath.
 *  - When a `template` shot exceeds its active motion window (`activeWindowSec`), in Body scenes (>30s)
 *    V2 simply EXITS early so V1 (the live talking presenter) is automatically revealed — zero stagnation!
 *  - In Hook scenes (0-30s), V2 stays high-density by switching to a B-Roll punch-in instead of dropping to V1.
 */
export function buildSubShotsForScene(
  spec: ScenePacketSpec,
  mod: SceneModuleOutput,
  hasARoll: boolean,
  templateRegistry?: TemplateRegistry
): SubShotSpec[] {
  if (mod.shots && mod.shots.length > 0) {
    return mod.shots;
  }

  // Dedicated A-Roll scenes let Track V1 (Continuous A-Roll Base) shine unobstructed
  if (hasARoll || spec.sceneType === "aroll_studio") {
    return [
      {
        shotIndex: 0,
        startLocalSec: 0,
        endLocalSec: Number(spec.durationSec.toFixed(3)),
        mode: "aroll",
        templateOffsetSec: 0,
        templateSpeed: 1.0,
        framing: "wide",
        cutTransition: "hard_cut",
      },
    ];
  }

  const cutTimes = (spec.activeTriggers ?? [])
    .filter((t) => t.kind === "shot_cut")
    .map((t) => Number(t.localTimeSec))
    .filter((t) => t > 0.65 && t < spec.durationSec - 0.65)
    .sort((a, b) => a - b);

  const boundaries: number[] = [0];
  for (const t of cutTimes) {
    if (t - boundaries[boundaries.length - 1] >= 0.6) {
      boundaries.push(Number(t.toFixed(3)));
    }
  }
  boundaries.push(Number(spec.durationSec.toFixed(3)));

  const framings: Array<SubShotSpec["framing"]> = [
    "wide",
    "punch_in",
    "pan_right",
    "medium",
    "pan_left",
  ];

  const tplMeta = mod.templateId && templateRegistry ? templateRegistry.get(mod.templateId) : undefined;
  const tplOffset = mod.templateOffsetSec ?? 0.15;
  const tplSpeed = mod.templateSpeed ?? 1.0;
  const maxActiveTemplateDur = tplMeta
    ? Math.max(1.4, (tplMeta.activeWindowSec - tplOffset) / tplSpeed)
    : 4.5;

  const shots: SubShotSpec[] = [];
  for (let i = 0; i < boundaries.length - 1; i++) {
    const startLocalSec = boundaries[i];
    const endLocalSec = boundaries[i + 1];
    const segDur = endLocalSec - startLocalSec;
    const isFirst = i === 0;
    const useTemplateHere =
      Boolean(mod.mode === "template" && mod.templateId) &&
      (boundaries.length === 2 || i % 2 === 0);

    // 2-Track Early-Exit: when template finishes its active motion window:
    //  - In Body (>30s): drop straight back to V1 A-Roll (`mode: "aroll"`) — zero stagnation!
    //  - In Hook (0-30s): cut to tight B-Roll punch-in so Hook stays V2-dominant!
    if (useTemplateHere && segDur > maxActiveTemplateDur + 0.8) {
      const splitAt = Number((startLocalSec + maxActiveTemplateDur).toFixed(3));
      shots.push({
        shotIndex: shots.length,
        startLocalSec,
        endLocalSec: splitAt,
        mode: "template",
        templateId: mod.templateId,
        templateConfig: mod.templateConfig,
        templateOffsetSec: tplOffset,
        templateSpeed: tplSpeed,
        framing: framings[shots.length % framings.length],
        cutTransition: isFirst ? "hard_cut" : "cut_zoom",
      });
      shots.push({
        shotIndex: shots.length,
        startLocalSec: splitAt,
        endLocalSec,
        mode: spec.isHook ? "broll" : "aroll",
        templateOffsetSec: 0,
        templateSpeed: 1.0,
        framing: framings[shots.length % framings.length],
        cutTransition: spec.isHook ? "whip" : "hard_cut",
      });
      continue;
    }

    shots.push({
      shotIndex: shots.length,
      startLocalSec,
      endLocalSec,
      mode: useTemplateHere ? "template" : "broll",
      templateId: useTemplateHere ? mod.templateId : undefined,
      templateConfig: useTemplateHere ? mod.templateConfig : undefined,
      templateOffsetSec: useTemplateHere ? tplOffset : 0,
      templateSpeed: useTemplateHere ? tplSpeed : 1.0,
      framing: framings[shots.length % framings.length],
      cutTransition: isFirst ? "hard_cut" : i % 2 === 1 ? "cut_zoom" : "whip",
    });
  }
  return shots;
}

export interface StitchChapterParams {
  chapterId: string;
  compositionId: string;
  durationSec: number;
  fps?: number;
  width?: number;
  height?: number;
  packetsDir: string;
  outputDir: string;
  templateRegistry: TemplateRegistry;
  transitionsManifest?: TransitionsManifest;
  brandKitRoot?: string;
}

export interface StitchResult {
  indexHtmlPath: string;
  sceneCount: number;
  totalSubShots: number;
  v1ARollRevealCount: number;
  mountedTemplateCount: number;
  linkedMediaCount: number;
}

export function stitchChapterComposition(params: StitchChapterParams): StitchResult {
  const fps = params.fps ?? 24;
  const width = params.width ?? 640;
  const height = params.height ?? 360;
  const outDir = resolve(params.outputDir);
  const mediaDir = join(outDir, "media");
  const tplOutDir = join(outDir, "mounted_templates");
  mkdirSync(mediaDir, { recursive: true });
  mkdirSync(tplOutDir, { recursive: true });

  // Hardlink Continuous V1 A-Roll Base (Cam A normal + Cam B HFLIP)
  const brandKitRoot =
    params.brandKitRoot ?? resolve(params.outputDir, "../../../../packages/brand-kit");
  const v1CamASrc = join(brandKitRoot, "assets/tv-head/animated-talking/TVHEAD_TALK_60S_1080P.webm");
  const v1CamBSrc = join(brandKitRoot, "assets/tv-head/animated-talking/TVHEAD_TALK_60S_1080P_HFLIP.webm");
  let hasV1CamA = false;
  let hasV1CamB = false;
  if (existsSync(v1CamASrc)) {
    safeLink(v1CamASrc, join(mediaDir, "v1_aroll_camA.webm"));
    hasV1CamA = true;
  }
  if (existsSync(v1CamBSrc)) {
    safeLink(v1CamBSrc, join(mediaDir, "v1_aroll_camB.webm"));
    hasV1CamB = true;
  }

  const indexData = JSON.parse(
    readFileSync(join(params.packetsDir, "packets_index.json"), "utf8")
  ) as { packets: Array<{ sceneId: string; orderIndex: number }> };

  const transitionByScene = new Map(
    (params.transitionsManifest?.transitions ?? []).map((t) => [t.sceneId, t])
  );

  const slotHtmlParts: string[] = [];
  const engineScenes: Array<Record<string, unknown>> = [];
  let linkedMediaCount = (hasV1CamA ? 1 : 0) + (hasV1CamB ? 1 : 0);
  let mountedTemplateCount = 0;
  let totalSubShots = 0;
  let v1ARollRevealCount = 0;

  for (const entry of indexData.packets) {
    const pktDir = join(params.packetsDir, entry.sceneId);
    const spec = JSON.parse(
      readFileSync(join(pktDir, "scene_spec.json"), "utf8")
    ) as ScenePacketSpec;
    const modPath = join(pktDir, "scene.module.json");
    const mod: SceneModuleOutput = existsSync(modPath)
      ? (JSON.parse(readFileSync(modPath, "utf8")) as SceneModuleOutput)
      : {
          schemaVersion: "propaganda.scene-module.v1",
          sceneId: spec.sceneId,
          mode: spec.selectedTemplateId ? "template" : "custom",
          templateId: spec.selectedTemplateId,
          cameraPreset: "wide_push",
          openingVisual: "",
          closingVisual: "",
          appliedTriggerIds: spec.activeTriggers.map((t) => t.triggerId),
        };

    const resolvedAssetsPath = join(pktDir, "assets", "resolved_assets.json");
    const resolvedAssets: Array<{
      slotRole: string;
      assetType: string;
      fileName: string;
      sourcePath: string;
      arollOffsetSec?: number;
      arollMirrored?: boolean;
    }> = existsSync(resolvedAssetsPath)
      ? (JSON.parse(readFileSync(resolvedAssetsPath, "utf8")).assets ?? [])
      : [];

    for (const a of resolvedAssets) {
      const src = join(pktDir, "assets", a.fileName);
      if (existsSync(src)) {
        const dstName = `${spec.sceneId}_${basename(a.fileName)}`;
        safeLink(src, join(mediaDir, dstName));
        a.fileName = dstName;
        linkedMediaCount++;
      }
    }

    const hasARoll = resolvedAssets.some(
      (a) => a.assetType === "brand_kit_aroll" || a.assetType === "brand_kit_standing"
    );
    const subShots = buildSubShotsForScene(spec, mod, hasARoll, params.templateRegistry);
    totalSubShots += subShots.length;

    const slotId = `slot_${String(entry.orderIndex).padStart(3, "0")}`;
    const tr = transitionByScene.get(spec.sceneId);
    const motionTriggers = (spec.activeTriggers ?? []).filter(
      (t) => t.kind === "in_scene_motion"
    );

    const shotDomParts: string[] = [];
    const shotEngineData: Array<Record<string, unknown>> = [];

    for (const shot of subShots) {
      const shotDomId = `${slotId}_sh${shot.shotIndex}`;
      const shotDur = Math.max(0.25, shot.endLocalSec - shot.startLocalSec);
      const absStart = Number((spec.startSec + shot.startLocalSec).toFixed(3));
      let shotInner = "";
      let templateCompId: string | null = null;

      if (shot.mode === "aroll") {
        // Reveal Continuous V1 A-Roll Base underneath! (No opaque layer on V2)
        const v1Camera = v1ARollRevealCount % 2 === 0 ? "camA" : "camB";
        v1ARollRevealCount++;
        shotEngineData.push({
          domId: shotDomId,
          shotIndex: shot.shotIndex,
          startLocalSec: shot.startLocalSec,
          endLocalSec: shot.endLocalSec,
          mode: "aroll",
          v1Camera,
          framing: shot.framing,
          cutTransition: shot.cutTransition,
          templateCompId: null,
          templateOffsetSec: 0,
          templateSpeed: 1.0,
        });
        continue;
      }

      if (shot.mode === "template" && shot.templateId && params.templateRegistry.get(shot.templateId)) {
        const outFile = join(tplOutDir, `${spec.sceneId}_sh${shot.shotIndex}_${shot.templateId}.html`);
        const compiled = compileMountedTemplate({
          templateRegistry: params.templateRegistry,
          templateId: shot.templateId,
          config: (shot.templateConfig ?? mod.templateConfig ?? {}) as Record<string, unknown>,
          durationSec: shotDur,
          outFilePath: outFile,
          brandKitRoot,
          mediaDir,
        });
        templateCompId = compiled.compositionId;
        mountedTemplateCount++;
        shotInner = `<iframe class="tpl-frame" src="${compiled.relativeSrc}" data-template-comp="${escapeHtml(compiled.compositionId)}" scrolling="no" frameborder="0"></iframe>`;
      } else {
        const primary = resolvedAssets.find((a) => a.assetType !== "brand_kit_aroll") ?? resolvedAssets[0];
        const mediaTag = primary
          ? primary.fileName.endsWith(".mp4") || primary.fileName.endsWith(".webm")
            ? `<video class="clip media-bg" src="./media/${primary.fileName}" muted playsinline loop data-start="${absStart}" data-duration="${shotDur}"></video>`
            : `<img class="media-bg" src="./media/${primary.fileName}" alt="" />`
          : `<div class="media-bg" style="background:linear-gradient(135deg,#0d1117,#1a1f2c);"></div>`;

        const safeTitle =
          mod.overlayTitle && mod.overlayTitle.trim().split(/\s+/).length <= 7
            ? `<div class="headline-block center"><div class="hl-title">${escapeHtml(mod.overlayTitle.trim())}</div><div class="hl-bar"></div></div>`
            : "";
        shotInner = `${mediaTag}<div class="media-scrim"></div>${safeTitle}`;
      }

      shotDomParts.push(
        `<div id="${shotDomId}" class="sub-shot" data-mode="${shot.mode}" data-framing="${shot.framing}">${shotInner}</div>`
      );
      shotEngineData.push({
        domId: shotDomId,
        shotIndex: shot.shotIndex,
        startLocalSec: shot.startLocalSec,
        endLocalSec: shot.endLocalSec,
        mode: shot.mode,
        framing: shot.framing,
        cutTransition: shot.cutTransition,
        templateCompId,
        templateOffsetSec: shot.templateOffsetSec ?? 0.15,
        templateSpeed: shot.templateSpeed ?? 1.0,
      });
    }

    const calloutHtml = motionTriggers
      .filter((t) => t.source === "numeric_fact" || t.source === "entity_mention")
      .slice(0, 3)
      .map((t, idx) => {
        const label = escapeHtml((t.entityLabel ?? "FACT").toUpperCase());
        const val = escapeHtml(t.word.slice(0, 28));
        return `<div class="motion-callout" data-trigger-time="${t.localTimeSec}" data-callout-idx="${idx}"><span class="mc-tag">${label}</span><span class="mc-val">${val}</span></div>`;
      })
      .join("");

    slotHtmlParts.push(
      `<div id="${slotId}" class="scene-slot" data-scene-id="${spec.sceneId}" data-scene-type="${spec.sceneType ?? "custom"}">${shotDomParts.join("")}${calloutHtml}</div>`
    );

    engineScenes.push({
      slotId,
      sceneId: spec.sceneId,
      sceneType: spec.sceneType ?? "cinematic_broll",
      startSec: spec.startSec,
      endSec: spec.endSec,
      durationSec: spec.durationSec,
      cameraPreset: mod.cameraPreset ?? "wide_push",
      transitionIn: tr?.transitionIn ?? (spec.isHook ? "whip" : "hard_cut"),
      transitionDurationMs: tr?.durationMs ?? 220,
      audioBridge: tr?.audioBridge ?? "none",
      shots: shotEngineData,
    });
  }

  writeFileSync(join(outDir, "chapter-base.css"), DEFAULT_CHAPTER_CSS, "utf8");
  writeFileSync(join(outDir, "chapter-engine.js"), DEFAULT_CHAPTER_ENGINE_JS, "utf8");

  const v1BaseHtml = `
      <!-- TRACK V1: Continuous A-Roll Base (Always alive underneath V2 overlays!) -->
      <div id="v1-aroll-base">
        <div class="v1-studio-bg"></div>
        <div class="v1-rim-glow"></div>
        <div id="v1-cam-wrap">
          ${hasV1CamA ? `<video id="v1-camA" class="clip v1-host" src="./media/v1_aroll_camA.webm" muted playsinline loop data-start="0" data-duration="${params.durationSec}"></video>` : ""}
          ${hasV1CamB ? `<video id="v1-camB" class="clip v1-host" src="./media/v1_aroll_camB.webm" muted playsinline loop data-start="0" data-duration="${params.durationSec}" style="opacity:0;"></video>` : ""}
        </div>
      </div>`;

  const indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <link rel="icon" href="data:," />
  <title>PROPAGANDA — ${escapeHtml(params.chapterId)} (2-Track V1+V2)</title>
  <link rel="stylesheet" href="./chapter-base.css" />
</head>
<body>
  <div id="viewport" data-composition-id="${escapeHtml(params.compositionId)}" data-width="${width}" data-height="${height}" data-fps="${fps}" data-duration="${params.durationSec}">
    <div id="root">
      ${v1BaseHtml}
      <!-- TRACK V2: Active Templates & B-Roll Overlays -->
      <div id="v2-overlay-track">
        ${slotHtmlParts.join("\n        ")}
      </div>
      <div id="vignette"></div>
      <div id="cut-dip"></div>
    </div>
  </div>
  <script type="module">
    import { initChapterEngine } from "./chapter-engine.js";
    initChapterEngine(${JSON.stringify({
      compositionId: params.compositionId,
      durationSec: params.durationSec,
      fps,
      scenes: engineScenes,
    })});
  </script>
</body>
</html>
`;

  const indexHtmlPath = join(outDir, "index.html");
  writeFileSync(indexHtmlPath, indexHtml, "utf8");
  return {
    indexHtmlPath,
    sceneCount: engineScenes.length,
    totalSubShots,
    v1ARollRevealCount,
    mountedTemplateCount,
    linkedMediaCount,
  };
}

const DEFAULT_CHAPTER_CSS = `*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: 100%; height: 100%; overflow: hidden; background: #07090d; font-family: "Inter", "Segoe UI", sans-serif; color: #f4f6fa; }
#viewport { position: relative; width: 100vw; height: 100vh; overflow: hidden; }
#root { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; transform-origin: 0 0; overflow: hidden; background: #07080a; }
#v1-aroll-base { position: absolute; inset: 0; z-index: 2; overflow: hidden; }
.v1-studio-bg { position: absolute; inset: 0; background: radial-gradient(circle at 50% 42%, #192131 0%, #090c12 72%); }
.v1-rim-glow { position: absolute; inset: 0; background: radial-gradient(circle at 50% 62%, rgba(56,189,248,0.16), transparent 64%); }
#v1-cam-wrap { position: absolute; inset: 0; will-change: transform; }
.v1-host { position: absolute; inset: 0; width: 1920px; height: 1080px; object-fit: contain; }
#v2-overlay-track { position: absolute; inset: 0; z-index: 10; pointer-events: none; }
.scene-slot { position: absolute; inset: 0; opacity: 0; visibility: hidden; overflow: hidden; will-change: transform, opacity; }
.sub-shot { position: absolute; inset: 0; opacity: 0; visibility: hidden; overflow: hidden; will-change: transform, opacity; }
.tpl-frame { position: absolute; inset: 0; width: 1920px; height: 1080px; border: 0; pointer-events: none; background: #07080a; }
.media-bg { position: absolute; inset: 0; width: 1920px; height: 1080px; object-fit: cover; }
.media-scrim { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(7,9,13,0.18) 0%, rgba(7,9,13,0.58) 100%); z-index: 4; }
.headline-block { position: absolute; z-index: 16; max-width: 1200px; }
.headline-block.center { left: 110px; bottom: 120px; text-align: left; }
.hl-title { font-size: 60px; font-weight: 800; line-height: 1.1; color: #f8fafc; text-shadow: 0 6px 24px rgba(0,0,0,0.75); }
.hl-bar { width: 96px; height: 5px; background: #dc2626; margin-top: 16px; }
.motion-callout { position: absolute; top: 88px; right: 96px; z-index: 22; display: flex; align-items: center; gap: 14px; padding: 14px 24px; background: rgba(10,12,18,0.88); border-left: 5px solid #dc2626; border-radius: 4px; opacity: 0; transform: translate3d(40px, 0, 0); pointer-events: none; }
.mc-tag { font-size: 20px; font-weight: 700; letter-spacing: 0.16em; color: #ef4444; }
.mc-val { font-size: 32px; font-weight: 800; color: #ffffff; }
#vignette { position: absolute; inset: 0; pointer-events: none; z-index: 30; background: radial-gradient(circle at center, transparent 58%, rgba(0,0,0,0.62) 100%); }
#cut-dip { position: absolute; inset: 0; pointer-events: none; z-index: 40; background: #000; opacity: 0; }
`;

const DEFAULT_CHAPTER_ENGINE_JS = `export function initChapterEngine(cfg) {
  const viewport = document.getElementById("viewport");
  const root = document.getElementById("root");
  const cutDip = document.getElementById("cut-dip");
  const v1CamWrap = document.getElementById("v1-cam-wrap");
  const v1CamA = document.getElementById("v1-camA");
  const v1CamB = document.getElementById("v1-camB");

  const w = Number(viewport?.dataset.width || 640);
  const h = Number(viewport?.dataset.height || 360);
  if (root) {
    root.style.transform = \`scale(\${w / 1920}, \${h / 1080})\`;
  }

  const slots = cfg.scenes.map((s) => {
    const el = document.getElementById(s.slotId);
    const shots = (s.shots || []).map((sh) => {
      const shEl = document.getElementById(sh.domId);
      const iframe = shEl ? shEl.querySelector("iframe.tpl-frame") : null;
      return { ...sh, el: shEl, iframe };
    });
    const callouts = el ? Array.from(el.querySelectorAll(".motion-callout")) : [];
    return { ...s, el, shots, callouts };
  });

  function easeOutCubic(t) {
    const c = Math.max(0, Math.min(1, t));
    return 1 - Math.pow(1 - c, 3);
  }

  function easeInOut(t) {
    const c = Math.max(0, Math.min(1, t));
    return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
  }

  function seekTemplateIframe(iframe, compId, localSec) {
    try {
      const win = iframe?.contentWindow;
      const tl = win?.__timelines?.[compId] || (win?.__timelines ? Object.values(win.__timelines)[0] : null);
      if (tl && typeof tl.seek === "function") {
        tl.seek(localSec);
      }
    } catch {}
  }

  function syncClipVideo(videoEl, targetSec, isPlaying) {
    if (!videoEl || videoEl.readyState < 1) return;
    const dur = Number(videoEl.duration);
    if (!Number.isFinite(dur) || dur <= 0) return;
    const wrapped = ((targetSec % dur) + dur) % dur;
    if (isPlaying) {
      if (videoEl.paused) videoEl.play().catch(() => {});
      // Only hard-seek during live playback if drift exceeds 0.45s (eliminates keyframe stutter/jitter!)
      if (Math.abs(videoEl.currentTime - wrapped) > 0.45) {
        try { videoEl.currentTime = wrapped; } catch {}
      }
    } else {
      if (!videoEl.paused) videoEl.pause();
      if (Math.abs(videoEl.currentTime - wrapped) > 0.08) {
        try { videoEl.currentTime = wrapped; } catch {}
      }
    }
  }

  function renderAt(timeSec) {
    const t = Math.max(0, Math.min(cfg.durationSec, timeSec));
    let dipOpacity = 0;
    let activeV1Cam = "camA";

    for (const s of slots) {
      if (!s.el) continue;
      const active = t >= s.startSec && t < s.endSec;
      if (!active) {
        s.el.style.opacity = "0";
        s.el.style.visibility = "hidden";
        continue;
      }

      s.el.style.visibility = "visible";
      const local = t - s.startSec;

      const trDur = Math.max(0.08, (s.transitionDurationMs || 200) / 1000);
      let sceneOpacity = 1;
      let sceneTx = 0;
      if (local < trDur) {
        const tp = local / trDur;
        if (s.transitionIn === "cross_dissolve" || s.transitionIn === "fade") {
          sceneOpacity = tp;
        } else if (s.transitionIn === "whip") {
          sceneTx = (1 - easeOutCubic(tp)) * 120;
          dipOpacity = Math.max(dipOpacity, (1 - tp) * 0.22);
        } else if (s.transitionIn === "flash_cut") {
          dipOpacity = Math.max(dipOpacity, (1 - tp) * 0.35);
        }
      }
      s.el.style.opacity = String(sceneOpacity);
      s.el.style.transform = sceneTx ? \`translate3d(\${sceneTx.toFixed(1)}px, 0, 0)\` : "none";

      // Track V2 sub-shots: any 'aroll' shot keeps V2 transparent to reveal Track V1 underneath!
      for (const sh of s.shots) {
        const shActive = local >= sh.startLocalSec && local < sh.endLocalSec;
        if (sh.mode === "aroll") {
          if (shActive && sh.v1Camera) activeV1Cam = sh.v1Camera;
          continue;
        }
        if (!sh.el) continue;
        if (!shActive) {
          sh.el.style.opacity = "0";
          sh.el.style.visibility = "hidden";
          continue;
        }
        sh.el.style.visibility = "visible";
        sh.el.style.opacity = "1";
        const shLocal = Math.max(0, local - sh.startLocalSec);
        const shDur = Math.max(0.05, sh.endLocalSec - sh.startLocalSec);
        const p = Math.max(0, Math.min(1, shLocal / shDur));
        const ep = easeInOut(p);

        if (sh.mode === "template" && sh.iframe) {
          sh.el.style.transform = "none";
          const tplSeek = Number(sh.templateOffsetSec || 0) + shLocal * Number(sh.templateSpeed || 1);
          seekTemplateIframe(sh.iframe, sh.templateCompId, tplSeek);
        } else {
          // Pure monotonic cubic-eased camera drift (ZERO Math.sin bobbing/jitter!)
          let scale = 1.0 + 0.042 * ep;
          let tx = 0;
          let ty = 0;
          if (sh.framing === "punch_in") {
            scale = 1.12 + 0.04 * ep;
            ty = -10;
          } else if (sh.framing === "pan_right") {
            scale = 1.07;
            tx = -24 + 48 * ep;
          } else if (sh.framing === "pan_left") {
            scale = 1.07;
            tx = 24 - 48 * ep;
          } else if (sh.framing === "medium") {
            scale = 1.05 + 0.03 * ep;
          }
          if (sh.cutTransition === "whip" && shLocal < 0.14) {
            tx += (1 - easeOutCubic(shLocal / 0.14)) * 70;
          }
          const vid = sh.el.querySelector("video.clip");
          if (vid) syncClipVideo(vid, shLocal, isLivePlaying);
          sh.el.style.transform = \`translate3d(\${tx.toFixed(1)}px, \${ty.toFixed(1)}px, 0) scale(\${scale.toFixed(4)})\`;
        }
      }

      // Verified-entity callout pills driven by in_scene_motion triggers
      for (const co of s.callouts) {
        const trigT = Number(co.dataset.triggerTime || 0);
        const dt = local - trigT;
        if (dt >= 0 && dt <= 2.2) {
          const enter = easeOutCubic(Math.min(1, dt / 0.28));
          const exit = dt > 1.85 ? 1 - (dt - 1.85) / 0.35 : 1;
          co.style.opacity = String((enter * Math.max(0, exit)).toFixed(3));
          co.style.transform = \`translate3d(\${((1 - enter) * 44).toFixed(1)}px, 0, 0)\`;
        } else {
          co.style.opacity = "0";
        }
      }
    }

    // Animate Track V1 Continuous A-Roll Base with rock-steady slow monotonic push (ZERO oscillation/jitter!)
    if (v1CamWrap) {
      const cycleP = easeInOut((t % 12) / 12);
      const baseScale = activeV1Cam === "camB" ? 1.12 : 1.01;
      const baseY = activeV1Cam === "camB" ? -24 : 0;
      v1CamWrap.style.transform = \`translate3d(0px, \${baseY}px, 0) scale(\${(baseScale + 0.015 * cycleP).toFixed(4)})\`;
    }
    if (v1CamA && v1CamB) {
      v1CamA.style.opacity = activeV1Cam === "camA" ? "1" : "0";
      v1CamB.style.opacity = activeV1Cam === "camB" ? "1" : "0";
      syncClipVideo(activeV1Cam === "camA" ? v1CamA : v1CamB, t, isLivePlaying);
    } else if (v1CamA) {
      syncClipVideo(v1CamA, t, isLivePlaying);
    }

    if (cutDip) {
      cutDip.style.opacity = String(dipOpacity.toFixed(3));
    }
  }

  let currentTime = 0;
  let isLivePlaying = false;
  const timeline = {
    duration: () => cfg.durationSec,
    time: () => currentTime,
    seek: (sec) => {
      currentTime = Number(sec) || 0;
      renderAt(currentTime);
    },
    pause: () => {
      isLivePlaying = false;
      document.querySelectorAll("video.clip").forEach((v) => { try { v.pause(); } catch {} });
    },
    play: () => {
      isLivePlaying = true;
    },
  };

  window.__timelines = window.__timelines || {};
  window.__timelines[cfg.compositionId] = timeline;
  renderAt(0);
}
`;
