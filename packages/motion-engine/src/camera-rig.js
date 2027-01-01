/**
 * Deterministic 3D Camera Rig for PROPAGANDA.
 * Drives calm 3D camera float ONLY on the camera world container, plus
 * element tracking pans and dramatic shock zoom-in / zoom-out transitions.
 * Zero requestAnimationFrame — evaluated purely from seekHook(tMs, tSec).
 */

export function computeCameraTransform(
  state,
  tSec,
  { perspectivePx = 1400, floatIntensity = 1.0, scale = 1.0 } = {}
) {
  const floatX = Math.sin(tSec * 0.72) * 5.5 * floatIntensity * scale;
  const floatY = Math.cos(tSec * 0.56) * 4.5 * floatIntensity * scale;
  const floatRotX = Math.sin(tSec * 0.48 + 0.4) * 1.15 * floatIntensity;
  const floatRotY = Math.cos(tSec * 0.62) * 1.45 * floatIntensity;
  const floatRotZ = Math.sin(tSec * 0.39) * 0.35 * floatIntensity;

  const tx = (state?.x || 0) * scale + floatX;
  const ty = (state?.y || 0) * scale + floatY;
  const rx = (state?.rotX || 0) + floatRotX;
  const ry = (state?.rotY || 0) + floatRotY;
  const rz = (state?.rotZ || 0) + floatRotZ;
  const zoom = Number.isFinite(state?.zoom) ? state.zoom : 1.0;

  return (
    `perspective(${perspectivePx}px) ` +
    `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0px) ` +
    `rotateX(${rx.toFixed(3)}deg) ` +
    `rotateY(${ry.toFixed(3)}deg) ` +
    `rotateZ(${rz.toFixed(3)}deg) ` +
    `scale(${zoom.toFixed(4)})`
  );
}

/**
 * Create a camera viewport + world wrapper inside `root` and bind it to `bridge`.
 */
export function createCameraRig({
  root,
  bridge,
  anime,
  easings,
  scale = 1.0,
  floatIntensity = 1.0,
  baseZoom = 1.0,
  perspectivePx = 1400,
  zIndex = 3,
} = {}) {
  const viewport = document.createElement("div");
  viewport.id = "prop-camera-viewport";
  viewport.style.cssText = `
    position: absolute;
    inset: 0;
    overflow: hidden;
    z-index: ${zIndex};
    pointer-events: none;
  `;

  const world = document.createElement("div");
  world.id = "prop-camera-world";
  world.style.cssText = `
    position: absolute;
    inset: 0;
    transform-origin: center center;
    transform-style: preserve-3d;
    will-change: transform;
  `;
  viewport.appendChild(world);
  root.appendChild(viewport);

  const state = {
    x: 0,
    y: 0,
    zoom: baseZoom,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
  };

  const camTl = anime.createTimeline({ autoplay: false });

  function focusAt(
    atMs,
    { x = 0, y = 0, zoom = baseZoom, rotX = 0, rotY = 0, rotZ = 0, duration = 680, ease = easings.signature } = {}
  ) {
    camTl.add(
      state,
      {
        x,
        y,
        zoom,
        rotX,
        rotY,
        rotZ,
        duration,
        ease,
      },
      Math.max(0, Math.round(atMs))
    );
    return rigApi;
  }

  function shockZoomIn(atMs, { zoom = baseZoom * 1.2, x = 0, y = 0, rotZ = 0, rotX = 0, rotY = 0, duration = 420 } = {}) {
    return focusAt(atMs, { x, y, zoom, rotX, rotY, rotZ, duration, ease: easings.signature });
  }

  function shockZoomOut(atMs, { zoom = baseZoom * 1.02, x = 0, y = 0, rotZ = 0, rotX = 0, rotY = 0, duration = 480 } = {}) {
    return focusAt(atMs, { x, y, zoom, rotX, rotY, rotZ, duration, ease: easings.signature });
  }

  function applySceneCameraTracks(scene) {
    const tracks = scene?.motion_spec?.element_tracks || [];
    for (const tr of tracks) {
      if (tr?.target === "camera" && tr?.props) {
        focusAt(tr.start_ms || 0, {
          ...tr.props,
          duration: tr.duration_ms || 640,
        });
      }
    }
    return rigApi;
  }

  function attach() {
    bridge.addAnimeTimeline(camTl).addSeekHook((_tMs, tSec) => {
      world.style.transform = computeCameraTransform(state, tSec, {
        perspectivePx,
        floatIntensity,
        scale,
      });
    });
    return rigApi;
  }

  const rigApi = {
    viewport,
    world,
    state,
    timeline: camTl,
    focusAt,
    shockZoomIn,
    shockZoomOut,
    applySceneCameraTracks,
    attach,
  };
  return rigApi;
}
