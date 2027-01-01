/**
 * PROPAGANDA Brand Kit — Design Tokens & Motion/Audio Rules (v1.0)
 * Derived directly from the TV-Head presenter visual identity.
 */

export const BRAND_COLORS = {
  // Core dark noir studio canvas
  bgObsidian: "#07080A",
  bgCharcoal: "#111318",
  bgElevated: "#181B22",
  bgWalnut: "#2C1E16",

  // Signature accents (crimson tie + CRT glitch cyan)
  accentCrimson: "#DC2626",
  accentCrimsonDeep: "#991B1B",
  accentCyan: "#22D3EE",
  accentAmber: "#F59E0B",
  accentEmerald: "#10B981",

  // Typography & strokes
  textPrimary: "#F4F4F5",
  textSecondary: "#A1A1AA",
  textMuted: "#71717A",
  borderSubtle: "rgba(255, 255, 255, 0.10)",
  borderStrong: "rgba(220, 38, 38, 0.45)",
} as const;

export const BRAND_TYPOGRAPHY = {
  display: {
    family: "Space Grotesk, Inter, sans-serif",
    weights: { bold: 700, extraBold: 800, black: 900 },
  },
  body: {
    family: "Inter, Segoe UI, sans-serif",
    weights: { regular: 400, medium: 500, semiBold: 600 },
  },
  latinDisplay: {
    family: "Space Grotesk, Inter, sans-serif",
    weights: { bold: 700 },
  },
  monoNumbers: {
    family: "JetBrains Mono, IBM Plex Mono, monospace",
    weights: { medium: 500, bold: 700 },
  },
  arabicDisplay: {
    family: "Cairo, IBM Plex Sans Arabic, sans-serif",
    weights: { bold: 700, extraBold: 800, black: 900 },
  },
  arabicBody: {
    family: "IBM Plex Sans Arabic, Cairo, sans-serif",
    weights: { regular: 400, medium: 500, semiBold: 600 },
  },
} as const;

export const BRAND_MOTION = {
  fps: 30,
  resolution: {
    preview: { width: 640, height: 360 },
    final: { width: 1920, height: 1080 },
    uhd: { width: 3840, height: 2160 },
  },
  easings: {
    /** Authoritative 4-Curve Easing System (docs/motion-easing-guide.md) */
    easeIn: "cubic-bezier(0.55, 0.05, 0.85, 0.15)",
    easeOut: "cubic-bezier(0.16, 1, 0.3, 1)",
    easeInOut: "cubic-bezier(0.65, 0, 0.35, 1)",
    easeOutIn: "cubic-bezier(0.15, 0.85, 0.85, 0.15)",
    /** Legacy VIS aliases kept for backward compatibility */
    editorialEnter: "cubic-bezier(0.16, 1, 0.3, 1)",
    kineticExit: "cubic-bezier(0.55, 0.05, 0.85, 0.15)",
    kineticExitDurationMs: 280,
  },
  cameraRules: {
    /** Tight visual beats synced to spoken words (never static PowerPoint slides) */
    beatDurationRangeSec: [3, 14] as const,
    maxStaticDurationSec: 4.5,
    /** Safe 3D camera rig bounds (prevents edge clipping at peak zoom/pan) */
    maxZoom: 1.1,
    maxPanX: 36,
    maxPanY: 20,
    minSafePaddingPx: 56,
    mediaStageOverscanRange: [1.12, 1.2] as const,
    floatBounds: {
      x: 5.5,
      y: 4.5,
      rotXDeg: 1.15,
      rotYDeg: 1.45,
      rotZDeg: 0.35,
    },
    defaultTransitionDurationMs: 350,
  },
  styleGuards: {
    /** Cardless cinema: no web cards, rounded boxes, or pill badges */
    cardlessCinema: true,
    /** No synthetic dev/HUD junk labels (ALERT //, LOG #01, LIVE TELEMETRY, etc.) */
    forbidDevHudJunkLabels: true,
    /** @deprecated Use forbidDevHudJunkLabels (channel language is English) */
    forbidDevAndEnglishJunkLabels: true,
    /** Keep the TV-Head presenter's CRT glass clean and blank (zero text/icon overlays on CRT) */
    cleanBlankCrtScreen: true,
    /** Deterministic seek-only animations: no linear easing, no requestAnimationFrame */
    deterministicSeekOnly: true,
    /** Force SDR H.264 yuv420p in HyperFrames & FFmpeg concat */
    forceSdrH264: true,
    /** Voiceover + SFX only — strictly zero background music */
    zeroMusic: true,
    targetLoudnessLufs: -14.0,
    maxAvDriftSec: 0.05,
  },
  aRollRules: {
    /** A-roll should be narrative-driven, never mechanically repeated */
    maxConsecutiveARollSec: 12,
    /** Anti-Faceless Drift: never exceed 25–30s without a purposeful presenter return */
    maxARollGapSec: 30,
    recommendedARollSharePct: [15, 30] as const,
    preferredStandingFor: ["hook", "verdict", "turning_point", "climax", "outro"] as const,
    preferredSittingFor: ["explanation", "analysis", "breakdown", "evidence"] as const,
  },
} as const;

export const SFX_CATEGORIES = [
  "camera",
  "transitions",
  "ui_evidence",
  "drama_impact",
  "ambience_nature",
] as const;

export type SfxCategory = (typeof SFX_CATEGORIES)[number];

/** Maps the 5 canonical Pro Stem Groups 1:1 to physical folders in assets/sfx/ */
export const SFX_DISK_FOLDER_MAP = {
  camera: ["camera"],
  transitions: ["transitions"],
  ui_evidence: ["ui_evidence"],
  drama_impact: ["drama_impact"],
  ambience_nature: ["ambience_nature"],
} as const;

export const LANDSCAPE_BACKGROUNDS = [
  {
    id: "bg_indigo_linen",
    filename: "indigo-linen-1080p.jpg",
    relativePath: "assets/backgrounds/landscape-16x9/indigo-linen-1080p.jpg",
    width: 1920,
    height: 1080,
    mood: ["editorial", "finance", "analysis"],
  },
  {
    id: "bg_dark_scratched_metal",
    filename: "dark-scratched-metal-1080p.jpg",
    relativePath: "assets/backgrounds/landscape-16x9/dark-scratched-metal-1080p.jpg",
    width: 1920,
    height: 1080,
    mood: ["crisis", "investigation", "suspense", "dark"],
  },
  {
    id: "bg_slate_scratched_concrete",
    filename: "slate-scratched-concrete-1080p.jpg",
    relativePath: "assets/backgrounds/landscape-16x9/slate-scratched-concrete-1080p.jpg",
    width: 1920,
    height: 1080,
    mood: ["document", "archive", "neutral"],
  },
] as const;
