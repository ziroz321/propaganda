export function initChapterEngine(cfg) {
  const viewport = document.getElementById("viewport");
  const root = document.getElementById("root");
  const cutDip = document.getElementById("cut-dip");
  const v1CamWrap = document.getElementById("v1-cam-wrap");
  const v1CamA = document.getElementById("v1-camA");
  const v1CamB = document.getElementById("v1-camB");

  const w = Number(viewport?.dataset.width || 640);
  const h = Number(viewport?.dataset.height || 360);
  if (root) {
    root.style.transform = `scale(${w / 1920}, ${h / 1080})`;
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
      s.el.style.transform = sceneTx ? `translate3d(${sceneTx.toFixed(1)}px, 0, 0)` : "none";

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
          sh.el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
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
          co.style.transform = `translate3d(${((1 - enter) * 44).toFixed(1)}px, 0, 0)`;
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
      v1CamWrap.style.transform = `translate3d(0px, ${baseY}px, 0) scale(${(baseScale + 0.015 * cycleP).toFixed(4)})`;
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
