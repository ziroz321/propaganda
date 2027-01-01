import React from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  interpolate,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

export interface SceneConfig {
  id: number;
  startFrame: number;
  duration: number;
  arabicText: string;
  tag: string;
  accentColor: string;
  effectType: string;
  cardType: "vertical" | "horizontal" | "square";
  isDark?: boolean;
}

export const SCENES: SceneConfig[] = [
  { id: 1, startFrame: 0, duration: 40, arabicText: "إذا عندك Gemini Pro...", tag: "GEMINI PRO", accentColor: "#38BDF8", effectType: "gemini_star", cardType: "vertical" },
  { id: 2, startFrame: 40, duration: 39, arabicText: "راه عندك كنز!", tag: "كنز رقمي", accentColor: "#FBBF24", effectType: "chest_glow", cardType: "vertical" },
  { id: 3, startFrame: 79, duration: 24, arabicText: "بصح...", tag: "تنبيه", accentColor: "#EF4444", effectType: "freeze_warning", cardType: "vertical" },
  { id: 4, startFrame: 103, duration: 35, arabicText: "إذا ما تعرفش تخدم بيه،", tag: "تشتت وفوضى", accentColor: "#F97316", effectType: "jitter_error", cardType: "vertical" },
  { id: 5, startFrame: 138, duration: 49, arabicText: "راح تضيّع هذا الكنز!", tag: "فرصة ضائعة", accentColor: "#64748B", effectType: "fade_dark", cardType: "vertical", isDark: true },
  { id: 6, startFrame: 187, duration: 47, arabicText: "تقدر تستعملو باش تلخّص دروسك،", tag: "تلخيص ذكي", accentColor: "#10B981", effectType: "paper_stack", cardType: "vertical" },
  { id: 7, startFrame: 234, duration: 45, arabicText: "تحلّل المعلومات،", tag: "تحليل البيانات", accentColor: "#3B82F6", effectType: "chart_rise", cardType: "vertical" },
  { id: 8, startFrame: 279, duration: 46, arabicText: "تصنع المحتوى،", tag: "صناعة المحتوى", accentColor: "#8B5CF6", effectType: "content_card", cardType: "vertical" },
  { id: 9, startFrame: 325, duration: 48, arabicText: "وحتى تعاون روحك في البرمجة.", tag: "مساعد برمجي", accentColor: "#06B6D4", effectType: "code_terminal", cardType: "horizontal" },
  { id: 10, startFrame: 373, duration: 39, arabicText: "بصح السؤال هو...", tag: "السؤال الأهم", accentColor: "#EC4899", effectType: "question_mark", cardType: "horizontal" },
  { id: 11, startFrame: 412, duration: 69, arabicText: "راك تعرف كيفاش تستغل قدراتو للآخر؟", tag: "50% فقط مستغلة", accentColor: "#0EA5E9", effectType: "energy_bar", cardType: "horizontal" },
  { id: 12, startFrame: 481, duration: 82, arabicText: "ماشي لازم تبقى تتنقّل بين فيديوهات متفرّقة،", tag: "فيديوهات مشتتة", accentColor: "#E11D48", effectType: "video_jump", cardType: "horizontal" },
  { id: 13, startFrame: 563, duration: 51, arabicText: "وتبقى حاير منين تبدأ!", tag: "حيرة وتشتت", accentColor: "#DC2626", effectType: "confusion_vortex", cardType: "horizontal" },
  { id: 14, startFrame: 614, duration: 54, arabicText: "مع Skillora...", tag: "SKILLORA", accentColor: "#7C3AED", effectType: "skillora_brand", cardType: "horizontal" },
  { id: 15, startFrame: 668, duration: 75, arabicText: "تتعلّم مهارات الذكاء الاصطناعي بطريقة منظّمة،", tag: "مسار منظم", accentColor: "#2563EB", effectType: "ordered_lessons", cardType: "horizontal" },
  { id: 16, startFrame: 743, duration: 30, arabicText: "خطوة بخطوة...", tag: "خطوة بخطوة", accentColor: "#10B981", effectType: "step_progress", cardType: "horizontal" },
  { id: 17, startFrame: 773, duration: 36, arabicText: "من الأساسيات", tag: "الأساسيات", accentColor: "#F59E0B", effectType: "basics_lamp", cardType: "horizontal" },
  { id: 18, startFrame: 809, duration: 42, arabicText: "حتى للمستويات المتقدّمة.", tag: "مستويات متقدمة", accentColor: "#6366F1", effectType: "advanced_network", cardType: "horizontal" },
  { id: 19, startFrame: 851, duration: 29, arabicText: "واستنى...", tag: "انتظر لحظة!", accentColor: "#EF4444", effectType: "hand_stop", cardType: "horizontal" },
  { id: 20, startFrame: 880, duration: 45, arabicText: "عندنا ليك مفاجأة!", tag: "مفاجأة خاصة", accentColor: "#F59E0B", effectType: "gift_bounce", cardType: "horizontal" },
  { id: 21, startFrame: 925, duration: 36, arabicText: "هدية مميّزة...", tag: "هدية حصرية", accentColor: "#8B5CF6", effectType: "gift_reveal", cardType: "horizontal" },
  { id: 22, startFrame: 961, duration: 53, arabicText: "اشتراك Gemini Pro", tag: "GEMINI PRO", accentColor: "#0284C7", effectType: "card_3d", cardType: "horizontal" },
  { id: 23, startFrame: 1014, duration: 46, arabicText: "لمدة ثمانية عشر شهر!", tag: "18 MONTHS", accentColor: "#DC2626", effectType: "impact_18", cardType: "horizontal" },
  { id: 24, startFrame: 1060, duration: 48, arabicText: "إيه، ثمانية عشر شهر!", tag: "18 شهراً كاملاً", accentColor: "#EA580C", effectType: "ripple_18", cardType: "horizontal" },
  { id: 25, startFrame: 1108, duration: 53, arabicText: "تعلّم كيفاش تستغل الذكاء الاصطناعي،", tag: "استغلال شامل", accentColor: "#2563EB", effectType: "ai_network", cardType: "square" },
  { id: 26, startFrame: 1161, duration: 43, arabicText: "وطوّر مهاراتك،", tag: "ارتقِ بمستواك", accentColor: "#10B981", effectType: "skill_badge", cardType: "square" },
  { id: 27, startFrame: 1204, duration: 50, arabicText: "وابدأ تطبّق واش تتعلّم.", tag: "تطبيق عملي", accentColor: "#0D9488", effectType: "morph_project", cardType: "square" },
  { id: 28, startFrame: 1254, duration: 30, arabicText: "تذكّر...", tag: "تذكّر دائماً", accentColor: "#64748B", effectType: "chest_calm", cardType: "square" },
  { id: 29, startFrame: 1284, duration: 42, arabicText: "ما يكفيش يكون عندك الكنز...", tag: "الكنز وحده لا يكفي", accentColor: "#475569", effectType: "chest_gemini", cardType: "square" },
  { id: 30, startFrame: 1326, duration: 42, arabicText: "لازم تعرف كيفاش تستغلو!", tag: "استثمر قدراتك", accentColor: "#7C3AED", effectType: "pathway_skillora", cardType: "square" },
  { id: 31, startFrame: 1368, duration: 33, arabicText: "ادخل لـ Skillora،", tag: "DISCOVER PLATFORM", accentColor: "#2563EB", effectType: "cta_skillora", cardType: "horizontal" },
  { id: 32, startFrame: 1401, duration: 33, arabicText: "اكتشف المنصّة...", tag: "خارطة المناهج", accentColor: "#0284C7", effectType: "curriculum_pan", cardType: "horizontal" },
  { id: 33, startFrame: 1434, duration: 39, arabicText: "وابدأ رحلتك مع الذكاء الاصطناعي!", tag: "انطلق الآن", accentColor: "#7C3AED", effectType: "grand_finale", cardType: "horizontal" },
];

export const SceneView: React.FC<{ scene: SceneConfig }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Hand-drawn Sketch Motion Jitter (Line Boil)
  const boilIndex = Math.floor(frame / 2);
  const boilX = ((boilIndex * 7) % 5) - 2; // -2px to +2px
  const boilY = ((boilIndex * 11) % 5) - 2; // -2px to +2px
  const boilRot = (((boilIndex * 13) % 7) - 3) * 0.12; // -0.36deg to +0.36deg

  // Ken Burns zoom & motion
  const progress = frame / Math.max(1, scene.duration);
  const zoomScale = interpolate(progress, [0, 1], [1.0, 1.05], {
    extrapolateRight: "clamp",
  });

  // Entrance spring
  const enterSpring = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 120, mass: 0.8 },
  });

  // Screen shake on Impact 18 (Scene 23)
  const shakeX = scene.id === 23 && frame < 15 ? Math.sin(frame * 2.5) * (15 - frame) : 0;
  const shakeY = scene.id === 23 && frame < 15 ? Math.cos(frame * 2.5) * (12 - frame) : 0;

  // Lighting Accent Intensity
  const lightPulse = 0.5 + 0.5 * Math.sin((frame / 8) * Math.PI);

  const imgSrc = staticFile(`skillora/scenes/scene_${scene.id.toString().padStart(2, "0")}.png`);

  // Target Dimensions based on card orientation
  const isVert = scene.cardType === "vertical";
  const isHoriz = scene.cardType === "horizontal";
  const cardTargetWidth = isVert ? 460 : isHoriz ? 960 : 740;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: scene.isDark ? "#0A0A10" : "#F5F6F9",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "'Segoe UI', 'Cairo', 'Tahoma', sans-serif",
        overflow: "hidden",
      }}
    >
      {/* Background Subtle Sketch Paper Texture & Blueprint Grid */}
      {!scene.isDark && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            opacity: 0.3,
            backgroundImage: `
              radial-gradient(circle at 50% 50%, rgba(220, 226, 235, 0.45) 0%, transparent 80%),
              linear-gradient(rgba(0,0,0,0.035) 1px, transparent 1px),
              linear-gradient(90deg, rgba(0,0,0,0.035) 1px, transparent 1px)
            `,
            backgroundSize: "100% 100%, 48px 48px, 48px 48px",
            pointerEvents: "none",
          }}
        />
      )}

      {/* Lighting Aura / Glow Accent */}
      <div
        style={{
          position: "absolute",
          width: 900,
          height: 900,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${scene.accentColor}38 0%, ${scene.accentColor}00 70%)`,
          transform: `scale(${0.9 + 0.25 * lightPulse})`,
          opacity: scene.isDark ? 0.4 : 0.75,
          pointerEvents: "none",
        }}
      />

      {/* Main Storyboard Sketch Frame */}
      <div
        style={{
          transform: `translate(${boilX + shakeX}px, ${boilY + shakeY}px) rotate(${boilRot}deg) scale(${enterSpring * zoomScale})`,
          position: "relative",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: scene.isDark
            ? "0 30px 70px rgba(0,0,0,0.9), 0 0 40px rgba(56, 189, 248, 0.15)"
            : "0 25px 60px rgba(15,23,42,0.14), 0 4px 16px rgba(15,23,42,0.06)",
          borderRadius: 22,
          backgroundColor: scene.isDark ? "#0E0E14" : "#FFFFFF",
          padding: scene.isDark ? 14 : 22,
          border: scene.isDark
            ? "2px solid rgba(255,255,255,0.15)"
            : "2px solid rgba(15,23,42,0.12)",
          width: cardTargetWidth,
          boxSizing: "border-box",
        }}
      >
        {/* Storyboard Sketch Image scaled prominently */}
        <Img
          src={imgSrc}
          style={{
            width: "100%",
            height: "auto",
            maxHeight: 640,
            objectFit: "contain",
            borderRadius: 12,
            display: "block",
            filter: scene.isDark
              ? "drop-shadow(0 0 25px rgba(56, 189, 248, 0.3))"
              : "contrast(1.08)",
          }}
        />

        {/* Dynamic Light Accents */}
        {scene.effectType === "gemini_star" && (
          <div
            style={{
              position: "absolute",
              width: 160,
              height: 160,
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(56, 189, 248, 0.6) 0%, transparent 70%)",
              filter: "blur(10px)",
              transform: `scale(${1 + 0.35 * Math.sin(frame * 0.3)})`,
              pointerEvents: "none",
            }}
          />
        )}

        {scene.effectType === "chest_glow" && (
          <div
            style={{
              position: "absolute",
              top: "20%",
              width: 260,
              height: 260,
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(251, 191, 36, 0.5) 0%, transparent 70%)",
              filter: "blur(14px)",
              transform: `scale(${1 + 0.25 * Math.sin(frame * 0.2)})`,
              pointerEvents: "none",
            }}
          />
        )}

        {scene.effectType === "impact_18" && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              border: `6px solid ${scene.accentColor}`,
              borderRadius: 18,
              opacity: interpolate(frame, [0, 8, 30], [1, 0.8, 0], { extrapolateRight: "clamp" }),
              transform: `scale(${interpolate(frame, [0, 25], [0.96, 1.08], { extrapolateRight: "clamp" })})`,
              pointerEvents: "none",
            }}
          />
        )}

        {scene.effectType === "skillora_brand" && (
          <div
            style={{
              position: "absolute",
              inset: 6,
              border: `2px solid ${scene.accentColor}88`,
              borderRadius: 16,
              boxShadow: `0 0 35px ${scene.accentColor}55 inset`,
              pointerEvents: "none",
            }}
          />
        )}

        {scene.effectType === "energy_bar" && (
          <div
            style={{
              position: "absolute",
              bottom: "41.5%",
              left: "26%",
              height: 16,
              width: `${interpolate(frame, [5, 50], [0, 36], { extrapolateRight: "clamp" })}%`,
              background: "linear-gradient(90deg, #38BDF8, #818CF8)",
              borderRadius: 8,
              boxShadow: "0 0 16px #38BDF8",
              pointerEvents: "none",
            }}
          />
        )}
      </div>

      {/* Floating Category Tag Badge */}
      <div
        style={{
          position: "absolute",
          top: 48,
          right: 56,
          backgroundColor: scene.isDark ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.94)",
          backdropFilter: "blur(14px)",
          border: `1.5px solid ${scene.accentColor}`,
          borderRadius: 30,
          padding: "10px 24px",
          display: "flex",
          alignItems: "center",
          gap: 12,
          boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
          transform: `translateY(${interpolate(frame, [0, 10], [-20, 0], { extrapolateRight: "clamp" })}px)`,
          opacity: interpolate(frame, [0, 8], [0, 1], { extrapolateRight: "clamp" }),
        }}
      >
        <span
          style={{
            width: 10,
            height: 10,
            borderRadius: "50%",
            backgroundColor: scene.accentColor,
            boxShadow: `0 0 10px ${scene.accentColor}`,
          }}
        />
        <span
          style={{
            fontSize: 20,
            fontWeight: 800,
            letterSpacing: "0.06em",
            color: scene.isDark ? "#F8FAFC" : "#1E293B",
            textTransform: "uppercase",
          }}
        >
          {scene.tag}
        </span>
      </div>

      {/* Bottom Kinetic Typography Caption Card */}
      <div
        style={{
          position: "absolute",
          bottom: 46,
          left: "50%",
          transform: `translateX(-50%) translateY(${interpolate(frame, [0, 10], [20, 0], { extrapolateRight: "clamp" })}px)`,
          opacity: interpolate(frame, [0, 8], [0, 1], { extrapolateRight: "clamp" }),
          backgroundColor: scene.isDark ? "rgba(15, 23, 42, 0.94)" : "rgba(255, 255, 255, 0.96)",
          backdropFilter: "blur(16px)",
          border: scene.isDark
            ? "1.5px solid rgba(255, 255, 255, 0.16)"
            : "1.5px solid rgba(15, 23, 42, 0.12)",
          borderRadius: 22,
          padding: "18px 44px",
          maxWidth: 1100,
          boxShadow: "0 16px 45px rgba(0,0,0,0.12)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          direction: "rtl",
        }}
      >
        <p
          style={{
            margin: 0,
            fontSize: 35,
            fontWeight: 800,
            color: scene.isDark ? "#F8FAFC" : "#0F172A",
            textAlign: "center",
            letterSpacing: "-0.01em",
            lineHeight: 1.35,
            unicodeBidi: "plaintext",
          }}
        >
          {scene.arabicText}
        </p>
      </div>

      {/* Subtle Scene Counter (01 / 33) */}
      <div
        style={{
          position: "absolute",
          top: 52,
          left: 56,
          fontSize: 18,
          fontWeight: 700,
          color: scene.isDark ? "rgba(255,255,255,0.4)" : "rgba(15,23,42,0.45)",
          letterSpacing: "0.1em",
          fontFamily: "monospace",
        }}
      >
        {scene.id.toString().padStart(2, "0")} / 33
      </div>
    </AbsoluteFill>
  );
};

export const SkilloraPromo: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: "#F5F6F9" }}>
      {/* Official Voiceover Audio Track (49.08s) */}
      <Audio src={staticFile("skillora/voiceover.mp3")} />

      {/* 33 Sequenced Storyboard Scenes */}
      {SCENES.map((scene) => (
        <Sequence
          key={scene.id}
          from={scene.startFrame}
          durationInFrames={scene.duration}
        >
          <SceneView scene={scene} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
