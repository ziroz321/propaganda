import { RhythmPatternId, Shot } from "../types";

/**
 * 20.00-second preloaded test project satisfying every item in Section 11:
 * A-Roll, Image, Video, Chart, Motion Graphics, Chapter, flash cuts < 0.5s,
 * Silent Scene, Audio Only, return to A-Roll, and strong closing.
 */
export const DEMO_PROJECT_SHOTS: Shot[] = [
  {
    id: "sh_01",
    type: "a_roll",
    name: "افتتاحية المتحدث",
    description: "هوك مباشر للكاميرا — طرح السؤال المركزي",
    duration: 2.2,
    chapter: "الهوك",
    transitionIn: "fade",
    transitionOut: "flash_cut",
    notes: "طاقة افتتاحية مركّزة بدون مقدمات طويلة",
  },
  {
    id: "sh_02",
    type: "image",
    name: "ومضة أرشيفية ١",
    description: "لقطة خاطفة لغلاف صحيفة مالية",
    duration: 0.35,
    chapter: "الهوك",
    transitionIn: "flash_cut",
    transitionOut: "hard_cut",
    notes: "إيقاع خاطف جدًا لرفع الفضول",
  },
  {
    id: "sh_03",
    type: "video",
    name: "ومضة قاعة تداول",
    description: "حركة متسارعة في بورصة نيويورك",
    duration: 0.4,
    chapter: "الهوك",
    transitionIn: "hard_cut",
    transitionOut: "hard_cut",
    notes: "قطع على الإيقاع الصوتي",
  },
  {
    id: "sh_04",
    type: "kinetic_typography",
    name: "جملة الصدمة",
    description: "٤٠ مليار دولار تبخّرت في ٤٨ ساعة",
    duration: 1.4,
    chapter: "الهوك",
    transitionIn: "zoom_transition",
    transitionOut: "hard_cut",
    notes: "نص عربي عائم بدون بطاقات",
  },
  {
    id: "sh_05",
    type: "chapter",
    name: "الفصل الأول",
    description: "بداية الإمبراطورية",
    duration: 1.6,
    chapter: "الفصل ١",
    transitionIn: "fade",
    transitionOut: "cross_dissolve",
    notes: "بطاقة فصل نقية على خلفية سوداء",
  },
  {
    id: "sh_06",
    type: "video",
    name: "مشهد تأسيسي",
    description: "لقطة جوية للمقر الرئيسي وقت الغروب",
    duration: 2.1,
    chapter: "الفصل ١",
    transitionIn: "j_cut",
    transitionOut: "hard_cut",
    notes: "الصوت يسبق الصورة بمقدار 0.35s",
  },
  {
    id: "sh_07",
    type: "chart",
    name: "منحنى الصعود والهبوط",
    description: "مقارنة القيمة السوقية من 2019 إلى 2023",
    duration: 2.4,
    chapter: "الأدلة",
    transitionIn: "motion_transition",
    transitionOut: "match_cut",
    notes: "تركيز على ذروة 2021 ثم السقوط",
  },
  {
    id: "sh_08",
    type: "motion_graphics",
    name: "تفكيك آلية الخداع",
    description: "رسم مفاهيمي لمسار الشركات الوسيطة",
    duration: 2.2,
    chapter: "الأدلة",
    transitionIn: "match_cut",
    transitionOut: "hard_cut",
    notes: "حركة سلسة بتسارع وتباطؤ حتمي",
  },
  {
    id: "sh_09",
    type: "image",
    name: "ومضة الدليل الحاسم",
    description: "توقيع مسرّب على وثيقة التحويل",
    duration: 0.45,
    chapter: "الأدلة",
    transitionIn: "flash_cut",
    transitionOut: "hard_cut",
    notes: "لقطة خاطفة قبل الصمت",
  },
  {
    id: "sh_10",
    type: "silent_scene",
    name: "وقفة تنفس بصرية",
    description: "لقطة صامتة لمبنى فارغ — بلا تعليق صوتي",
    duration: 1.5,
    chapter: "الذروة",
    transitionIn: "cross_dissolve",
    transitionOut: "fade",
    notes: "إسكات الصوت لخلق ثقل درامي قبل الحقيقة",
  },
  {
    id: "sh_11",
    type: "audio_only",
    name: "اعتراف صوتي",
    description: "شاشة سوداء كاملة مع استمرار الصوت",
    duration: 1.6,
    chapter: "الذروة",
    transitionIn: "fade",
    transitionOut: "hard_cut",
    notes: "تركيز كامل للمشاهد على الجملة الحاسمة",
  },
  {
    id: "sh_12",
    type: "a_roll",
    name: "العودة للمتحدث",
    description: "تثبيت الخلاصة والنظر المباشر للجمهور",
    duration: 2.3,
    chapter: "الخاتمة",
    transitionIn: "l_cut",
    transitionOut: "cross_dissolve",
    notes: "استمرار صوت الجملة السابقة أثناء القطع",
  },
  {
    id: "sh_13",
    type: "chapter",
    name: "خاتمة",
    description: "والقصة لم تبدأ من هناك.",
    duration: 1.5,
    chapter: "الخاتمة",
    transitionIn: "cross_dissolve",
    transitionOut: "fade",
    notes: "خروج هادئ يترك أثرًا للمشاهد",
  },
];

export function applyRhythmPattern(shots: Shot[], pattern: RhythmPatternId): Shot[] {
  const n = Math.max(1, shots.length);
  return shots.map((shot, i) => {
    const t = n > 1 ? i / (n - 1) : 0;
    let duration = shot.duration;
    let transitionIn = shot.transitionIn;

    switch (pattern) {
      case "fast_varied": {
        const seq = [0.4, 0.9, 0.35, 1.3, 0.7, 1.6, 0.45, 1.1];
        duration = seq[i % seq.length];
        transitionIn = i % 3 === 0 ? "flash_cut" : "hard_cut";
        break;
      }
      case "escalating": {
        duration = Number((3.0 - 2.55 * t).toFixed(2));
        transitionIn = t > 0.65 ? "flash_cut" : "cross_dissolve";
        break;
      }
      case "alternating": {
        duration = i % 2 === 0 ? 0.55 : 2.1;
        transitionIn = i % 2 === 0 ? "hard_cut" : "zoom_transition";
        break;
      }
      case "calm": {
        const seq = [3.2, 2.8, 3.8, 3.0, 4.2];
        duration = seq[i % seq.length];
        transitionIn = "cross_dissolve";
        break;
      }
      case "shock": {
        duration = i % 4 === 3 ? 2.4 : 0.32;
        transitionIn = i % 4 === 3 ? "fade" : "flash_cut";
        break;
      }
      case "narrative_continuous": {
        const seq = [2.2, 1.9, 2.6, 2.0, 2.4];
        duration = seq[i % seq.length];
        transitionIn = i % 2 === 0 ? "j_cut" : "l_cut";
        break;
      }
    }
    return { ...shot, duration: Math.max(0.15, duration), transitionIn };
  });
}

/** Deterministic pseudo-random waveform generator honoring Silent Scene gaps */
export function buildWaveformSamples(
  computedShots: { start: number; end: number; isSilent: boolean; hasAudioOnly: boolean }[],
  totalDuration: number,
  sampleCount = 260,
): number[] {
  const samples: number[] = [];
  for (let i = 0; i < sampleCount; i++) {
    const t = (i / Math.max(1, sampleCount - 1)) * totalDuration;
    const shot = computedShots.find((s) => t >= s.start && t < s.end);
    if (shot?.isSilent) {
      samples.push(0.03);
      continue;
    }
    const base =
      0.32 +
      Math.abs(Math.sin(t * 7.3)) * 0.34 +
      Math.abs(Math.sin(t * 17.9 + 1.2)) * 0.2 +
      Math.abs(Math.cos(t * 3.1)) * 0.14;
    const boost = shot?.hasAudioOnly ? 1.1 : 1.0;
    samples.push(Math.min(0.98, base * boost));
  }
  return samples;
}
