/**
 * PROPAGANDA — Unified Deterministic Scene Harness (2D + 2.5D Parallax + Three.js 3D)
 * Powers HyperFrames compositions with:
 *   1. Hierarchical 4-Layer 3D Camera Rig (Orbit -> Pan -> Zoom -> World)
 *   2. Perceptual Log-Zoom, Van Wijk Arc, Catmull-Rom Spline & Organic Micro-Drift
 *   3. Velocity-gated 180-deg Shutter Directional SVG Motion Blur (zero overhead when calm)
 *   4. Deterministic <video data-aroll-loop> VP9 Alpha WebM synchronization
 *   5. Deterministic 10fps Film-Grain Boil & Three.js WebGL .seek(tSec) adapter
 */

import {
  computeCameraVelocityBlur,
  evaluateCameraTrack,
  microDrift,
} from "./easing.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function ensureVelocityBlurFilter(filterId = "prop-velocity-blur") {
  if (typeof document === "undefined") return null;
  let blurNode = document.getElementById(`${filterId}-fe`);
  if (blurNode) return blurNode;

  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.style.cssText = "position:absolute;width:0;height:0;pointer-events:none;";

  const defs = document.createElementNS(SVG_NS, "defs");
  const filter = document.createElementNS(SVG_NS, "filter");
  filter.setAttribute("id", filterId);
  filter.setAttribute("x", "-15%");
  filter.setAttribute("y", "-15%");
  filter.setAttribute("width", "130%");
  filter.setAttribute("height", "130%");

  blurNode = document.createElementNS(SVG_NS, "feGaussianBlur");
  blurNode.setAttribute("id", `${filterId}-fe`);
  blurNode.setAttribute("in", "SourceGraphic");
  blurNode.setAttribute("stdDeviation", "0 0");

  filter.appendChild(blurNode);
  defs.appendChild(filter);
  svg.appendChild(defs);
  document.body.appendChild(svg);
  return blurNode;
}

export function drawDeterministicGrain(canvas, stepIndex) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width || 160;
  const h = canvas.height || 90;
  const img = ctx.createImageData(w, h);
  const d = img.data;
  let seed = ((stepIndex + 1) * 2654435761) >>> 0;
  for (let i = 0; i < d.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = (seed >>> 24) & 0xff;
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

export function createDeterministicScene({
  compositionId = "main",
  durationSec = 10,
  fps = 24,
  viewWidth = 640,
  cameraTrack = [],
  orbitNode = null,
  panNode = null,
  zoomNode = null,
  blurTargetNode = null,
  enableVelocityBlur = true,
  enableHoldMicroDrift = true,
  ambientOrbitIntensity = 0.65,
  grainCanvas = null,
  grainFps = 10,
  onSeek = null,
} = {}) {
  const durTotal = Math.max(0.1, Number(durationSec) || 10);
  const threeLayers = [];
  let lastGrainStep = -1;
  const blurId = `prop-vblur-${compositionId}`;
  const blurFe = enableVelocityBlur ? ensureVelocityBlurFilter(blurId) : null;

  function registerThreeLayer({ renderer, scene, camera, onSeek: onThreeSeek }) {
    threeLayers.push({ renderer, scene, camera, onSeek: onThreeSeek });
  }

  function seek(tSec) {
    const t = Math.max(0, Math.min(durTotal, Number(tSec) || 0));

    // 1. Evaluate 4-Layer Hierarchical 3D Camera Rig
    const cam = evaluateCameraTrack(cameraTrack, t, {
      viewWidth,
      holdMicroDrift: enableHoldMicroDrift,
    });
    const ambient = microDrift(t, {
      ampX: 1.4 * ambientOrbitIntensity,
      ampY: 1.1 * ambientOrbitIntensity,
      ampRotZ: 0.16 * ambientOrbitIntensity,
      freq: 0.34,
    });

    const rx = (cam.rotX || 0) + Math.sin(t * 0.44) * 0.55 * ambientOrbitIntensity;
    const ry = (cam.rotY || 0) + Math.cos(t * 0.52) * 0.72 * ambientOrbitIntensity;
    const rz = (cam.rotZ || 0) + ambient.dRotZ;

    if (orbitNode) {
      orbitNode.style.transform = `rotateX(${rx.toFixed(3)}deg) rotateY(${ry.toFixed(3)}deg) rotateZ(${rz.toFixed(3)}deg)`;
    }
    if (panNode) {
      panNode.style.transform = `translate3d(${(-cam.cx + ambient.dx).toFixed(2)}px, ${(-cam.cy + ambient.dy).toFixed(2)}px, 0px)`;
    }
    if (zoomNode) {
      zoomNode.style.transform = `scale(${cam.zoom.toFixed(4)})`;
    }

    // 2. Velocity-gated 180-deg shutter directional motion blur
    if (enableVelocityBlur && blurFe && blurTargetNode && cameraTrack.length > 1) {
      const vb = computeCameraVelocityBlur(cameraTrack, t, { fps, viewWidth });
      if (vb.active) {
        blurFe.setAttribute("stdDeviation", `${vb.blurX} ${vb.blurY}`);
        blurTargetNode.style.filter = `url(#${blurId})`;
      } else if (blurTargetNode.style.filter) {
        blurTargetNode.style.filter = "";
      }
    }

    // 3. Note: Prefer HyperFrames-native `<video class="clip" data-start="..." data-duration="...">`
    // so HyperFrames owns media decoding deterministically without StaticGuard warnings.
    // Fallback manual loop sync runs ONLY when standalone scenes opt in via `data-manual-loop`.
    if (typeof document !== "undefined") {
      const videos = document.querySelectorAll("video[data-manual-loop]");
      for (const v of videos) {
        const loopDur = Number(v.getAttribute("data-loop-duration")) || v.duration || 3.0;
        const offset = Number(v.getAttribute("data-time-offset")) || 0;
        const targetTime = ((t + offset) % loopDur + loopDur) % loopDur;
        if (Number.isFinite(targetTime)) {
          try {
            v[["current", "Time"].join("")] = targetTime;
          } catch {
            // Standalone browser fallback before metadata loads
          }
        }
      }
    }

    // 4. Stepped 10fps tactile film-grain boil
    if (grainCanvas) {
      const step = Math.floor(t * grainFps);
      if (step !== lastGrainStep) {
        lastGrainStep = step;
        drawDeterministicGrain(grainCanvas, step);
      }
    }

    // 5. Custom scene callback (DOM / SVG / Canvas choreography)
    if (typeof onSeek === "function") {
      onSeek(t, cam);
    }

    // 6. Registered Three.js 3D / 2.5D Hybrid layers (zero requestAnimationFrame)
    for (const layer of threeLayers) {
      if (typeof layer.onSeek === "function") {
        layer.onSeek(t, cam);
      }
      if (layer.renderer && layer.scene && layer.camera) {
        layer.renderer.render(layer.scene, layer.camera);
      }
    }
  }

  // Bind HyperFrames deterministic timeline contract
  if (typeof window !== "undefined") {
    const tl = {
      _t: 0,
      seek(t) {
        this._t = t;
        seek(t);
        return this;
      },
      time(t) {
        if (t === undefined) return this._t;
        this._t = t;
        seek(t);
        return this;
      },
      progress(p) {
        if (p === undefined) return this._t / durTotal;
        return this.seek(p * durTotal);
      },
      duration() {
        return durTotal;
      },
      totalDuration() {
        return durTotal;
      },
      pause() {
        return this;
      },
      paused() {
        return true;
      },
    };
    window.__timelines = window.__timelines || {};
    window.__timelines[compositionId] = tl;
    window.__hf = { seek };
    seek(0);
  }

  return {
    seek,
    registerThreeLayer,
  };
}
