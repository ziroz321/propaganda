import {
  SmoothEasing,
  anim,
  springAnim,
  SPRING_PRESETS,
  evaluateCameraTrack,
  microDrift,
} from "./vendor/motion-engine/easing.js";
import * as THREE from "./vendor/three/three.module.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, p) => a + (b - a) * p;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / Math.max(1e-6, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

/**
 * Initialize a deterministic, seek-safe PROPAGANDA Chapter Composition.
 * Supports: video_hero, hero_25d, flow_svg, three_3d, a_roll, chart, document.
 */
export function initChapterEngine(config) {
  const { compositionId, durationSec, fps = 24, scenes } = config;

  const cutDip = document.getElementById("cut-dip");
  const grainCanvas = document.getElementById("grain-canvas");
  const gctx = grainCanvas ? grainCanvas.getContext("2d") : null;
  const gImg = gctx ? gctx.createImageData(grainCanvas.width, grainCanvas.height) : null;
  let lastGrainStep = -1;

  function renderGrain(t) {
    if (!gctx || !gImg) return;
    const step = Math.floor(t * 10);
    if (step === lastGrainStep) return;
    lastGrainStep = step;
    let seed = (step * 2654435761) >>> 0;
    const d = gImg.data;
    for (let i = 0; i < d.length; i += 4) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const v = (seed >>> 24) & 255;
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
      d[i + 3] = 255;
    }
    gctx.putImageData(gImg, 0, 0);
  }

  // Initialize per-scene controllers
  const controllers = scenes.map((sc) => {
    const slotEl = document.getElementById(sc.slotId);
    const ctrl = { sc, slotEl, update: () => {} };

    if (!slotEl) return ctrl;

    // Optional short chapter title intro card inside Scene 1 (first 2.0s)
    const chCard = slotEl.querySelector(".chapter-card");

    if (sc.kind === "video_hero") {
      ctrl.update = setupVideoHero(slotEl, sc, chCard);
    } else if (sc.kind === "hero_25d") {
      ctrl.update = setupHero25D(slotEl, sc, chCard);
    } else if (sc.kind === "flow_svg") {
      ctrl.update = setupFlowSVG(slotEl, sc, chCard);
    } else if (sc.kind === "three_3d") {
      ctrl.update = setupThree3D(slotEl, sc, chCard);
    } else if (sc.kind === "a_roll") {
      ctrl.update = setupARoll(slotEl, sc);
    } else if (sc.kind === "chart") {
      ctrl.update = setupChart(slotEl, sc, chCard);
    } else if (sc.kind === "document") {
      ctrl.update = setupDocument(slotEl, sc, chCard);
    }
    return ctrl;
  });

  function renderAt(tRaw) {
    const t = clamp(Number(tRaw) || 0, 0, durationSec);
    renderGrain(t);

    let activeIdx = controllers.length - 1;
    for (let i = 0; i < controllers.length; i++) {
      const s = controllers[i].sc;
      if (t >= s.startSec && t < s.endSec) {
        activeIdx = i;
        break;
      }
    }

    // Subtle transition treatments: whip micro-flash / cross_dissolve / cut_zoom punch
    const activeSc = controllers[activeIdx]?.sc;
    const ltActive = activeSc ? clamp(t - activeSc.startSec, 0, activeSc.durationSec) : 0;
    let dip = 0;
    if (t > durationSec - 0.35) {
      dip = anim(t, [durationSec - 0.35, durationSec], [0, 1], SmoothEasing.easeIn);
    } else if (activeSc && activeSc.transitionIn === "cross_dissolve" && ltActive < 0.32) {
      dip = 1 - anim(ltActive, [0, 0.32], [0, 1], SmoothEasing.easeOut);
    } else if (activeSc && activeSc.transitionIn === "whip" && ltActive < 0.14) {
      dip = (1 - anim(ltActive, [0, 0.14], [0, 1], SmoothEasing.easeOut)) * 0.55;
    }
    if (cutDip) cutDip.style.opacity = dip.toFixed(3);

    for (let i = 0; i < controllers.length; i++) {
      const c = controllers[i];
      if (!c.slotEl) continue;
      if (i === activeIdx) {
        c.slotEl.style.display = "block";
        c.slotEl.style.opacity = "1";
        const lt = clamp(t - c.sc.startSec, 0, c.sc.durationSec);
        c.update(lt, t);
      } else {
        c.slotEl.style.display = "none";
        c.slotEl.style.opacity = "0";
      }
    }
  }

  let curTime = 0;
  const timeline = {
    seek: (t) => {
      curTime = Number(t) || 0;
      renderAt(curTime);
      return timeline;
    },
    time: (t) => (t === undefined ? curTime : timeline.seek(t)),
    progress: (p) => (p === undefined ? curTime / durationSec : timeline.seek(p * durationSec)),
    duration: () => durationSec,
    totalDuration: () => durationSec,
    pause: () => timeline,
    play: () => timeline,
    paused: () => true,
  };

  window.__timelines = window.__timelines || {};
  window.__timelines[compositionId] = timeline;
  window.__hf = window.__hf || {};
  window.__hf.seek = (t) => timeline.seek(t);
  window.__hfSeek = (t) => timeline.seek(t);

  renderAt(0);
}

/* =========================================================================
   1. VIDEO HERO (i2v peak clips & Pixabay B-Roll + Rack-Focus Typography)
   ========================================================================= */
function setupVideoHero(slotEl, sc, chCard) {
  const media = slotEl.querySelector(".media-bg");
  const hl = slotEl.querySelector(".headline-block");
  const statEl = slotEl.querySelector(".anim-stat");
  const dustCanvas = slotEl.querySelector(".dust-canvas");
  const dctx = dustCanvas ? dustCanvas.getContext("2d") : null;

  const dust = Array.from({ length: 28 }, (_, i) => ({
    x: ((i * 197.3) % 1920),
    y: ((i * 131.7) % 1080),
    vx: 10 + (i % 5) * 4,
    vy: -6 - (i % 4) * 3,
    r: 1.5 + (i % 3) * 1.1,
    a: 0.14 + (i % 4) * 0.06,
  }));

  const cardDur = chCard ? 1.9 : 0;

  return (lt) => {
    if (chCard) {
      const cardOp = 1 - anim(lt, [1.35, cardDur], [0, 1], SmoothEasing.easeInOut);
      chCard.style.opacity = cardOp.toFixed(3);
      chCard.style.display = cardOp > 0.01 ? "flex" : "none";
    }

    const effT = Math.max(0, lt - cardDur * 0.65);
    const dur = Math.max(1, sc.durationSec - cardDur * 0.65);
    const p = clamp(effT / dur, 0, 1);

    if (media) {
      const drift = microDrift(lt, { ampX: 4.5, ampY: 2.8, ampRotZ: 0.22, freq: 0.34, seed: (sc.order || 1) * 7 + (sc.subIndex || 0) * 13 });
      const preset = sc.cameraPreset || "wide_push";
      let z0 = 1.02, z1 = 1.09, ox = 0, oy = 0;
      if (preset === "cut_zoom_in") { z0 = 1.18; z1 = 1.24; ox = -24; oy = -14; }
      else if (preset === "cut_zoom_out") { z0 = 1.18; z1 = 1.05; }
      else if (preset === "detail_pan") { z0 = 1.14; z1 = 1.19; ox = 28; oy = 12; }
      else if (preset === "orbit_drift") { z0 = 1.08; z1 = 1.15; ox = -18; oy = 16; }
      const zoom = lerp(z0, z1, SmoothEasing.easeInOut(p));
      media.style.transform = `scale(${zoom.toFixed(4)}) translate3d(${(ox + drift.dx).toFixed(1)}px, ${(oy + drift.dy).toFixed(1)}px, 0px)`;
    }

    if (dctx && dustCanvas) {
      dctx.clearRect(0, 0, dustCanvas.width, dustCanvas.height);
      for (const m of dust) {
        const x = ((m.x + lt * m.vx) % 1920 + 1920) % 1920;
        const y = ((m.y + lt * m.vy) % 1080 + 1080) % 1080;
        dctx.fillStyle = `rgba(245, 200, 120, ${m.a})`;
        dctx.beginPath();
        dctx.arc(x * 0.25, y * 0.25, m.r * 0.6, 0, Math.PI * 2);
        dctx.fill();
      }
    }

    if (hl) {
      const hIn = anim(effT, [0.35, 1.05], [0, 1], SmoothEasing.easeOut);
      const hOut = 1 - anim(lt, [sc.durationSec - 0.6, sc.durationSec - 0.1], [0, 1], SmoothEasing.easeIn);
      hl.style.opacity = (hIn * hOut).toFixed(3);
      const yShift = (1 - hIn) * 26;
      if (hl.classList.contains("center")) {
        hl.style.transform = `translate(-50%, calc(-50% + ${yShift.toFixed(1)}px))`;
      } else {
        hl.style.transform = `translateY(${yShift.toFixed(1)}px)`;
      }
    }

    if (statEl && sc.statTarget) {
      // Start at 62% of target so "0 YEARS ENDED" never flashes during fade-in
      const val = anim(effT, [0.35, 1.55], [sc.statTarget * 0.62, sc.statTarget], SmoothEasing.easeOut);
      const prefix = sc.statPrefix || "";
      const suffix = sc.statSuffix || "";
      const decimals = sc.statDecimals ?? 0;
      statEl.textContent = `${prefix}${val.toFixed(decimals)}${suffix}`;
    }
  };
}

/* =========================================================================
   2. HERO-FIRST 2.5D DIORAMA (`flow image layers` + motion-engine v2.0)
   ========================================================================= */
function setupHero25D(slotEl, sc, chCard) {
  const world = slotEl.querySelector(".world-25d");
  const hl = slotEl.querySelector(".headline-block");
  const layerEls = (sc.layers || []).map((l) => ({
    ...l,
    el: slotEl.querySelector(`[data-layer="${l.file}"]`),
  }));
  const calloutEls = (sc.callouts || []).map((c, idx) => ({
    ...c,
    el: slotEl.querySelector(`[data-callout="${idx}"]`),
  }));

  const dur = sc.durationSec;
  const fgTargets = layerEls.filter((l) => !l.is_background);
  const t0 = fgTargets[0] || { cx_1920: 620, cy_1080: 680 };
  const t1 = fgTargets[1] || { cx_1920: 960, cy_1080: 540 };
  const t2 = fgTargets[2] || { cx_1920: 1320, cy_1080: 520 };

  const camTrack = [
    { t: 0.0,        cx: 960,                          cy: 540,                          zoom: 1.04, rotZ: 0.0,  mode: "easeInOut" },
    { t: dur * 0.20, cx: 960,                          cy: 540,                          zoom: 1.09, rotZ: -0.3, mode: "easeInOut" },
    { t: dur * 0.42, cx: lerp(960, t0.cx_1920, 0.72),  cy: lerp(540, t0.cy_1080, 0.65),  zoom: 1.38, rotZ: -0.8, mode: "arc" },
    { t: dur * 0.66, cx: lerp(960, t1.cx_1920, 0.65),  cy: lerp(540, t1.cy_1080, 0.65),  zoom: 1.34, rotZ: 0.4,  mode: "spline" },
    { t: dur * 0.86, cx: lerp(960, t2.cx_1920, 0.62),  cy: lerp(540, t2.cy_1080, 0.58),  zoom: 1.30, rotZ: 0.7,  mode: "spline" },
    { t: dur,        cx: 960,                          cy: 540,                          zoom: 1.08, rotZ: 0.0,  mode: "arc" },
  ];

  const cardDur = chCard ? 1.8 : 0;

  return (lt) => {
    if (chCard) {
      const cardOp = 1 - anim(lt, [1.25, cardDur], [0, 1], SmoothEasing.easeInOut);
      chCard.style.opacity = cardOp.toFixed(3);
      chCard.style.display = cardOp > 0.01 ? "flex" : "none";
    }

    const cam = evaluateCameraTrack(camTrack, lt, { viewWidth: 1920, rho: 1.0 });
    const drift = microDrift(lt, { ampX: 4.0, ampY: 2.8, ampRotZ: 0.22, freq: 0.32, seed: sc.order * 13 });
    const tx = (960 - cam.cx) + drift.dx;
    const ty = (540 - cam.cy) + drift.dy;
    const rotY = ((cam.cx - 960) / 1920) * -8.5 + Math.sin(lt * 0.6) * 0.7;
    const rotX = ((cam.cy - 540) / 1080) * 5.5 + Math.cos(lt * 0.48) * 0.5;

    if (world) {
      world.style.transform =
        `scale(${cam.zoom.toFixed(4)}) translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0px) ` +
        `rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) rotateZ(${(cam.rotZ + drift.dRotZ).toFixed(2)}deg)`;
    }

    const dofEnv = smoothstep(dur * 0.22, dur * 0.34, lt) * (1 - smoothstep(dur * 0.88, dur * 0.98, lt));
    layerEls.forEach((lyr, i) => {
      if (!lyr.el) return;
      if (lyr.is_background) {
        const bgBlur = dofEnv * 1.8;
        lyr.el.style.transform = `translate3d(0px, 0px, ${lyr.z_plane}px) scale(1.06)`;
        lyr.el.style.opacity = "1";
        lyr.el.style.filter = bgBlur > 0.35 ? `blur(${bgBlur.toFixed(1)}px)` : "none";
        return;
      }
      const startAt = cardDur * 0.5 + 0.14 * i;
      const sp = springAnim(lt, startAt, [0, 1], SPRING_PRESETS.cardSettle);
      const yOff = (1 - sp) * (i % 2 === 0 ? 44 : -40);
      const scVal = lerp(0.95, 1.0, sp);
      const alpha = clamp((lt - startAt) / 0.28, 0, 1);

      const dist = Math.hypot(lyr.cx_1920 - cam.cx, lyr.cy_1080 - cam.cy);
      const blurPx = dofEnv * smoothstep(280, 820, dist) * 3.2;

      lyr.el.style.transform = `translate3d(0px, ${yOff.toFixed(1)}px, ${lyr.z_plane}px) scale(${scVal.toFixed(4)})`;
      lyr.el.style.opacity = alpha.toFixed(3);
      lyr.el.style.filter = blurPx > 0.35 ? `blur(${blurPx.toFixed(1)}px)` : "none";
    });

    if (hl) {
      const eff = Math.max(0, lt - cardDur * 0.6);
      const hIn = anim(eff, [0.2, 0.8], [0, 1], SmoothEasing.easeOut);
      const hOut = 1 - anim(lt, [dur * 0.32, dur * 0.42], [0, 1], SmoothEasing.easeIn);
      hl.style.opacity = (hIn * hOut).toFixed(3);
      hl.style.transform = `translateY(${((1 - hIn) * 18).toFixed(1)}px)`;
    }

    calloutEls.forEach((c) => {
      if (!c.el) return;
      const s = dur * c.startFrac;
      const e = dur * c.endFrac;
      const op = anim(lt, [s, s + 0.45], [0, 1], SmoothEasing.easeOut) * (1 - anim(lt, [e - 0.4, e], [0, 1], SmoothEasing.easeIn));
      c.el.style.opacity = op.toFixed(3);
    });
  };
}

/* =========================================================================
   3. LAYERED VECTOR SVG (`flow image svg` — Progressive Draw-On + Arc Cam)
   ========================================================================= */
function setupFlowSVG(slotEl, sc, chCard) {
  const camWrap = slotEl.querySelector(".svg-cam-wrap");
  const svg = slotEl.querySelector("svg");
  const hl = slotEl.querySelector(".headline-block");

  // Strip heavy feGaussianBlur filter attributes for 4x Chrome capture speedup while keeping crisp glowing strokes
  if (svg) {
    svg.querySelectorAll("[filter]").forEach((el) => el.removeAttribute("filter"));
  }

  const paths = svg
    ? Array.from(svg.querySelectorAll("path")).filter((p) => {
        const d = p.getAttribute("d") || "";
        return d.length > 14 && (p.getAttribute("fill") === "none" || !p.getAttribute("fill"));
      }).map((p, idx) => {
        let len = 400;
        try { len = Math.max(10, p.getTotalLength()); } catch {}
        const origDash = p.getAttribute("stroke-dasharray");
        if (!origDash) {
          p.style.strokeDasharray = `${len}`;
          p.style.strokeDashoffset = `${len}`;
        }
        return { el: p, len, hasDash: Boolean(origDash), idx };
      })
    : [];

  const labelEls = Array.from(slotEl.querySelectorAll(".svg-pin-label"));
  const dur = sc.durationSec;
  const cardDur = chCard ? 1.8 : 0;

  const camTrack = sc.camTrack || [
    { t: 0.0,        cx: 960,  cy: 540, zoom: 1.03, mode: "easeInOut" },
    { t: dur * 0.25, cx: 960,  cy: 540, zoom: 1.08, mode: "easeInOut" },
    { t: dur * 0.55, cx: 820,  cy: 450, zoom: 1.32, mode: "arc" },
    { t: dur * 0.80, cx: 1120, cy: 520, zoom: 1.30, mode: "spline" },
    { t: dur,        cx: 960,  cy: 540, zoom: 1.05, mode: "arc" },
  ];

  return (lt) => {
    if (chCard) {
      const cardOp = 1 - anim(lt, [1.25, cardDur], [0, 1], SmoothEasing.easeInOut);
      chCard.style.opacity = cardOp.toFixed(3);
      chCard.style.display = cardOp > 0.01 ? "flex" : "none";
    }

    const eff = Math.max(0, lt - cardDur * 0.5);
    const cam = evaluateCameraTrack(camTrack, lt, { viewWidth: 1920, rho: 1.0 });
    const drift = microDrift(lt, { ampX: 3.0, ampY: 2.0, ampRotZ: 0.1, freq: 0.3, seed: sc.order * 17 });
    if (camWrap) {
      camWrap.style.transform =
        `scale(${cam.zoom.toFixed(4)}) translate3d(${((960 - cam.cx) + drift.dx).toFixed(1)}px, ${((540 - cam.cy) + drift.dy).toFixed(1)}px, 0px)`;
    }

    const drawSpan = Math.max(1.8, Math.min(5.5, dur * 0.45));
    paths.forEach((p, i) => {
      const st = (i / Math.max(1, paths.length)) * (drawSpan * 0.55);
      if (p.hasDash) {
        const op = anim(eff, [st + 0.4, st + 1.0], [0, 0.82], SmoothEasing.easeOut);
        p.el.style.opacity = op.toFixed(3);
        p.el.style.strokeDashoffset = (-lt * 42).toFixed(1);
      } else {
        const prog = anim(eff, [st, st + 1.2], [0, 1], SmoothEasing.easeInOut);
        p.el.style.strokeDashoffset = (p.len * (1 - prog)).toFixed(1);
      }
    });

    labelEls.forEach((el, i) => {
      const st = 0.45 + i * 0.32;
      const op = anim(eff, [st, st + 0.55], [0, 1], SmoothEasing.easeOut);
      el.style.opacity = op.toFixed(3);
    });

    if (hl) {
      const hIn = anim(eff, [0.25, 0.85], [0, 1], SmoothEasing.easeOut);
      const hOut = 1 - anim(lt, [dur - 0.6, dur - 0.1], [0, 1], SmoothEasing.easeIn);
      hl.style.opacity = (hIn * hOut).toFixed(3);
      hl.style.transform = `translateY(${((1 - hIn) * 18).toFixed(1)}px)`;
    }
  };
}

/* =========================================================================
   4. THREE.JS 3D HYBRID SCENES (docs/3d-hybrid-rules.md 100% compliant)
   Archetypes: leverage_tower | domino_cascade | loss_monoliths
   ========================================================================= */
function setupThree3D(slotEl, sc, chCard) {
  const canvas = slotEl.querySelector(".three-canvas");
  const labelLayer = slotEl.querySelector(".three-labels");
  const hl = slotEl.querySelector(".headline-block");
  if (!canvas) return () => {};

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    preserveDrawingBuffer: true,
  });
  renderer.setSize(1920, 1080, false);
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07080c);
  scene.fog = new THREE.FogExp2(0x07080c, 0.036);

  // Law 1: Telephoto Documentary Lens (35 deg FOV)
  const camera = new THREE.PerspectiveCamera(35, 1920 / 1080, 0.1, 120);

  // Law 2: CRT Noir 3-Point + HemisphereLight + Grounded Floor Grid
  scene.add(new THREE.HemisphereLight(0x88b4e8, 0x10131a, 0.7));
  const keyLight = new THREE.DirectionalLight(0xffcb80, 2.2);
  keyLight.position.set(8, 14, 10);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.4);
  rimLight.position.set(-10, 7, -8);
  scene.add(rimLight);
  const crimsonLight = new THREE.PointLight(0xef4444, 3.2, 24);
  crimsonLight.position.set(0, 4, 6);
  scene.add(crimsonLight);

  const floorGeo = new THREE.PlaneGeometry(80, 80);
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x0b0d12, roughness: 0.38, metalness: 0.65 });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  const grid = new THREE.GridHelper(60, 48, 0x263042, 0x151a24);
  grid.position.y = 0.01;
  scene.add(grid);

  const archetype = sc.archetype || "loss_monoliths";
  const projItems = [];
  let update3DObjects = () => {};

  function addProjLabel(valText, nameText, colorClass = "") {
    if (!labelLayer) return null;
    const div = document.createElement("div");
    div.className = "proj-label";
    div.innerHTML = `<div class="proj-val ${colorClass}">${valText}</div><div class="proj-name">${nameText}</div>`;
    labelLayer.appendChild(div);
    return div;
  }

  if (archetype === "leverage_tower") {
    // Base equity block ($10B) + 8 stacked translucent amber/crimson leverage blocks ($160B)
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.35, roughness: 0.25, metalness: 0.7 });
    const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 2.6), baseMat);
    baseMesh.position.set(0, 0.425, 0);
    scene.add(baseMesh);

    const blocks = [];
    for (let i = 0; i < 8; i++) {
      const isTop = i >= 5;
      const mat = new THREE.MeshStandardMaterial({
        color: isTop ? 0xdc2626 : 0xf5a623,
        emissive: isTop ? 0x991b1b : 0xb45309,
        emissiveIntensity: 0.32,
        roughness: 0.22,
        metalness: 0.55,
        transparent: true,
        opacity: 0.86,
      });
      const m = new THREE.Mesh(new THREE.BoxGeometry(2.35 - i * 0.05, 0.78, 2.35 - i * 0.05), mat);
      m.position.set(0, 1.3 + i * 0.84, 0);
      scene.add(m);
      blocks.push({ mesh: m, targetY: 1.3 + i * 0.84, idx: i });
    }

    projItems.push({ el: addProjLabel("$10B", "CORE EQUITY", "cyan"), pos: new THREE.Vector3(2.4, 0.9, 0) });
    projItems.push({ el: addProjLabel("$160B+", "TOTAL SWAP EXPOSURE", "crimson"), pos: new THREE.Vector3(0, 8.4, 0) });

    update3DObjects = (lt, dur) => {
      const ang = lerp(-0.52, 0.48, SmoothEasing.easeInOut(clamp(lt / dur, 0, 1)));
      const camY = lerp(3.6, 7.8, SmoothEasing.easeInOut(clamp(lt / dur, 0, 1)));
      const rad = lerp(15.8, 18.6, SmoothEasing.easeInOut(clamp(lt / dur, 0, 1)));
      camera.position.set(Math.sin(ang) * rad, camY, Math.cos(ang) * rad);
      camera.lookAt(0, lerp(2.2, 4.4, clamp(lt / dur, 0, 1)), 0);

      blocks.forEach((b) => {
        const st = 0.5 + b.idx * 0.45;
        const sp = springAnim(lt, st, [0, 1], SPRING_PRESETS.cardSettle);
        b.mesh.position.y = lerp(b.targetY + 5.0, b.targetY, sp);
        b.mesh.scale.setScalar(clamp(sp, 0.001, 1.05));
        // Subtle dangerous sway on top blocks once stacked
        const sway = smoothstep(st + 0.8, st + 2.0, lt) * Math.sin(lt * 2.2 + b.idx * 0.4) * (b.idx * 0.014);
        b.mesh.position.x = sway;
      });
    };
  } else if (archetype === "domino_cascade") {
    // 6 monumental obsidian bank dominoes falling in sequence
    const banks = [
      { name: "VIACOMCBS", val: "-50%", color: 0xef4444, cCls: "crimson" },
      { name: "GOLDMAN", val: "EXITS 1ST", color: 0xf5a623, cCls: "" },
      { name: "MORGAN STANLEY", val: "-$911M", color: 0xf5a623, cCls: "" },
      { name: "UBS", val: "-$861M", color: 0x38bdf8, cCls: "cyan" },
      { name: "NOMURA", val: "-$2.85B", color: 0xef4444, cCls: "crimson" },
      { name: "CREDIT SUISSE", val: "-$5.5B", color: 0xdc2626, cCls: "crimson" },
    ];
    const dominoes = banks.map((b, i) => {
      const pivot = new THREE.Group();
      pivot.position.set((i - 2.5) * 2.55, 0, 0);
      const mat = new THREE.MeshStandardMaterial({
        color: 0x161a22,
        emissive: b.color,
        emissiveIntensity: 0.22,
        roughness: 0.25,
        metalness: 0.75,
      });
      const slab = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.4, 2.2), mat);
      slab.position.set(0, 2.2, 0);
      pivot.add(slab);
      scene.add(pivot);
      const lbl = addProjLabel(b.val, b.name, b.cCls);
      projItems.push({ el: lbl, pos: new THREE.Vector3((i - 2.5) * 2.55, 4.9, 0), pivot });
      return { pivot, idx: i };
    });

    update3DObjects = (lt, dur) => {
      const p = clamp(lt / dur, 0, 1);
      camera.position.set(lerp(-7.5, 6.8, SmoothEasing.easeInOut(p)), 6.2 + Math.sin(lt * 0.6) * 0.25, 17.2);
      camera.lookAt(lerp(-2.5, 2.5, SmoothEasing.easeInOut(p)), 2.0, 0);

      dominoes.forEach((d, i) => {
        const fallStart = 1.2 + i * 0.65;
        const rot = anim(lt, [fallStart, fallStart + 0.95], [0, -1.16], SmoothEasing.easeIn);
        d.pivot.rotation.z = rot;
        projItems[i].pos.set(d.pivot.position.x + Math.sin(-rot) * 2.2, 4.8 - Math.sin(-rot) * 2.1, 0);
      });
    };
  } else {
    // loss_monoliths (CH06): 5 dark metallic financial monoliths scaled to exact losses
    const data = [
      { name: "CREDIT SUISSE", val: "$5.5B", h: 5.8, color: 0xdc2626, cls: "crimson" },
      { name: "NOMURA",        val: "$2.85B", h: 3.4, color: 0xef4444, cls: "crimson" },
      { name: "MORGAN STANLEY",val: "$911M",  h: 1.8, color: 0xf5a623, cls: "" },
      { name: "UBS",           val: "$861M",  h: 1.65,color: 0xf5a623, cls: "" },
      { name: "MUFG",          val: "$300M",  h: 0.95,color: 0x38bdf8, cls: "cyan" },
    ];
    const bars = data.map((d, i) => {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x151922,
        emissive: d.color,
        emissiveIntensity: 0.32,
        roughness: 0.24,
        metalness: 0.78,
      });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.45, d.h, 1.45), mat);
      const x = (i - 2) * 2.55;
      mesh.position.set(x, d.h / 2, 0);
      scene.add(mesh);
      const lbl = addProjLabel(d.val, d.name, d.cls);
      projItems.push({ el: lbl, pos: new THREE.Vector3(x, d.h + 0.55, 0), baseH: d.h, idx: i });
      return { mesh, h: d.h, idx: i };
    });

    update3DObjects = (lt, dur) => {
      const p = clamp(lt / dur, 0, 1);
      const ang = lerp(-0.36, 0.34, SmoothEasing.easeInOut(p));
      camera.position.set(Math.sin(ang) * 19.2, 5.8 + Math.sin(lt * 0.5) * 0.22, Math.cos(ang) * 19.2);
      camera.lookAt(0, 2.6, 0);

      bars.forEach((b, i) => {
        const st = 0.35 + i * 0.38;
        const grow = anim(lt, [st, st + 1.15], [0.02, 1.0], SmoothEasing.easeOut);
        b.mesh.scale.y = grow;
        b.mesh.position.y = (b.h * grow) / 2;
        projItems[i].pos.y = b.h * grow + 0.55;
        if (projItems[i].el) {
          projItems[i].el.style.opacity = anim(lt, [st + 0.4, st + 0.9], [0, 1], SmoothEasing.easeOut).toFixed(3);
        }
      });
    };
  }

  const tmpV = new THREE.Vector3();
  const cardDur = chCard ? 1.8 : 0;

  return (lt) => {
    if (chCard) {
      const cardOp = 1 - anim(lt, [1.25, cardDur], [0, 1], SmoothEasing.easeInOut);
      chCard.style.opacity = cardOp.toFixed(3);
      chCard.style.display = cardOp > 0.01 ? "flex" : "none";
    }

    update3DObjects(lt, sc.durationSec);
    renderer.render(scene, camera);

    // Project 3D anchor points to crisp 2D screen labels
    for (const item of projItems) {
      if (!item.el) continue;
      tmpV.copy(item.pos).project(camera);
      const sx = (tmpV.x * 0.5 + 0.5) * 1920;
      const sy = (-tmpV.y * 0.5 + 0.5) * 1080;
      item.el.style.left = `${clamp(sx, 140, 1780).toFixed(1)}px`;
      item.el.style.top = `${clamp(sy, 110, 960).toFixed(1)}px`;
    }

    if (hl) {
      const hIn = anim(lt, [0.3, 0.9], [0, 1], SmoothEasing.easeOut);
      const hOut = 1 - anim(lt, [sc.durationSec - 0.6, sc.durationSec - 0.1], [0, 1], SmoothEasing.easeIn);
      hl.style.opacity = (hIn * hOut).toFixed(3);
      hl.style.transform = `translateY(${((1 - hIn) * 16).toFixed(1)}px)`;
    }
  };
}

/* =========================================================================
   5. A-ROLL PRESENTER (Zero-Repeat Gesture Chaining + 100% Clean Blank CRT!)
   ========================================================================= */
function setupARoll(slotEl, sc) {
  const bg = slotEl.querySelector(".aroll-bg-plate");
  const hostWrap = slotEl.querySelector(".aroll-host-wrap");
  const clipEls = Array.from(slotEl.querySelectorAll(".aroll-gesture"));
  const hl = slotEl.querySelector(".headline-block");

  return (lt) => {
    const p = clamp(lt / Math.max(1, sc.durationSec), 0, 1);
    const drift = microDrift(lt, { ampX: 5.5, ampY: 2.8, ampRotZ: 0.16, freq: 0.3, seed: sc.order * 19 });

    if (bg) {
      const bgScale = lerp(1.04, 1.11, SmoothEasing.easeInOut(p));
      bg.style.transform = `scale(${bgScale.toFixed(4)}) translate3d(${(drift.dx * -1.8).toFixed(1)}px, ${(drift.dy * -1.5).toFixed(1)}px, 0px)`;
    }
    if (hostWrap) {
      const hostScale = lerp(0.99, 1.04, SmoothEasing.easeInOut(p));
      hostWrap.style.transform = `translateX(-50%) scale(${hostScale.toFixed(4)}) translate3d(${(drift.dx * 0.7).toFixed(1)}px, 0px, 0px)`;
    }

    // Show only the currently active chained WebM clip (HyperFrames owns video.currentTime via data-start!)
    if (clipEls.length > 1) {
      const segDur = sc.durationSec / clipEls.length;
      const activeClipIdx = Math.min(clipEls.length - 1, Math.floor(lt / segDur));
      clipEls.forEach((el, idx) => {
        el.style.opacity = idx === activeClipIdx ? "1" : "0";
      });
    } else if (clipEls.length === 1) {
      clipEls[0].style.opacity = "1";
    }

    if (hl) {
      const hIn = anim(lt, [0.4, 1.0], [0, 1], SmoothEasing.easeOut);
      const hOut = 1 - anim(lt, [sc.durationSec - 0.8, sc.durationSec - 0.2], [0, 1], SmoothEasing.easeIn);
      hl.style.opacity = (hIn * hOut).toFixed(3);
      hl.style.transform = `translateY(${((1 - hIn) * 18).toFixed(1)}px)`;
    }
  };
}

/* =========================================================================
   6. BESPOKE FINANCIAL DATA CHARTS & VISUALIZATIONS
   ========================================================================= */
function setupChart(slotEl, sc, chCard) {
  const canvas = slotEl.querySelector(".chart-canvas");
  const bgImg = slotEl.querySelector(".media-bg");
  const ctx = canvas ? canvas.getContext("2d") : null;
  const hl = slotEl.querySelector(".headline-block");
  const cardDur = chCard ? 1.8 : 0;

  return (lt) => {
    if (chCard) {
      const cardOp = 1 - anim(lt, [1.25, cardDur], [0, 1], SmoothEasing.easeInOut);
      chCard.style.opacity = cardOp.toFixed(3);
      chCard.style.display = cardOp > 0.01 ? "flex" : "none";
    }

    // Dual-Phase Continuous Motion: background plate stays continuously alive (zero freezedetect!)
    if (bgImg) {
      const p = clamp(lt / Math.max(1, sc.durationSec), 0, 1);
      const drift = microDrift(lt, { ampX: 8.0, ampY: 5.0, ampRotZ: 0.2, freq: 0.35, seed: (sc.order || 1) * 11 });
      const bgZoom = lerp(1.03, 1.12, p);
      bgImg.style.transform = `scale(${bgZoom.toFixed(4)}) translate3d(${drift.dx.toFixed(1)}px, ${drift.dy.toFixed(1)}px, 0px)`;
    }

    if (hl) {
      const hIn = anim(lt, [0.3, 0.9], [0, 1], SmoothEasing.easeOut);
      const hOut = 1 - anim(lt, [sc.durationSec - 0.5, sc.durationSec - 0.1], [0, 1], SmoothEasing.easeIn);
      hl.style.opacity = (hIn * hOut).toFixed(3);
    }

    if (!ctx || !canvas) return;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // Subtle dark architectural chart grid + continuous subtle live scanline (prevents frame freeze!)
    ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
    ctx.lineWidth = 1;
    for (let gx = 160; gx <= W - 160; gx += 160) {
      ctx.beginPath(); ctx.moveTo(gx, 250); ctx.lineTo(gx, H - 140); ctx.stroke();
    }
    for (let gy = 260; gy <= H - 140; gy += 120) {
      ctx.beginPath(); ctx.moveTo(160, gy); ctx.lineTo(W - 160, gy); ctx.stroke();
    }
    const scanX = 160 + ((lt * 110) % (W - 320));
    const scanGrad = ctx.createLinearGradient(scanX - 60, 0, scanX + 60, 0);
    scanGrad.addColorStop(0, "rgba(245, 166, 35, 0)");
    scanGrad.addColorStop(0.5, "rgba(245, 166, 35, 0.08)");
    scanGrad.addColorStop(1, "rgba(245, 166, 35, 0)");
    ctx.fillStyle = scanGrad;
    ctx.fillRect(scanX - 60, 250, 120, H - 390);

    const eff = Math.max(0, lt - cardDur * 0.45);
    const prog = anim(eff, [0.2, Math.min(4.2, sc.durationSec * 0.65)], [0, 1], SmoothEasing.easeInOut);

    if (sc.chartType === "viacom_crash") {
      // Dramatic ViacomCBS $100 -> $48 plunge curve (Zone B safe padT=275)
      const pts = [
        [0.00, 0.28], [0.12, 0.24], [0.24, 0.18], [0.36, 0.14],
        [0.44, 0.26], [0.54, 0.36], [0.64, 0.48], [0.74, 0.64],
        [0.86, 0.80], [1.00, 0.86],
      ];
      drawAnimatedCurve(ctx, W, H, pts, prog, "#EF4444", "VIACOMCBS · MARCH 19–26, 2021", "-52.4%", lt);
    } else if (sc.chartType === "archegos_surge") {
      const pts = [
        [0.00, 0.88], [0.18, 0.85], [0.34, 0.78], [0.50, 0.66],
        [0.64, 0.50], [0.78, 0.32], [0.90, 0.18], [1.00, 0.12],
      ];
      drawAnimatedCurve(ctx, W, H, pts, prog, "#F5A623", "ARCHEGOS GROSS EXPOSURE · 2020–2021", "$160B+", lt);
    } else if (sc.chartType === "concentration_bars" || sc.chartType === "fee_fomo") {
      // Strictly verified numbers ONLY (fixes fb_014!)
      const bars = sc.chartType === "fee_fomo"
        ? [
            { label: "CREDIT SUISSE LOSS", val: "$5.5B", pct: 0.96, col: "#EF4444" },
            { label: "NOMURA HOLDINGS LOSS", val: "$2.85B", pct: 0.52, col: "#EF4444" },
            { label: "MORGAN STANLEY LOSS", val: "$911M", pct: 0.24, col: "#F5A623" },
            { label: "UBS LOSS", val: "$861M", pct: 0.22, col: "#38BDF8" },
          ]
        : [
            { label: "VIACOMCBS FLOAT CONTROLLED", val: "> 50%", pct: 0.94, col: "#EF4444" },
            { label: "DISCOVERY INC.", val: "42%", pct: 0.78, col: "#F5A623" },
            { label: "GSX TECHEDU", val: "48%", pct: 0.86, col: "#F5A623" },
            { label: "BAIDU / TENCENT MUSIC", val: "35%", pct: 0.64, col: "#38BDF8" },
          ];
      bars.forEach((b, i) => {
        const y = 310 + i * 145;
        const bp = anim(eff, [0.25 + i * 0.3, 1.3 + i * 0.3], [0, 1], SmoothEasing.easeOut);
        const pulse = 1.0 + Math.sin(lt * 2.8 + i) * 0.008;
        const maxW = 1120;
        ctx.fillStyle = "rgba(255,255,255,0.06)";
        ctx.fillRect(220, y, maxW, 44);
        ctx.fillStyle = b.col;
        ctx.fillRect(220, y, maxW * b.pct * bp * pulse, 44);
        ctx.font = "700 22px 'JetBrains Mono', Consolas, monospace";
        ctx.fillStyle = "#F4F1EA";
        ctx.fillText(b.label, 220, y - 16);
        ctx.font = "900 40px Inter, Segoe UI, sans-serif";
        ctx.fillStyle = b.col;
        ctx.fillText(b.val, 220 + maxW * b.pct * bp * pulse + 24, y + 36);
      });
    } else if (sc.chartType === "reflexivity_loop") {
      const cx = W * 0.5, cy = H * 0.52, rx = 420, ry = 230;
      const steps = [
        { a: -Math.PI / 2, t: "01 · BUY SHARES", sub: "ACROSS 6 BANKS", col: "#F5A623" },
        { a: 0,            t: "02 · PRICE SURGES", sub: "THIN PUBLIC FLOAT", col: "#38BDF8" },
        { a: Math.PI / 2,  t: "03 · PAPER EQUITY", sub: "COLLATERAL INFLATES", col: "#F5A623" },
        { a: Math.PI,      t: "04 · BORROW MORE", sub: "5x–6x FRESH SWAPS", col: "#EF4444" },
      ];
      // Ring
      ctx.strokeStyle = "rgba(245, 166, 35, 0.32)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
      ctx.stroke();

      // Orbiting pulse dot
      const pulseA = -Math.PI / 2 + lt * 1.1;
      const px = cx + Math.cos(pulseA) * rx;
      const py = cy + Math.sin(pulseA) * ry;
      ctx.fillStyle = "#EF4444";
      ctx.beginPath(); ctx.arc(px, py, 11, 0, Math.PI * 2); ctx.fill();

      steps.forEach((st, i) => {
        const sp = anim(eff, [0.25 + i * 0.45, 0.9 + i * 0.45], [0, 1], SmoothEasing.easeOut);
        const x = cx + Math.cos(st.a) * rx;
        const y = cy + Math.sin(st.a) * ry;
        ctx.globalAlpha = sp;
        ctx.fillStyle = "#0F1219";
        ctx.strokeStyle = st.col;
        ctx.lineWidth = 3;
        ctx.fillRect(x - 185, y - 50, 370, 100);
        ctx.strokeRect(x - 185, y - 50, 370, 100);
        ctx.fillStyle = st.col;
        ctx.font = "800 26px Inter, Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(st.t, x, y - 4);
        ctx.fillStyle = "#CBD5E1";
        ctx.font = "600 18px 'JetBrains Mono', Consolas, monospace";
        ctx.fillText(st.sub, x, y + 28);
        ctx.globalAlpha = 1;
      });
      ctx.textAlign = "left";
    } else if (sc.chartType === "history_timeline" || sc.chartType === "formula_pillars") {
      const items = sc.chartType === "formula_pillars"
        ? [
            { k: "PILLAR 01", t: "ASYMMETRIC", b: "INCENTIVE", sub: "Fees paid upfront; losses socialized later", col: "#F5A623" },
            { k: "PILLAR 02", t: "SHADOW", b: "LEVERAGE", sub: "Off-book swaps hidden from public filings", col: "#38BDF8" },
            { k: "PILLAR 03", t: "BLINDED", b: "BANKS", sub: "Six rivals financing the exact same bet", col: "#EF4444" },
          ]
        : [
            { k: "1995 · LONDON", t: "NICK LEESON", b: "£827M LOST", sub: "233-year Barings Bank sold for £1", col: "#F5A623" },
            { k: "2008 · PARIS", t: "J. KERVIEL", b: "€4.9B LOST", sub: "€50B hidden bets on Delta One desk", col: "#38BDF8" },
            { k: "2021 · NEW YORK", t: "BILL HWANG", b: "$160B SWAP", sub: "$100B wiped · Credit Suisse fatal wound", col: "#EF4444" },
          ];
      items.forEach((it, i) => {
        const x = 180 + i * 545;
        const sp = springAnim(eff, 0.25 + i * 0.55, [0, 1], SPRING_PRESETS.cardSettle);
        const yOff = (1 - sp) * 70;
        ctx.globalAlpha = clamp(sp, 0, 1);
        ctx.fillStyle = "rgba(18, 22, 31, 0.92)";
        ctx.fillRect(x, 280 + yOff, 470, 520);
        ctx.fillStyle = it.col;
        ctx.fillRect(x, 280 + yOff, 470, 8);
        ctx.font = "700 20px 'JetBrains Mono', Consolas, monospace";
        ctx.fillText(it.k, x + 36, 345 + yOff);
        ctx.fillStyle = "#F8F5EE";
        ctx.font = "900 48px Inter, Segoe UI, sans-serif";
        ctx.fillText(it.t, x + 36, 435 + yOff);
        ctx.fillStyle = it.col;
        ctx.font = "900 54px Inter, Segoe UI, sans-serif";
        ctx.fillText(it.b, x + 36, 515 + yOff);
        ctx.fillStyle = "rgba(244, 241, 234, 0.78)";
        ctx.font = "500 24px Inter, Segoe UI, sans-serif";
        ctx.fillText(it.sub, x + 36, 610 + yOff);
        ctx.globalAlpha = 1;
      });
    }
  };
}

function drawAnimatedCurve(ctx, W, H, pts, prog, color, label, endBadge, lt = 0) {
  // 4-Zone Layout Contract: Zone B starts cleanly at padT=275 below Zone A top-left headline!
  const padL = 180, padR = 220, padT = 275, padB = 165;
  const cw = W - padL - padR;
  const ch = H - padT - padB;

  const toXY = ([nx, ny]) => [padL + nx * cw, padT + ny * ch];
  const totalSegs = pts.length - 1;
  const f = prog * totalSegs;
  const fullSegs = Math.floor(f);
  const rem = f - fullSegs;

  const rendered = [toXY(pts[0])];
  for (let i = 0; i < fullSegs && i < totalSegs; i++) {
    rendered.push(toXY(pts[i + 1]));
  }
  if (fullSegs < totalSegs && rem > 0) {
    const a = toXY(pts[fullSegs]);
    const b = toXY(pts[fullSegs + 1]);
    rendered.push([lerp(a[0], b[0], rem), lerp(a[1], b[1], rem)]);
  }

  // Area fill under curve
  if (rendered.length > 1) {
    const grad = ctx.createLinearGradient(0, padT, 0, H - padB);
    grad.addColorStop(0, color + "44");
    grad.addColorStop(1, color + "00");
    ctx.beginPath();
    ctx.moveTo(rendered[0][0], H - padB);
    rendered.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.lineTo(rendered[rendered.length - 1][0], H - padB);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Glowing double stroke
    ctx.beginPath();
    rendered.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.strokeStyle = color + "40";
    ctx.lineWidth = 14;
    ctx.lineJoin = "round";
    ctx.stroke();

    ctx.beginPath();
    rendered.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.stroke();

    const tip = rendered[rendered.length - 1];
    const pulseR = 14 + Math.sin(lt * 5.0) * 5;
    ctx.strokeStyle = color + "88";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(tip[0], tip[1], pulseR, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath(); ctx.arc(tip[0], tip[1], 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.stroke();

    if (prog > 0.2) {
      ctx.font = "900 64px Inter, Segoe UI, sans-serif";
      ctx.fillStyle = color;
      ctx.fillText(endBadge, Math.min(W - 360, tip[0] + 22), Math.max(250, tip[1] - 18));
    }
  }

  ctx.font = "700 22px 'JetBrains Mono', Consolas, monospace";
  ctx.fillStyle = "rgba(244, 241, 234, 0.72)";
  ctx.fillText(label, padL, padT - 34);
}

/* =========================================================================
   7. FORENSIC REDACTED DOCUMENT WITH HIGHLIGHTER SWEEP
   ========================================================================= */
function setupDocument(slotEl, sc, chCard) {
  const sheet = slotEl.querySelector(".doc-sheet");
  const hls = Array.from(slotEl.querySelectorAll(".doc-hl"));
  const cardDur = chCard ? 1.8 : 0;

  return (lt) => {
    if (chCard) {
      const cardOp = 1 - anim(lt, [1.25, cardDur], [0, 1], SmoothEasing.easeInOut);
      chCard.style.opacity = cardOp.toFixed(3);
      chCard.style.display = cardOp > 0.01 ? "flex" : "none";
    }
    const eff = Math.max(0, lt - cardDur * 0.4);
    const sp = springAnim(eff, 0.1, [0, 1], SPRING_PRESETS.cardSettle);
    const drift = microDrift(lt, { ampX: 2.5, ampY: 2.0, ampRotZ: 0.12, freq: 0.26, seed: sc.order * 23 });
    const zoom = lerp(0.96, 1.04, clamp(lt / Math.max(1, sc.durationSec), 0, 1));
    if (sheet) {
      sheet.style.opacity = clamp(eff / 0.35, 0, 1).toFixed(3);
      sheet.style.transform =
        `translate(calc(-50% + ${drift.dx.toFixed(1)}px), calc(-50% + ${((1 - sp) * 42 + drift.dy).toFixed(1)}px)) ` +
        `scale(${zoom.toFixed(4)}) rotate(${(-0.4 + drift.dRotZ).toFixed(2)}deg)`;
    }
    hls.forEach((el, idx) => {
      const p = anim(eff, [0.7 + idx * 0.9, 1.5 + idx * 0.9], [0, 1], SmoothEasing.easeOut);
      el.style.clipPath = `inset(0 ${((1 - p) * 100).toFixed(1)}% 0 0)`;
    });
  };
}
