export type ShotType =
  | "a_roll"
  | "video"
  | "image"
  | "chart"
  | "motion_graphics"
  | "kinetic_typography"
  | "chapter"
  | "document"
  | "map"
  | "scene_3d"
  | "screen_recording"
  | "meme"
  | "silent_scene"
  | "audio_only";

export type TransitionType =
  | "hard_cut"
  | "cross_dissolve"
  | "fade"
  | "flash_cut"
  | "zoom_transition"
  | "motion_transition"
  | "match_cut"
  | "j_cut"
  | "l_cut";

export type RhythmBandId = "flash" | "fast" | "medium" | "calm" | "long";

export type RhythmPatternId =
  | "fast_varied"
  | "escalating"
  | "alternating"
  | "calm"
  | "shock"
  | "narrative_continuous";

export interface Shot {
  id: string;
  type: ShotType;
  name: string;
  description: string;
  duration: number; // seconds, minimum 0.15s
  chapter: string;
  transitionIn: TransitionType;
  transitionOut: TransitionType;
  notes: string;
}

export interface ComputedShot extends Shot {
  start: number;
  end: number;
  index: number;
  band: RhythmBandMeta;
  isSilent: boolean;
  hasAudioOnly: boolean;
}

export interface ShotTypeMeta {
  id: ShotType;
  labelEn: string;
  labelAr: string;
  color: string; // accent / timeline chip color
  bgMonitor: string;
  fgMonitor: string;
  defaultDescription: string;
}

export interface TransitionMeta {
  id: TransitionType;
  label: string;
  durationSec: number; // simulation overlap / effect window
  audioLeadSec?: number; // for J-Cut / L-Cut visual indicator
}

export interface RhythmBandMeta {
  id: RhythmBandId;
  label: string;
  rangeLabel: string;
  min: number;
  max: number;
  color: string;
}

export interface RhythmPatternMeta {
  id: RhythmPatternId;
  label: string;
  description: string;
}

export interface DiagnosticWarning {
  id: string;
  shotId: string;
  severity: "warning" | "info";
  message: string;
}

export const SHOT_TYPES: readonly ShotTypeMeta[] = [
  {
    id: "a_roll",
    labelEn: "A-Roll",
    labelAr: "مقدم / متحدث",
    color: "#E4E4E7",
    bgMonitor: "#FFFFFF",
    fgMonitor: "#09090B",
    defaultDescription: "ظهور مقدم القناة (رأس التلفاز)",
  },
  {
    id: "video",
    labelEn: "VIDEO",
    labelAr: "فيديو B-Roll",
    color: "#94A3B8",
    bgMonitor: "#52525B",
    fgMonitor: "#F4F4F5",
    defaultDescription: "لقطة فيديو داعمة للسرد",
  },
  {
    id: "image",
    labelEn: "IMAGE",
    labelAr: "صورة ثابتة",
    color: "#A1A1AA",
    bgMonitor: "#71717A",
    fgMonitor: "#FAFAFA",
    defaultDescription: "صورة مرجعية أو أرشيفية",
  },
  {
    id: "chart",
    labelEn: "Chart",
    labelAr: "رسم بياني",
    color: "#22D3EE",
    bgMonitor: "#0C1921",
    fgMonitor: "#22D3EE",
    defaultDescription: "تمثيل بياني للأرقام والمؤشرات",
  },
  {
    id: "motion_graphics",
    labelEn: "Motion Graphics",
    labelAr: "موشن جرافيك",
    color: "#A855F7",
    bgMonitor: "#1A1026",
    fgMonitor: "#D8B4FE",
    defaultDescription: "تحريك بصري وشرح مفاهيمي",
  },
  {
    id: "kinetic_typography",
    labelEn: "Kinetic Typography",
    labelAr: "نص حركي",
    color: "#DC2626",
    bgMonitor: "#130707",
    fgMonitor: "#F4F4F5",
    defaultDescription: "عبارة محورية متحركة متزامنة مع الصوت",
  },
  {
    id: "chapter",
    labelEn: "Chapter",
    labelAr: "عنوان فصل",
    color: "#EF4444",
    bgMonitor: "#050506",
    fgMonitor: "#FFFFFF",
    defaultDescription: "بطاقة فصل جديدة لبناء الإيقاع",
  },
  {
    id: "document",
    labelEn: "Document",
    labelAr: "وثيقة / تقرير",
    color: "#F59E0B",
    bgMonitor: "#1C160C",
    fgMonitor: "#FCD34D",
    defaultDescription: "استعراض مستند أو تقرير رسمي",
  },
  {
    id: "map",
    labelEn: "Map",
    labelAr: "خريطة",
    color: "#10B981",
    bgMonitor: "#091B15",
    fgMonitor: "#6EE7B7",
    defaultDescription: "توضيح موقع جغرافي أو مسار",
  },
  {
    id: "scene_3d",
    labelEn: "3D Scene",
    labelAr: "مشهد ثلاثي الأبعاد",
    color: "#3B82F6",
    bgMonitor: "#0A1424",
    fgMonitor: "#93C5FD",
    defaultDescription: "مجسم أو كاميرا ثلاثية الأبعاد",
  },
  {
    id: "screen_recording",
    labelEn: "Screen Recording",
    labelAr: "تسجيل شاشة",
    color: "#38BDF8",
    bgMonitor: "#0D151D",
    fgMonitor: "#BAE6FD",
    defaultDescription: "عرض واجهة أو موقع أو تطبيق",
  },
  {
    id: "meme",
    labelEn: "Meme",
    labelAr: "ميم / لقطة ساخرة",
    color: "#EC4899",
    bgMonitor: "#1F0D18",
    fgMonitor: "#F9A8D4",
    defaultDescription: "كسر توتر سريع أو تفاعل بصري",
  },
  {
    id: "silent_scene",
    labelEn: "Silent Scene",
    labelAr: "مشهد صامت",
    color: "#64748B",
    bgMonitor: "#161920",
    fgMonitor: "#CBD5E1",
    defaultDescription: "تنفس بصري بدون تعليق صوتي",
  },
  {
    id: "audio_only",
    labelEn: "Audio Only",
    labelAr: "صوت فقط",
    color: "#52525B",
    bgMonitor: "#000000",
    fgMonitor: "#F4F4F5",
    defaultDescription: "شاشة سوداء مع استمرار التعليق الصوتي",
  },
];

export const SHOT_TYPE_MAP: Record<ShotType, ShotTypeMeta> = Object.fromEntries(
  SHOT_TYPES.map((t) => [t.id, t]),
) as Record<ShotType, ShotTypeMeta>;

export const TRANSITIONS: readonly TransitionMeta[] = [
  { id: "hard_cut", label: "Hard Cut", durationSec: 0 },
  { id: "cross_dissolve", label: "Cross Dissolve", durationSec: 0.35 },
  { id: "fade", label: "Fade", durationSec: 0.4 },
  { id: "flash_cut", label: "Flash Cut", durationSec: 0.18 },
  { id: "zoom_transition", label: "Zoom Transition", durationSec: 0.28 },
  { id: "motion_transition", label: "Motion Transition", durationSec: 0.28 },
  { id: "match_cut", label: "Match Cut", durationSec: 0.22 },
  { id: "j_cut", label: "J-Cut", durationSec: 0.25, audioLeadSec: 0.35 },
  { id: "l_cut", label: "L-Cut", durationSec: 0.25, audioLeadSec: 0.35 },
];

export const TRANSITION_MAP: Record<TransitionType, TransitionMeta> = Object.fromEntries(
  TRANSITIONS.map((t) => [t.id, t]),
) as Record<TransitionType, TransitionMeta>;

export const RHYTHM_BANDS: readonly RhythmBandMeta[] = [
  { id: "flash", label: "خاطف جدًا", rangeLabel: "0.15–0.5s", min: 0.15, max: 0.5, color: "#EF4444" },
  { id: "fast", label: "سريع", rangeLabel: "0.5–1.2s", min: 0.5, max: 1.2, color: "#F59E0B" },
  { id: "medium", label: "متوسط", rangeLabel: "1.2–2.5s", min: 1.2, max: 2.5, color: "#22D3EE" },
  { id: "calm", label: "هادئ", rangeLabel: "2.5–5s", min: 2.5, max: 5.0, color: "#10B981" },
  { id: "long", label: "طويل", rangeLabel: "5–10s", min: 5.0, max: 999, color: "#8B5CF6" },
];

export const RHYTHM_PATTERNS: readonly RhythmPatternMeta[] = [
  { id: "fast_varied", label: "سريع ومتغير", description: "تنويع خاطف بين 0.25s و1.8s لشد الانتباه" },
  { id: "escalating", label: "تصاعدي", description: "يبدأ هادئًا ثم يتسارع تدريجيًا نحو الذروة" },
  { id: "alternating", label: "متناوب", description: "تناوب منضبط بين لقطة سريعة ووقفة متوسطة" },
  { id: "calm", label: "هادئ", description: "إيقاع وثائقي مريح (2.5–4.5s) للتحليل العميق" },
  { id: "shock", label: "صادم", description: "ومضات خاطفة (< 0.45s) تتبعها وقفة صمت أو A-Roll" },
  { id: "narrative_continuous", label: "سردي مستمر", description: "انسياب متزن مع L-Cut وJ-Cut متصلين" },
];

export function classifyRhythmBand(durationSec: number): RhythmBandMeta {
  if (durationSec < 0.5) return RHYTHM_BANDS[0];
  if (durationSec < 1.2) return RHYTHM_BANDS[1];
  if (durationSec < 2.5) return RHYTHM_BANDS[2];
  if (durationSec <= 5.0) return RHYTHM_BANDS[3];
  return RHYTHM_BANDS[4];
}

export function computeTimeline(shots: Shot[]): {
  computed: ComputedShot[];
  totalDuration: number;
  chapters: { name: string; start: number }[];
  diagnostics: DiagnosticWarning[];
} {
  let cursor = 0;
  const computed: ComputedShot[] = [];
  const chapters: { name: string; start: number }[] = [];
  const seenChapters = new Set<string>();
  const diagnostics: DiagnosticWarning[] = [];

  for (let i = 0; i < shots.length; i++) {
    const s = shots[i];
    const dur = Math.max(0.15, Number(s.duration.toFixed(2)));
    const start = Number(cursor.toFixed(3));
    const end = Number((cursor + dur).toFixed(3));
    cursor = end;

    if (s.chapter && !seenChapters.has(s.chapter)) {
      seenChapters.add(s.chapter);
      chapters.push({ name: s.chapter, start });
    }

    computed.push({
      ...s,
      duration: dur,
      start,
      end,
      index: i,
      band: classifyRhythmBand(dur),
      isSilent: s.type === "silent_scene",
      hasAudioOnly: s.type === "audio_only",
    });

    // Diagnostics: stagnation & repetition detection
    if (dur > 5.0 && s.type !== "a_roll") {
      diagnostics.push({
        id: `diag-long-${s.id}`,
        shotId: s.id,
        severity: "warning",
        message: `ركود محتمل: اللقطة «${s.name}» مدتها ${dur.toFixed(2)}s (أطول من 5s)`,
      });
    }
    if (i > 0 && shots[i - 1].type === s.type && s.type !== "image" && s.type !== "video") {
      diagnostics.push({
        id: `diag-rep-${s.id}`,
        shotId: s.id,
        severity: "info",
        message: `تكرار متتالٍ لنوع ${SHOT_TYPE_MAP[s.type].labelEn} في «${s.name}»`,
      });
    }
  }

  return { computed, totalDuration: Number(cursor.toFixed(3)), chapters, diagnostics };
}

export function formatTimecode(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  const whole = Math.floor(rem);
  const ms = Math.round((rem - whole) * 100);
  return `${String(mins).padStart(2, "0")}:${String(whole).padStart(2, "0")}.${String(ms).padStart(2, "0")}`;
}
