export type PoseCategory = "original" | "standing" | "sitting";
export type PoseAspect = "16:9" | "9:16";

export interface TvHeadAnimatedAsset {
  webmPath: string;
  gifPath: string;
  width: number;
  height: number;
  fps: number;
  durationSec: number;
  motionDescription: string;
  deprecated?: boolean;
  deprecationReason?: string;
}

export interface TvHeadPose {
  id: string;
  filename: string;
  category: PoseCategory;
  relativePath: string;
  aspect: PoseAspect;
  width: number;
  height: number;
  transparent: boolean;
  hasBlankScreen: boolean;
  moodTags: string[];
  description: string;
  animated?: TvHeadAnimatedAsset;
}

export const TV_HEAD_POSES: readonly TvHeadPose[] = [
  {
    id: "ORIG_01",
    filename: "ORIG_01.png",
    category: "original",
    relativePath: "assets/tv-head/original/ORIG_01.png",
    aspect: "9:16",
    width: 571,
    height: 1024,
    transparent: false,
    hasBlankScreen: false,
    moodTags: ["branding", "intro", "shorts", "reference"],
    description:
      "Original standing reference image with PROPAGANDA glitch text on CRT screen.",
  },
  // --- Standing 16:9 Poses (10; STAND_02..STAND_10 are transparent RGBA PNGs) ---
  {
    id: "STAND_01",
    filename: "STAND_01.png",
    category: "standing",
    relativePath: "assets/tv-head/standing/STAND_01.png",
    aspect: "16:9",
    width: 1344,
    height: 756,
    transparent: false,
    hasBlankScreen: true,
    moodTags: ["confident", "verdict", "authority"],
    description: "Standing with arms crossed confidently in front of chest.",
  },
  {
    id: "STAND_02",
    filename: "STAND_02.png",
    category: "standing",
    relativePath: "assets/tv-head/standing/STAND_02.png",
    aspect: "16:9",
    width: 1344,
    height: 756,
    transparent: true,
    hasBlankScreen: true,
    moodTags: ["hook", "callout", "direct_address"],
    description: "Right hand pointing directly forward toward the viewer, left arm relaxed at his side.",
  },
  {
    id: "STAND_03",
    filename: "STAND_03.png",
    category: "standing",
    relativePath: "assets/tv-head/standing/STAND_03.png",
    aspect: "16:9",
    width: 1344,
    height: 756,
    transparent: true,
    hasBlankScreen: true,
    moodTags: ["business", "wealth", "ready", "intro"],
    description: "Right hand adjusting his red-and-white striped tie knot, left hand loosely near his suit button.",
  },
  {
    id: "STAND_04",
    filename: "STAND_04.png",
    category: "standing",
    relativePath: "assets/tv-head/standing/STAND_04.png",
    aspect: "16:9",
    width: 1344,
    height: 756,
    transparent: true,
    hasBlankScreen: true,
    moodTags: ["casual", "calm", "storytelling"],
    description: "Both hands tucked casually inside his trouser pockets.",
  },
  {
    id: "STAND_05",
    filename: "STAND_05.png",
    category: "standing",
    relativePath: "assets/tv-head/standing/STAND_05.png",
    aspect: "16:9",
    width: 1344,
    height: 756,
    transparent: true,
    hasBlankScreen: true,
    moodTags: ["stop", "warning", "pause", "greeting"],
    description: "Right hand raised palm-out in a friendly wave / stop gesture, left arm relaxed at his side.",
  },
  {
    id: "STAND_06",
    filename: "STAND_06.png",
    category: "standing",
    relativePath: "assets/tv-head/standing/STAND_06.png",
    aspect: "16:9",
    width: 1344,
    height: 756,
    transparent: true,
    hasBlankScreen: true,
    moodTags: ["approval", "success", "positive"],
    description: "Right hand giving a clear thumbs-up toward the viewer, left hand in his pocket.",
  },
  {
    id: "STAND_07",
    filename: "STAND_07.png",
    category: "standing",
    relativePath: "assets/tv-head/standing/STAND_07.png",
    aspect: "16:9",
    width: 1344,
    height: 756,
    transparent: true,
    hasBlankScreen: true,
    moodTags: ["formal", "observer", "serious"],
    description: "Both hands clasped neatly behind his back.",
  },
  {
    id: "STAND_08",
    filename: "STAND_08.png",
    category: "standing",
    relativePath: "assets/tv-head/standing/STAND_08.png",
    aspect: "16:9",
    width: 1344,
    height: 756,
    transparent: true,
    hasBlankScreen: true,
    moodTags: ["thinking", "mystery", "question"],
    description: "Left arm folded across his torso supporting his right elbow, right index finger thoughtfully touching the bottom edge of the CRT TV head.",
  },
  {
    id: "STAND_09",
    filename: "STAND_09.png",
    category: "standing",
    relativePath: "assets/tv-head/standing/STAND_09.png",
    aspect: "16:9",
    width: 1344,
    height: 756,
    transparent: true,
    hasBlankScreen: true,
    moodTags: ["sincere", "truth", "trust"],
    description: "Right hand placed flat over his heart on his chest/tie, left arm straight down at his side.",
  },
  {
    id: "STAND_10",
    filename: "STAND_10.png",
    category: "standing",
    relativePath: "assets/tv-head/standing/STAND_10.png",
    aspect: "16:9",
    width: 1344,
    height: 756,
    transparent: true,
    hasBlankScreen: true,
    moodTags: ["power", "climax", "executive"],
    description: "Both hands gripping and adjusting his suit lapels.",
  },
  // --- Sitting Poses (16; SIT_01 is 9:16, SIT_02 is opaque 16:9, SIT_03..SIT_16 are transparent RGBA PNGs + alpha WebM loops) ---
  {
    id: "SIT_01",
    filename: "SIT_01.png",
    category: "sitting",
    relativePath: "assets/tv-head/sitting/SIT_01.png",
    aspect: "9:16",
    width: 736,
    height: 1319,
    transparent: false,
    hasBlankScreen: true,
    moodTags: ["writing", "research", "shorts"],
    description: "Vertical pose sitting at desk writing on paper with pen.",
  },
  {
    id: "SIT_02",
    filename: "SIT_02.png",
    category: "sitting",
    relativePath: "assets/tv-head/sitting/SIT_02.png",
    aspect: "16:9",
    width: 1344,
    height: 756,
    transparent: false,
    hasBlankScreen: true,
    moodTags: ["explain", "open", "breakdown"],
    description: "Sitting at desk explaining with open right palm facing up.",
  },
  {
    id: "SIT_03",
    filename: "SIT_03.png",
    category: "sitting",
    relativePath: "assets/tv-head/sitting/SIT_03.png",
    aspect: "16:9",
    width: 1344,
    height: 756,
    transparent: true,
    hasBlankScreen: true,
    moodTags: ["direct_address", "emphasis", "callout"],
    description: "Right hand pointing directly forward toward the viewer, left hand resting flat on the wooden desk.",
    animated: {
      webmPath: "assets/tv-head/animated/SIT_03.webm",
      gifPath: "assets/tv-head/animated/gif/SIT_03.gif",
      width: 640,
      height: 360,
      fps: 10,
      durationSec: 3,
      motionDescription:
        "Pointing forward: right hand pointing directly toward the viewer gives two confident pointing pulses to emphasize a key message, left hand resting flat on the desk.",
    },
  },
  {
    id: "SIT_04",
    filename: "SIT_04.png",
    category: "sitting",
    relativePath: "assets/tv-head/sitting/SIT_04.png",
    aspect: "16:9",
    width: 1344,
    height: 756,
    transparent: true,
    hasBlankScreen: true,
    moodTags: ["precision", "detail", "numbers"],
    description: "Right hand raised making an OK gesture (thumb and index finger circle), left arm resting on the wooden desk.",
    animated: {
      webmPath: "assets/tv-head/animated/SIT_04.webm",
      gifPath: "assets/tv-head/animated/gif/SIT_04.gif",
      width: 640,
      height: 360,
      fps: 10,
      durationSec: 3,
      motionDescription:
        "OK gesture: raised right hand making a crisp OK sign makes a gentle approving bounce and slight wrist tilt, left arm resting on the desk, approving nod.",
    },
  },
  {
    id: "SIT_05",
    filename: "SIT_05.png",
    category: "sitting",
    relativePath: "assets/tv-head/sitting/SIT_05.png",
    aspect: "16:9",
    width: 1344,
    height: 756,
    transparent: true,
    hasBlankScreen: true,
    moodTags: ["framing", "concept", "comparison"],
    description: "Both hands raised open and curved in front of his chest as if explaining or holding an invisible sphere.",
    animated: {
      webmPath: "assets/tv-head/animated/SIT_05.webm",
      gifPath: "assets/tv-head/animated/gif/SIT_05.gif",
      width: 640,
      height: 360,
      fps: 10,
      durationSec: 3,
      motionDescription:
        "Invisible sphere explaining: both curved open hands in front of his chest pulse smoothly inward and outward as if shaping a complex idea, with a thoughtful tilt and nod.",
    },
  },
  {
    id: "SIT_06",
    filename: "SIT_06.png",
    category: "sitting",
    relativePath: "assets/tv-head/sitting/SIT_06.png",
    aspect: "16:9",
    width: 1344,
    height: 756,
    transparent: true,
    hasBlankScreen: true,
    moodTags: ["conversational", "narration"],
    description: "Right hand raised vertically in front of his chest in a crisp presenting/chopping gesture, left hand resting flat on the desk.",
    animated: {
      webmPath: "assets/tv-head/animated/SIT_06.webm",
      gifPath: "assets/tv-head/animated/gif/SIT_06.gif",
      width: 640,
      height: 360,
      fps: 10,
      durationSec: 3,
      motionDescription:
        "Vertical presenting/chopping gesture: vertically raised flat right hand makes two crisp measured presenting motions forward and slightly down, left hand flat on the desk.",
    },
  },
  {
    id: "SIT_07",
    filename: "SIT_07.png",
    category: "sitting",
    relativePath: "assets/tv-head/sitting/SIT_07.png",
    aspect: "16:9",
    width: 1344,
    height: 756,
    transparent: true,
    hasBlankScreen: true,
    moodTags: ["sincere", "personal", "honesty"],
    description: "Right hand placed flat over his heart on his chest/tie, left hand resting flat on the desk.",
    animated: {
      webmPath: "assets/tv-head/animated/SIT_07.webm",
      gifPath: "assets/tv-head/animated/gif/SIT_07.gif",
      width: 640,
      height: 360,
      fps: 10,
      durationSec: 3,
      motionDescription:
        "Hand over heart: right hand rests sincerely over his heart/tie with a gentle upward press synced with calm breathing and a warm slow nod, left hand on the desk.",
    },
  },
  {
    id: "SIT_08",
    filename: "SIT_08.png",
    category: "sitting",
    relativePath: "assets/tv-head/sitting/SIT_08.png",
    aspect: "16:9",
    width: 1344,
    height: 756,
    transparent: true,
    hasBlankScreen: true,
    moodTags: ["calm", "serious", "listening", "intro"],
    description: "Both hands clasped together with interlaced fingers resting centered on the wooden desk.",
    animated: {
      webmPath: "assets/tv-head/animated/SIT_08.webm",
      gifPath: "assets/tv-head/animated/gif/SIT_08.gif",
      width: 640,
      height: 360,
      fps: 10,
      durationSec: 3,
      motionDescription:
        "Clasped hands listening: both hands clasped centered on the desk with subtle thumb shift, calm breathing, and an attentive slight nod/tilt of the CRT TV head.",
    },
  },
  {
    id: "SIT_09",
    filename: "SIT_09.png",
    category: "sitting",
    relativePath: "assets/tv-head/sitting/SIT_09.png",
    aspect: "16:9",
    width: 1344,
    height: 756,
    transparent: true,
    hasBlankScreen: true,
    moodTags: ["key_point", "insight", "turning_point"],
    description: "Right hand raised beside the TV head with the index finger pointing straight up, left hand resting flat on the desk.",
    animated: {
      webmPath: "assets/tv-head/animated/SIT_09.webm",
      gifPath: "assets/tv-head/animated/gif/SIT_09.gif",
      width: 640,
      height: 360,
      fps: 10,
      durationSec: 3,
      motionDescription:
        "Index finger pointing up: right hand raised beside the TV head gives two crisp upward pulses pointing straight up as if making a key 'aha!' point, left hand on the desk.",
    },
  },
  {
    id: "SIT_10",
    filename: "SIT_10.png",
    category: "sitting",
    relativePath: "assets/tv-head/sitting/SIT_10.png",
    aspect: "16:9",
    width: 1344,
    height: 756,
    transparent: true,
    hasBlankScreen: true,
    moodTags: ["research", "notes", "evidence"],
    description: "Right hand holding a sleek black pen over a white notepad on the desk, left hand resting on the notepad edge.",
    animated: {
      webmPath: "assets/tv-head/animated/SIT_10.webm",
      gifPath: "assets/tv-head/animated/gif/SIT_10.gif",
      width: 640,
      height: 360,
      fps: 10,
      durationSec: 3,
      motionDescription:
        "Writing notes: right hand holding a sleek black pen smoothly writes short notes on the white notepad while left hand steadies the edge, TV head tilted slightly down.",
    },
  },
  {
    id: "SIT_11",
    filename: "SIT_11.png",
    category: "sitting",
    relativePath: "assets/tv-head/sitting/SIT_11.png",
    aspect: "16:9",
    width: 1344,
    height: 756,
    transparent: true,
    hasBlankScreen: true,
    moodTags: ["calm", "moderation", "deescalate"],
    description: "Right hand hovering slightly above the desk palm-down in a calm gesture, left hand resting flat on the desk.",
    animated: {
      webmPath: "assets/tv-head/animated/SIT_11.webm",
      gifPath: "assets/tv-head/animated/gif/SIT_11.gif",
      width: 640,
      height: 360,
      fps: 10,
      durationSec: 3,
      motionDescription:
        "Calm palm-down gesture: right hand hovering palm-down above the desk gently lowers and rises in a reassuring slow-down motion, left hand resting flat on the desk.",
    },
  },
  {
    id: "SIT_12",
    filename: "SIT_12.png",
    category: "sitting",
    relativePath: "assets/tv-head/sitting/SIT_12.png",
    aspect: "16:9",
    width: 1344,
    height: 756,
    transparent: true,
    hasBlankScreen: true,
    moodTags: ["question", "mystery", "shrug"],
    description: "Both hands raised open palms-up shrugging/asking a question.",
    animated: {
      webmPath: "assets/tv-head/animated/SIT_12.webm",
      gifPath: "assets/tv-head/animated/gif/SIT_12.gif",
      width: 640,
      height: 360,
      fps: 10,
      durationSec: 3,
      motionDescription:
        "Shrugging / asking a question: both open palms-up hands rise slightly with a gentle shoulder shrug and an inquisitive sideways tilt of the CRT TV head.",
    },
  },
  {
    id: "SIT_13",
    filename: "SIT_13.png",
    category: "sitting",
    relativePath: "assets/tv-head/sitting/SIT_13.png",
    aspect: "16:9",
    width: 1344,
    height: 756,
    transparent: true,
    hasBlankScreen: true,
    moodTags: ["thinking", "analysis", "reflection"],
    description: "Right hand raised gently touching/tilting the bottom-left corner of the CRT TV head, left hand resting on the desk.",
    animated: {
      webmPath: "assets/tv-head/animated/SIT_13.webm",
      gifPath: "assets/tv-head/animated/gif/SIT_13.gif",
      width: 640,
      height: 360,
      fps: 10,
      durationSec: 3,
      motionDescription:
        "Touching/tilting TV head: raised right hand gently touches and slightly adjusts/tilts the bottom-left corner of the CRT TV head in a playful curious motion, left hand on the desk.",
    },
  },
  {
    id: "SIT_14",
    filename: "SIT_14.png",
    category: "sitting",
    relativePath: "assets/tv-head/sitting/SIT_14.png",
    aspect: "16:9",
    width: 1344,
    height: 756,
    transparent: true,
    hasBlankScreen: true,
    moodTags: ["expressive", "storytelling", "dynamic"],
    description: "Right hand raised palm slightly open at chest height explaining, left hand resting flat on the desk.",
    animated: {
      webmPath: "assets/tv-head/animated/SIT_14.webm",
      gifPath: "assets/tv-head/animated/gif/SIT_14.gif",
      width: 640,
      height: 360,
      fps: 10,
      durationSec: 3,
      motionDescription:
        "Calm explaining gesture: open right hand moves smoothly up and down with a gentle wrist turn at chest height, left hand resting flat on the desk, slight nod.",
    },
  },
  {
    id: "SIT_15",
    filename: "SIT_15.png",
    category: "sitting",
    relativePath: "assets/tv-head/sitting/SIT_15.png",
    aspect: "16:9",
    width: 1344,
    height: 756,
    transparent: true,
    hasBlankScreen: true,
    moodTags: ["big_picture", "reveal", "summary"],
    description: "Both arms spread wider open palms-up gesturing enthusiastically.",
    animated: {
      webmPath: "assets/tv-head/animated/SIT_15.webm",
      gifPath: "assets/tv-head/animated/gif/SIT_15.gif",
      width: 640,
      height: 360,
      fps: 10,
      durationSec: 3,
      motionDescription:
        "Enthusiastic open-arms gesture: both wide-open palms-up hands pulse rhythmically outward to emphasize an exciting point, with subtle head tilt and nod.",
    },
  },
  {
    id: "SIT_16",
    filename: "SIT_16.png",
    category: "sitting",
    relativePath: "assets/tv-head/sitting/SIT_16.png",
    aspect: "16:9",
    width: 1344,
    height: 756,
    transparent: true,
    hasBlankScreen: true,
    moodTags: ["grounded", "verdict", "conclusion"],
    description: "Both hands resting flat and symmetric on the wooden desk.",
    animated: {
      webmPath: "assets/tv-head/animated/SIT_16.webm",
      gifPath: "assets/tv-head/animated/gif/SIT_16.gif",
      width: 640,
      height: 360,
      fps: 10,
      durationSec: 3,
      motionDescription:
        "Calm idle animation: both hands resting flat and symmetrically on the wooden desk, subtle breathing, gentle head tilt/nod, and light finger motion.",
    },
  },
];

export function getLandscapePoses(category?: "standing" | "sitting"): TvHeadPose[] {
  return TV_HEAD_POSES.filter(
    (p) => p.aspect === "16:9" && (!category || p.category === category),
  );
}

export function getTransparentPoses(category?: "standing" | "sitting"): TvHeadPose[] {
  return TV_HEAD_POSES.filter(
    (p) => p.transparent && (!category || p.category === category),
  );
}

export function getAnimatedPoses(): TvHeadPose[] {
  return TV_HEAD_POSES.filter((p) => Boolean(p.animated));
}

export function findPosesByMood(mood: string, aspect: PoseAspect = "16:9"): TvHeadPose[] {
  const normalized = mood.toLowerCase();
  return TV_HEAD_POSES.filter(
    (p) => p.aspect === aspect && p.moodTags.includes(normalized),
  );
}

// --- Full HD (1080p, 24fps) Chroma-Keyed Talking & Hand-Gesturing Clips ---

export interface TvHeadTalkingClip {
  id: string;
  startPoseId: string;
  endPoseId: string;
  transparentWebmPath: string;
  greenscreenMp4Path: string;
  width: number;
  height: number;
  fps: number;
  durationSec: number;
  seamlessLoop: boolean;
  moodTags: string[];
  motionDescription: string;
}

export const TV_HEAD_TALKING_MASTER_60S: TvHeadTalkingClip = {
  id: "TVHEAD_TALK_60S_1080P",
  startPoseId: "SIT_08",
  endPoseId: "SIT_08",
  transparentWebmPath: "assets/tv-head/animated-talking/TVHEAD_TALK_60S_1080P.webm",
  greenscreenMp4Path: "assets/tv-head/greenscreen/60s_pack/TVHEAD_TALK_60S_1080P.mp4",
  width: 1920,
  height: 1080,
  fps: 48,
  durationSec: 29.9,
  seamlessLoop: true,
  moodTags: ["master", "loop", "explaining", "framing", "emphasis", "question", "summary", "calm"],
  motionDescription:
    "Seamless 60-second Full HD talking & hand-gesturing loop chaining SIT_08 -> SIT_14 -> SIT_05 -> SIT_03 -> SIT_12 -> SIT_15 -> SIT_08 on a locked camera with blank CRT glass.",
};

export const TV_HEAD_TALKING_MASTER_60S_HFLIP: TvHeadTalkingClip = {
  id: "TVHEAD_TALK_60S_1080P_HFLIP",
  startPoseId: "SIT_08",
  endPoseId: "SIT_08",
  transparentWebmPath: "assets/tv-head/animated-talking/TVHEAD_TALK_60S_1080P_HFLIP.webm",
  greenscreenMp4Path: "assets/tv-head/greenscreen/60s_pack/TVHEAD_TALK_60S_1080P_HFLIP.mp4",
  width: 1920,
  height: 1080,
  fps: 48,
  durationSec: 29.9,
  seamlessLoop: true,
  moodTags: ["master", "loop", "hflip", "mirrored", "explaining", "framing", "emphasis", "question", "summary", "calm"],
  motionDescription:
    "Horizontally mirrored (left <-> right) copy of the seamless 60-second Full HD talking & hand-gesturing loop.",
};

export const TV_HEAD_TALKING_CLIPS: readonly TvHeadTalkingClip[] = [
  {
    id: "CLIP_01_1080p",
    startPoseId: "SIT_08",
    endPoseId: "SIT_14",
    transparentWebmPath: "assets/tv-head/animated-talking/CLIP_01_1080p.webm",
    greenscreenMp4Path: "assets/tv-head/greenscreen/60s_pack/upscaled_1080p/CLIP_01_1080p.mp4",
    width: 1920,
    height: 1080,
    fps: 48,
    durationSec: 5,
    seamlessLoop: false,
    moodTags: ["intro", "explaining", "narration", "conversational"],
    motionDescription: "Unclasps hands from desk into expressive right-hand documentary explaining.",
  },
  {
    id: "CLIP_02_1080p",
    startPoseId: "SIT_14",
    endPoseId: "SIT_05",
    transparentWebmPath: "assets/tv-head/animated-talking/CLIP_02_1080p.webm",
    greenscreenMp4Path: "assets/tv-head/greenscreen/60s_pack/upscaled_1080p/CLIP_02_1080p.mp4",
    width: 1920,
    height: 1080,
    fps: 48,
    durationSec: 5,
    seamlessLoop: false,
    moodTags: ["framing", "concept", "comparison"],
    motionDescription: "Transitions from right-hand explaining to both hands framing a complex idea.",
  },
  {
    id: "CLIP_03_1080p",
    startPoseId: "SIT_05",
    endPoseId: "SIT_03",
    transparentWebmPath: "assets/tv-head/animated-talking/CLIP_03_1080p.webm",
    greenscreenMp4Path: "assets/tv-head/greenscreen/60s_pack/upscaled_1080p/CLIP_03_1080p.mp4",
    width: 1920,
    height: 1080,
    fps: 48,
    durationSec: 5,
    seamlessLoop: false,
    moodTags: ["emphasis", "callout", "direct_address"],
    motionDescription: "Lowers left hand to desk while transitioning into a confident forward-pointing emphasis.",
  },
  {
    id: "CLIP_04_1080p",
    startPoseId: "SIT_03",
    endPoseId: "SIT_12",
    transparentWebmPath: "assets/tv-head/animated-talking/CLIP_04_1080p.webm",
    greenscreenMp4Path: "assets/tv-head/greenscreen/60s_pack/upscaled_1080p/CLIP_04_1080p.mp4",
    width: 1920,
    height: 1080,
    fps: 48,
    durationSec: 5,
    seamlessLoop: false,
    moodTags: ["question", "mystery", "analysis", "shrug"],
    motionDescription: "Opens both hands palms-up into an inquisitive questioning gesture with subtle head tilt.",
  },
  {
    id: "CLIP_05_1080p",
    startPoseId: "SIT_12",
    endPoseId: "SIT_15",
    transparentWebmPath: "assets/tv-head/animated-talking/CLIP_05_1080p.webm",
    greenscreenMp4Path: "assets/tv-head/greenscreen/60s_pack/upscaled_1080p/CLIP_05_1080p.mp4",
    width: 1920,
    height: 1080,
    fps: 48,
    durationSec: 5,
    seamlessLoop: false,
    moodTags: ["big_picture", "summary", "reveal"],
    motionDescription: "Expands both arms wider in an authoritative big-picture summary gesture.",
  },
  {
    id: "CLIP_06_1080p",
    startPoseId: "SIT_15",
    endPoseId: "SIT_08",
    transparentWebmPath: "assets/tv-head/animated-talking/CLIP_06_1080p.webm",
    greenscreenMp4Path: "assets/tv-head/greenscreen/60s_pack/upscaled_1080p/CLIP_06_1080p.mp4",
    width: 1920,
    height: 1080,
    fps: 48,
    durationSec: 5,
    seamlessLoop: false,
    moodTags: ["calm", "conclusion", "verdict", "transition"],
    motionDescription: "Smoothly lowers both hands back onto the wooden desk and clasps fingers calmly.",
  },
];

export function getTalkingClips(): readonly TvHeadTalkingClip[] {
  return TV_HEAD_TALKING_CLIPS;
}

export function findTalkingClipsByMood(mood: string): TvHeadTalkingClip[] {
  const normalized = mood.toLowerCase();
  return TV_HEAD_TALKING_CLIPS.filter((c) => c.moodTags.includes(normalized));
}

export const LEGACY_DEPRECATED_ANIMATED_WEBMS: readonly string[] = [
  "SIT_03.webm",
  "SIT_04.webm",
  "SIT_05.webm",
  "SIT_06.webm",
  "SIT_07.webm",
  "SIT_08.webm",
  "SIT_09.webm",
  "SIT_10.webm",
  "SIT_11.webm",
  "SIT_12.webm",
  "SIT_13.webm",
  "SIT_14.webm",
  "SIT_15.webm",
  "SIT_16.webm",
];

export interface TalkingSegmentSelection {
  clipId: string;
  transparentWebmPath: string;
  startOffsetSec: number;
  endOffsetSec: number;
  nextLedgerOffsetSec: number;
  mirrored: boolean;
}

/**
 * Selects a non-repeating slice from the 1080p VP9 animated-talking master loop
 * using the chapter's running `ledgerOffsetSec`, alternating between normal and HFLIP
 * on each wrap-around to avoid visual repetition.
 */
export function selectTalkingSegment(
  durationSec: number,
  ledgerOffsetSec: number,
  useMirrored?: boolean
): TalkingSegmentSelection {
  const safeDur = Math.max(0.5, Math.min(durationSec, 28.0));
  const masterDur = TV_HEAD_TALKING_MASTER_60S.durationSec;
  const wrapCount = Math.floor(Math.max(0, ledgerOffsetSec) / masterDur);
  const mirrored = useMirrored ?? wrapCount % 2 === 1;
  const clip = mirrored ? TV_HEAD_TALKING_MASTER_60S_HFLIP : TV_HEAD_TALKING_MASTER_60S;
  const startOffsetSec = Number((Math.max(0, ledgerOffsetSec) % masterDur).toFixed(3));
  const endOffsetSec = Number(Math.min(masterDur, startOffsetSec + safeDur).toFixed(3));
  const nextLedgerOffsetSec = Number((Math.max(0, ledgerOffsetSec) + safeDur).toFixed(3));

  return {
    clipId: clip.id,
    transparentWebmPath: clip.transparentWebmPath,
    startOffsetSec,
    endOffsetSec,
    nextLedgerOffsetSec,
    mirrored,
  };
}
