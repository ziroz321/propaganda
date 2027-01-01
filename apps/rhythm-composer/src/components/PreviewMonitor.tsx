import React from "react";
import {
  BarChart3,
  BookOpen,
  Box,
  FileText,
  Film,
  Image as ImageIcon,
  MapPin,
  MonitorPlay,
  Smile,
  Sparkles,
  Type,
  User,
  Volume2,
  VolumeX,
} from "lucide-react";
import { ComputedShot, SHOT_TYPE_MAP, TRANSITION_MAP } from "../types";

interface PreviewMonitorProps {
  currentTime: number;
  activeShot: ComputedShot | undefined;
  prevShot: ComputedShot | undefined;
  totalDuration: number;
}

function ShotIcon({ type, size = 64 }: { type: ComputedShot["type"]; size?: number }) {
  switch (type) {
    case "a_roll":
      return <User size={size} strokeWidth={1.8} />;
    case "video":
      return <Film size={size} strokeWidth={1.8} />;
    case "image":
      return <ImageIcon size={size} strokeWidth={1.8} />;
    case "chart":
      return <BarChart3 size={size} strokeWidth={1.8} />;
    case "motion_graphics":
      return <Sparkles size={size} strokeWidth={1.8} />;
    case "kinetic_typography":
      return <Type size={size} strokeWidth={1.8} />;
    case "chapter":
      return <BookOpen size={size} strokeWidth={1.8} />;
    case "document":
      return <FileText size={size} strokeWidth={1.8} />;
    case "map":
      return <MapPin size={size} strokeWidth={1.8} />;
    case "scene_3d":
      return <Box size={size} strokeWidth={1.8} />;
    case "screen_recording":
      return <MonitorPlay size={size} strokeWidth={1.8} />;
    case "meme":
      return <Smile size={size} strokeWidth={1.8} />;
    case "silent_scene":
      return <VolumeX size={size} strokeWidth={1.8} />;
    case "audio_only":
      return <Volume2 size={size} strokeWidth={1.8} />;
  }
}

function renderSymbolicBody(shot: ComputedShot) {
  const meta = SHOT_TYPE_MAP[shot.type];
  if (shot.type === "kinetic_typography") {
    return (
      <div style={{ maxWidth: 640 }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: "#DC2626", marginBottom: 10 }}>
          KINETIC TYPOGRAPHY
        </div>
        <div style={{ fontSize: 40, fontWeight: 900, lineHeight: 1.3, color: "#FFFFFF" }}>
          {shot.description || shot.name}
        </div>
      </div>
    );
  }
  if (shot.type === "chapter") {
    return (
      <div style={{ maxWidth: 640 }}>
        <div style={{ width: 72, height: 4, background: "#DC2626", margin: "0 auto 16px" }} />
        <div style={{ fontSize: 46, fontWeight: 900, color: "#FFFFFF" }}>{shot.name}</div>
        {shot.description && (
          <div style={{ fontSize: 22, fontWeight: 600, color: "#A1A1AA", marginTop: 10 }}>
            {shot.description}
          </div>
        )}
      </div>
    );
  }
  if (shot.type === "audio_only") {
    return (
      <>
        <Volume2 size={74} strokeWidth={1.6} color="#F4F4F5" />
        <div className="mono" style={{ fontSize: 18, fontWeight: 800, letterSpacing: "0.1em" }}>
          AUDIO ONLY
        </div>
        <div style={{ fontSize: 15, color: "#A1A1AA" }}>{shot.description || shot.name}</div>
      </>
    );
  }
  if (shot.type === "silent_scene") {
    return (
      <>
        <VolumeX size={70} strokeWidth={1.6} color="#CBD5E1" />
        <div className="mono" style={{ fontSize: 18, fontWeight: 800, letterSpacing: "0.08em" }}>
          SILENT SCENE
        </div>
        <div style={{ fontSize: 15, color: "#94A3B8" }}>{shot.description || shot.name}</div>
      </>
    );
  }
  return (
    <>
      <ShotIcon type={shot.type} size={68} />
      <div
        className="mono"
        style={{
          fontSize: shot.type === "video" || shot.type === "image" ? 34 : 24,
          fontWeight: 900,
          letterSpacing: "0.08em",
        }}
      >
        {meta.labelEn}
      </div>
      <div style={{ fontSize: 16, fontWeight: 700, opacity: 0.9 }}>{shot.name}</div>
      {shot.description && (
        <div style={{ fontSize: 13, opacity: 0.72, maxWidth: 520 }}>{shot.description}</div>
      )}
    </>
  );
}

export const PreviewMonitor: React.FC<PreviewMonitorProps> = ({
  currentTime,
  activeShot,
  prevShot,
}) => {
  if (!activeShot) {
    return (
      <div className="monitor-frame" style={{ display: "grid", placeItems: "center", color: "#71717a" }}>
        لا توجد لقطات في الخط الزمني
      </div>
    );
  }

  const meta = SHOT_TYPE_MAP[activeShot.type];
  const localT = Math.max(0, currentTime - activeShot.start);
  const trMeta = TRANSITION_MAP[activeShot.transitionIn];
  const trDur = Math.min(trMeta.durationSec, activeShot.duration * 0.65);
  const p = trDur > 0 ? Math.min(1, localT / trDur) : 1;

  // Transition visual calculations
  let activeOpacity = 1;
  let activeTransform = "none";
  let prevOpacity = 0;
  let flashOverlay = 0;
  let fadeBlackOverlay = 0;

  if (prevShot && trDur > 0 && p < 1) {
    switch (activeShot.transitionIn) {
      case "cross_dissolve":
      case "j_cut":
      case "l_cut":
        activeOpacity = p;
        prevOpacity = 1 - p;
        break;
      case "fade":
        if (p < 0.5) {
          fadeBlackOverlay = p * 2;
          prevOpacity = 1;
          activeOpacity = 0;
        } else {
          fadeBlackOverlay = (1 - p) * 2;
          activeOpacity = 1;
        }
        break;
      case "flash_cut":
        flashOverlay = 1 - p;
        activeTransform = `scale(${(1.06 - 0.06 * p).toFixed(3)})`;
        break;
      case "zoom_transition":
        activeOpacity = Math.min(1, p * 1.4);
        activeTransform = `scale(${(1.28 - 0.28 * p).toFixed(3)})`;
        prevOpacity = 1 - p;
        break;
      case "motion_transition":
        activeTransform = `translateX(${((1 - p) * 140).toFixed(1)}px)`;
        prevOpacity = 1 - p;
        break;
      case "match_cut":
        activeOpacity = p;
        activeTransform = `scale(${(0.94 + 0.06 * p).toFixed(3)})`;
        prevOpacity = 1 - p;
        break;
      default:
        break;
    }
  }

  return (
    <div className="monitor-frame">
      {/* Previous shot underneath for overlap transitions */}
      {prevShot && prevOpacity > 0.01 && (
        <div
          className="monitor-layer"
          style={{
            background: SHOT_TYPE_MAP[prevShot.type].bgMonitor,
            color: SHOT_TYPE_MAP[prevShot.type].fgMonitor,
            opacity: prevOpacity,
          }}
        >
          {renderSymbolicBody(prevShot)}
        </div>
      )}

      {/* Active shot */}
      <div
        className="monitor-layer"
        style={{
          background: meta.bgMonitor,
          color: meta.fgMonitor,
          opacity: activeOpacity,
          transform: activeTransform,
        }}
      >
        {renderSymbolicBody(activeShot)}
      </div>

      {/* Flash Cut Overlay */}
      {flashOverlay > 0.01 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "#FFFFFF",
            opacity: flashOverlay * 0.88,
            pointerEvents: "none",
          }}
        />
      )}

      {/* Fade-to-black Overlay */}
      {fadeBlackOverlay > 0.01 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "#000000",
            opacity: fadeBlackOverlay,
            pointerEvents: "none",
          }}
        />
      )}

      {/* Minimal corner overlays */}
      <div
        style={{
          position: "absolute",
          top: 12,
          right: 12,
          display: "flex",
          gap: 6,
          alignItems: "center",
          pointerEvents: "none",
        }}
      >
        <span
          style={{
            background: "rgba(0,0,0,0.72)",
            color: activeShot.band.color,
            border: `1px solid ${activeShot.band.color}`,
            fontSize: 11,
            fontWeight: 800,
            padding: "2px 8px",
            borderRadius: 4,
          }}
        >
          {activeShot.band.label} · {activeShot.duration.toFixed(2)}s
        </span>
        {activeShot.transitionIn !== "hard_cut" && (
          <span
            className="mono"
            style={{
              background: "rgba(0,0,0,0.72)",
              color: "#E4E4E7",
              fontSize: 10,
              fontWeight: 700,
              padding: "3px 7px",
              borderRadius: 4,
            }}
          >
            {trMeta.label}
          </span>
        )}
      </div>

      <div
        style={{
          position: "absolute",
          bottom: 10,
          left: 12,
          display: "flex",
          alignItems: "center",
          gap: 6,
          background: "rgba(0,0,0,0.72)",
          color: activeShot.isSilent ? "#FCA5A5" : "#6EE7B7",
          fontSize: 11,
          fontWeight: 700,
          padding: "3px 8px",
          borderRadius: 4,
          pointerEvents: "none",
        }}
      >
        {activeShot.isSilent ? <VolumeX size={13} /> : <Volume2 size={13} />}
        <span>{activeShot.isSilent ? "بلا تعليق صوتي" : "الصوت مستمر"}</span>
      </div>
    </div>
  );
};
