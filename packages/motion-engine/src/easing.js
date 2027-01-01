/**
 * PROPAGANDA — Authoritative Motion, Camera, Spring & Noise Engine (v2.0)
 * Source of truth: docs/motion-easing-guide.md
 * Zero dependencies — deterministic .seek(tSec) across HyperFrames, Three.js, Remotion, and Node.
 */

export function createCubicBezier(p1x, p1y, p2x, p2y) {
  return function solve(t) {
    const u = Math.max(0, Math.min(1, t));
    if (u === 0 || u === 1) return u;
    let x = u;
    for (let i = 0; i < 6; i++) {
      const cx =
        3 * p1x * x * (1 - x) * (1 - x) +
        3 * p2x * x * x * (1 - x) +
        x * x * x -
        u;
      const dx =
        3 * p1x * (1 - x) * (1 - 3 * x) +
        3 * p2x * x * (2 - 3 * x) +
        3 * x * x;
      if (Math.abs(dx) < 1e-6) break;
      x = Math.max(0, Math.min(1, x - cx / dx));
    }
    return (
      3 * p1y * x * (1 - x) * (1 - x) +
      3 * p2y * x * x * (1 - x) +
      x * x * x
    );
  };
}

export const SmoothEasing = {
  /** 1. Smooth Ease-In (exits, whip transitions, rapid pull-ins) */
  easeIn: createCubicBezier(0.55, 0.05, 0.85, 0.15),
  /** 2. Smooth Ease-Out (default for entrances, highlighter sweeps, post-cut settles) */
  easeOut: createCubicBezier(0.16, 1.0, 0.3, 1.0),
  /** 3. Smooth Ease-In-Out (element-to-element camera pans, 3D maps, balanced reveals) */
  easeInOut: createCubicBezier(0.65, 0.0, 0.35, 1.0),
  /** 4. Inverted S-Curve (fast entry -> mid-frame reading pause -> fast exit) */
  easeOutIn: createCubicBezier(0.15, 0.85, 0.85, 0.15),
  /** Reserved exclusively for ultra-slow archival background drift */
  linearArchival: (t) => Math.max(0, Math.min(1, t)),
};

export function anim(value, [inStart, inEnd], [outStart, outEnd], easingFn = SmoothEasing.easeOut) {
  if (inEnd === inStart) return outEnd;
  const raw = Math.max(0, Math.min(1, (value - inStart) / (inEnd - inStart)));
  return outStart + (outEnd - outStart) * easingFn(raw);
}

/**
 * Perceptual logarithmic zoom interpolation.
 * Prevents the visual front-loading distortion of linear zoom (e.g. 1x -> 3x).
 */
export function lerpLogZoom(z0 = 1, z1 = 1, p = 0) {
  const safe0 = Math.max(0.05, Number(z0) || 1);
  const safe1 = Math.max(0.05, Number(z1) || 1);
  if (Math.abs(safe0 - safe1) < 1e-6) return safe0;
  return Math.exp(Math.log(safe0) + (Math.log(safe1) - Math.log(safe0)) * p);
}

/**
 * Van Wijk & Nuij (2003) "Smooth and Efficient Zooming and Panning" hyperbolic camera arc.
 * Pulls back smoothly along an optimal perceptual arc during long pans across maps/documents.
 */
export function createVanWijkArc(
  [cx0, cy0, z0 = 1],
  [cx1, cy1, z1 = 1],
  { viewWidth = 640, rho = Math.SQRT2, speed = 1.2 } = {}
) {
  const w0 = viewWidth / Math.max(0.05, z0);
  const w1 = viewWidth / Math.max(0.05, z1);
  const dx = cx1 - cx0;
  const dy = cy1 - cy0;
  const d = Math.hypot(dx, dy);

  if (d < 1e-3) {
    const S = Math.abs(Math.log(w1 / w0)) / Math.max(0.1, rho);
    const fn = (p) => ({
      cx: cx0 + dx * p,
      cy: cy0 + dy * p,
      zoom: lerpLogZoom(z0, z1, p),
    });
    fn.recommendedDurationSec = Math.max(0.35, S / Math.max(0.1, speed));
    return fn;
  }

  const rho2 = rho * rho;
  const rho4 = rho2 * rho2;
  const b0 = (w1 * w1 - w0 * w0 + rho4 * d * d) / (2 * w0 * rho2 * d);
  const b1 = (w1 * w1 - w0 * w0 - rho4 * d * d) / (2 * w1 * rho2 * d);
  const r0 = Math.log(-b0 + Math.hypot(b0, 1));
  const r1 = Math.log(-b1 + Math.hypot(b1, 1));
  const S = (r1 - r0) / rho;

  const coshR0 = Math.cosh(r0);
  const sinhR0 = Math.sinh(r0);

  const fn = (p) => {
    const clamped = Math.max(0, Math.min(1, p));
    const s = clamped * S;
    const arg = rho * s + r0;
    const u = (w0 / (rho2 * d)) * (coshR0 * Math.tanh(arg) - sinhR0);
    const w = w0 * (coshR0 / Math.cosh(arg));
    return {
      cx: cx0 + u * dx,
      cy: cy0 + u * dy,
      zoom: viewWidth / Math.max(1e-3, w),
    };
  };
  fn.recommendedDurationSec = Math.max(0.35, Math.abs(S) / Math.max(0.1, speed));
  return fn;
}

/**
 * 1D Catmull-Rom spline interpolation (prevents zero-velocity stalls at middle waypoints).
 */
export function catmullRom1D(p0, p1, p2, p3, t, tension = 0.5) {
  const v0 = (p2 - p0) * tension;
  const v1 = (p3 - p1) * tension;
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * p1 - 2 * p2 + v0 + v1) * t3 + (-3 * p1 + 3 * p2 - 2 * v0 - v1) * t2 + v0 * t + p1;
}

/**
 * Analytical closed-form Damped Harmonic Oscillator (100% seek-safe spring physics).
 * Returns progress around [0 -> 1] (may slightly overshoot > 1 when under-damped).
 */
export function solveSpring(elapsedSec, { stiffness = 210, damping = 24, mass = 1 } = {}) {
  if (elapsedSec <= 0) return 0;
  const k = Math.max(1, stiffness);
  const c = Math.max(0.1, damping);
  const m = Math.max(0.05, mass);
  const omega0 = Math.sqrt(k / m);
  const zeta = c / (2 * Math.sqrt(k * m));

  if (zeta < 1 - 1e-5) {
    const omegaD = omega0 * Math.sqrt(1 - zeta * zeta);
    const envelope = Math.exp(-zeta * omega0 * elapsedSec);
    return (
      1 -
      envelope *
        (Math.cos(omegaD * elapsedSec) + ((zeta * omega0) / omegaD) * Math.sin(omegaD * elapsedSec))
    );
  }
  if (Math.abs(zeta - 1) <= 1e-5) {
    return 1 - (1 + omega0 * elapsedSec) * Math.exp(-omega0 * elapsedSec);
  }
  const s = omega0 * Math.sqrt(zeta * zeta - 1);
  const r1 = -zeta * omega0 + s;
  const r2 = -zeta * omega0 - s;
  return 1 - (r2 * Math.exp(r1 * elapsedSec) - r1 * Math.exp(r2 * elapsedSec)) / (r2 - r1);
}

/** Authoritative Secondary Follow-Through Spring Presets (Section 3 -> Section 5 bridge) */
export const SPRING_PRESETS = {
  /** Crisp editorial card/document landing with zero cartoon bounce */
  cardSettle: { stiffness: 210, damping: 24, mass: 1.0, delaySec: 0 },
  /** 2–3 frame delayed shadow/backing settle for physical depth separation */
  shadowLag: { stiffness: 150, damping: 21, mass: 1.15, delaySec: 0.045 },
  /** Tactile micro-overshoot for evidence pins, stamps, tape, and map markers */
  pinBounce: { stiffness: 320, damping: 15, mass: 0.85, delaySec: 0 },
};

export function springAnim(tSec, startSec, [from, to], presetOrOpts = SPRING_PRESETS.cardSettle) {
  const opts =
    typeof presetOrOpts === "string"
      ? SPRING_PRESETS[presetOrOpts] || SPRING_PRESETS.cardSettle
      : presetOrOpts;
  const localT = tSec - startSec - (opts.delaySec || 0);
  const p = solveSpring(localT, opts);
  return from + (to - from) * p;
}

/**
 * Deterministic 2D Gradient Noise (C2 quintic fade) for organic camera breathing on hold beats.
 */
function hash2D(ix, iy, seed) {
  let h = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function noise2D(x, y, seed = 42) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const ux = fade(fx);
  const uy = fade(fy);

  const gradDot = (gx, gy, dx, dy) => {
    const angle = hash2D(gx, gy, seed) * Math.PI * 2;
    return Math.cos(angle) * dx + Math.sin(angle) * dy;
  };

  const n00 = gradDot(ix, iy, fx, fy);
  const n10 = gradDot(ix + 1, iy, fx - 1, fy);
  const n01 = gradDot(ix, iy + 1, fx, fy - 1);
  const n11 = gradDot(ix + 1, iy + 1, fx - 1, fy - 1);

  const nx0 = n00 + (n10 - n00) * ux;
  const nx1 = n01 + (n11 - n01) * ux;
  return (nx0 + (nx1 - nx0) * uy) * 1.4142;
}

export function microDrift(
  tSec,
  { ampX = 2.2, ampY = 1.6, ampRotZ = 0.2, freq = 0.36, seed = 42 } = {}
) {
  const u = tSec * freq;
  return {
    dx: noise2D(u, 1.37, seed) * ampX,
    dy: noise2D(7.91, u, seed + 17) * ampY,
    dRotZ: noise2D(u * 0.85, 19.3, seed + 53) * ampRotZ,
  };
}

/**
 * Continuous keyframe camera evaluator (prevents unintentional zoom jumps before pans).
 * Modes supported on k1.mode:
 *   "easeInOut" | "easeOut" | "easeIn" | "easeOutIn" | "arc" (Van Wijk) | "spline" (Catmull-Rom) | "hold" | "cut"
 */
export function evaluateCameraTrack(
  keyframes,
  t,
  { viewWidth = 640, rho = Math.SQRT2, holdMicroDrift = false, driftOptions = {} } = {}
) {
  if (!keyframes || keyframes.length === 0) {
    return { cx: 0, cy: 0, zoom: 1, rotX: 0, rotY: 0, rotZ: 0 };
  }
  const withDefaults = (k) => ({
    cx: k.cx ?? 0,
    cy: k.cy ?? 0,
    zoom: k.zoom ?? 1,
    rotX: k.rotX ?? 0,
    rotY: k.rotY ?? 0,
    rotZ: k.rotZ ?? 0,
  });

  if (t <= keyframes[0].t) return withDefaults(keyframes[0]);
  const last = keyframes[keyframes.length - 1];
  if (t >= last.t) return withDefaults(last);

  for (let i = 0; i < keyframes.length - 1; i++) {
    const k0 = keyframes[i];
    const k1 = keyframes[i + 1];
    if (t >= k0.t && t <= k1.t) {
      const mode = k1.mode || "easeInOut";
      const rawT = Math.max(0, Math.min(1, (t - k0.t) / Math.max(1e-6, k1.t - k0.t)));

      if (mode === "hold") {
        const base = withDefaults(k0);
        if (!holdMicroDrift) return base;
        const env = Math.sin(Math.PI * rawT); // zero at keyframe boundaries so continuity never breaks!
        const d = microDrift(t, driftOptions);
        return {
          ...base,
          cx: base.cx + d.dx * env,
          cy: base.cy + d.dy * env,
          rotZ: base.rotZ + d.dRotZ * env,
        };
      }

      if (mode === "cut") {
        return withDefaults(t < k1.t ? k0 : k1);
      }

      const lerp = (a, b, p) => (a ?? 0) + ((b ?? 0) - (a ?? 0)) * p;

      if (mode === "arc") {
        const p = SmoothEasing.easeInOut(rawT);
        const arc = createVanWijkArc(
          [k0.cx ?? 0, k0.cy ?? 0, k0.zoom ?? 1],
          [k1.cx ?? 0, k1.cy ?? 0, k1.zoom ?? 1],
          { viewWidth, rho }
        )(p);
        return {
          cx: arc.cx,
          cy: arc.cy,
          zoom: arc.zoom,
          rotX: lerp(k0.rotX, k1.rotX, p),
          rotY: lerp(k0.rotY, k1.rotY, p),
          rotZ: lerp(k0.rotZ, k1.rotZ, p),
        };
      }

      if (mode === "spline") {
        const km1 = keyframes[Math.max(0, i - 1)];
        const kp2 = keyframes[Math.min(keyframes.length - 1, i + 2)];
        const logZ = catmullRom1D(
          Math.log(Math.max(0.05, km1.zoom ?? 1)),
          Math.log(Math.max(0.05, k0.zoom ?? 1)),
          Math.log(Math.max(0.05, k1.zoom ?? 1)),
          Math.log(Math.max(0.05, kp2.zoom ?? 1)),
          rawT
        );
        return {
          cx: catmullRom1D(km1.cx ?? 0, k0.cx ?? 0, k1.cx ?? 0, kp2.cx ?? 0, rawT),
          cy: catmullRom1D(km1.cy ?? 0, k0.cy ?? 0, k1.cy ?? 0, kp2.cy ?? 0, rawT),
          zoom: Math.exp(logZ),
          rotX: catmullRom1D(km1.rotX ?? 0, k0.rotX ?? 0, k1.rotX ?? 0, kp2.rotX ?? 0, rawT),
          rotY: catmullRom1D(km1.rotY ?? 0, k0.rotY ?? 0, k1.rotY ?? 0, kp2.rotY ?? 0, rawT),
          rotZ: catmullRom1D(km1.rotZ ?? 0, k0.rotZ ?? 0, k1.rotZ ?? 0, kp2.rotZ ?? 0, rawT),
        };
      }

      const easeFn = SmoothEasing[mode] || SmoothEasing.easeInOut;
      const p = easeFn(rawT);
      return {
        cx: lerp(k0.cx, k1.cx, p),
        cy: lerp(k0.cy, k1.cy, p),
        zoom: lerpLogZoom(k0.zoom ?? 1, k1.zoom ?? 1, p),
        rotX: lerp(k0.rotX, k1.rotX, p),
        rotY: lerp(k0.rotY, k1.rotY, p),
        rotZ: lerp(k0.rotZ, k1.rotZ, p),
      };
    }
  }
  return withDefaults(last);
}

/**
 * Computes instantaneous 180-degree shutter directional velocity blur (px) for SVG feGaussianBlur.
 * Returns { blurX: 0, blurY: 0, active: false } on calm moves so 95% of frames pay zero blur cost.
 */
export function computeCameraVelocityBlur(
  keyframes,
  t,
  { fps = 24, shutterAngle = 180, minBlurPx = 0.85, maxBlurPx = 14, viewWidth = 640 } = {}
) {
  const dt = 1 / Math.max(12, fps * 2);
  const cPrev = evaluateCameraTrack(keyframes, Math.max(0, t - dt), { viewWidth });
  const cNext = evaluateCameraTrack(keyframes, t + dt, { viewWidth });
  const shutterFraction = (shutterAngle / 360) / Math.max(12, fps);
  const vxPerSec = (cNext.cx - cPrev.cx) / (2 * dt);
  const vyPerSec = (cNext.cy - cPrev.cy) / (2 * dt);
  const vzPerSec = Math.abs(Math.log(Math.max(0.05, cNext.zoom) / Math.max(0.05, cPrev.zoom))) / (2 * dt);

  const zoomRadialPx = vzPerSec * (viewWidth * 0.22) * shutterFraction;
  const rawBx = Math.min(maxBlurPx, Math.abs(vxPerSec) * shutterFraction * 0.55 + zoomRadialPx);
  const rawBy = Math.min(maxBlurPx, Math.abs(vyPerSec) * shutterFraction * 0.55 + zoomRadialPx);

  if (rawBx < minBlurPx && rawBy < minBlurPx) {
    return { blurX: 0, blurY: 0, active: false };
  }
  return {
    blurX: Number(rawBx.toFixed(2)),
    blurY: Number(rawBy.toFixed(2)),
    active: true,
  };
}
