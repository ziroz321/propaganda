import fs from 'fs';
import path from 'path';

// 75 scenes metadata
const scenesData = [
  { text: "انطلق", bg: "#000000", color: "#ffffff", sfx: "impact1.wav" },
  { text: "طاقة", bg: "#facc15", color: "#000000", sfx: "laser1.wav" },
  { text: "شغف", bg: "#dc2626", color: "#ffffff", sfx: "whoosh1.wav" },
  { text: "سرعة", bg: "#0284c7", color: "#ffffff", sfx: "glitch1.wav" },
  { text: "قوة", bg: "#000000", color: "#22c55e", sfx: "impact2.wav" },
  { text: "ابتكار", bg: "#7c3aed", color: "#ffffff", sfx: "blip1.wav" },
  { text: "جرأة", bg: "#ea580c", color: "#000000", sfx: "snap1.wav" },
  { text: "تميز", bg: "#0f172a", color: "#38bdf8", sfx: "metal1.wav" },
  { text: "إيقاع", bg: "#ec4899", color: "#000000", sfx: "stutter1.wav" },
  { text: "تركيز", bg: "#18181b", color: "#facc15", sfx: "blip2.wav" },
  { text: "بصمة", bg: "#059669", color: "#ffffff", sfx: "impact1.wav" },
  { text: "رؤية", bg: "#ffffff", color: "#000000", sfx: "shutter1.wav" },
  { text: "تحول", bg: "#1e1b4b", color: "#a855f7", sfx: "riser1.wav" },
  { text: "نبض", bg: "#be123c", color: "#ffffff", sfx: "subdrop.wav" },
  { text: "وميض", bg: "#000000", color: "#fde047", sfx: "laser1.wav" },
  { text: "ثورة", bg: "#e11d48", color: "#ffffff", sfx: "whoosh2.wav" },
  { text: "حداثة", bg: "#047857", color: "#ffffff", sfx: "pop1.wav" },
  { text: "فكرة", bg: "#f59e0b", color: "#000000", sfx: "blip1.wav" },
  { text: "صدى", bg: "#172554", color: "#67e8f9", sfx: "whoosh1.wav" },
  { text: "تجاوز", bg: "#4c1d95", color: "#ffffff", sfx: "impact2.wav" },
  { text: "أفق", bg: "#065f46", color: "#a7f3d0", sfx: "riser1.wav" },
  { text: "ديناميكية", bg: "#c2410c", color: "#ffffff", sfx: "snap1.wav" },
  { text: "عمق", bg: "#030712", color: "#38bdf8", sfx: "subdrop.wav" },
  { text: "تباين", bg: "#ffffff", color: "#000000", sfx: "shutter1.wav" },
  { text: "إشراق", bg: "#eab308", color: "#000000", sfx: "blip2.wav" },
  { text: "جوهر", bg: "#0f172a", color: "#cbd5e1", sfx: "metal1.wav" },
  { text: "طليعة", bg: "#991b1b", color: "#ffffff", sfx: "whoosh2.wav" },
  { text: "هندسة", bg: "#1e293b", color: "#4ade80", sfx: "blip1.wav" },
  { text: "تدفق", bg: "#0891b2", color: "#ffffff", sfx: "whoosh1.wav" },
  { text: "بريق", bg: "#000000", color: "#facc15", sfx: "laser1.wav" },
  { text: "ارتقاء", bg: "#312e81", color: "#c7d2fe", sfx: "riser1.wav" },
  { text: "صفاء", bg: "#0284c7", color: "#ffffff", sfx: "blip2.wav" },
  { text: "صلابة", bg: "#1c1917", color: "#e7e5e4", sfx: "impact1.wav" },
  { text: "كفاءة", bg: "#15803d", color: "#ffffff", sfx: "snap1.wav" },
  { text: "شجاعة", bg: "#b91c1c", color: "#ffffff", sfx: "impact2.wav" },
  { text: "لمعان", bg: "#f59e0b", color: "#000000", sfx: "metal1.wav" },
  { text: "حرية", bg: "#0284c7", color: "#f0f9ff", sfx: "whoosh1.wav" },
  { text: "أصالة", bg: "#451a03", color: "#fef3c7", sfx: "pop1.wav" },
  { text: "تجديد", bg: "#047857", color: "#d1fae5", sfx: "blip1.wav" },
  { text: "قيادة", bg: "#09090b", color: "#f43f5e", sfx: "impact1.wav" },
  { text: "إتقان", bg: "#1e1b4b", color: "#e0e7ff", sfx: "shutter1.wav" },
  { text: "حماس", bg: "#c2410c", color: "#ffedd5", sfx: "glitch1.wav" },
  { text: "تناغم", bg: "#0f766e", color: "#ffffff", sfx: "whoosh2.wav" },
  { text: "تفرد", bg: "#581c87", color: "#f5d0fe", sfx: "laser1.wav" },
  { text: "صلادة", bg: "#27272a", color: "#a1a1aa", sfx: "impact2.wav" },
  { text: "استمرارية", bg: "#0369a1", color: "#ffffff", sfx: "stutter1.wav" },
  { text: "دهشة", bg: "#701a75", color: "#fdf4ff", sfx: "pop1.wav" },
  { text: "نقاء", bg: "#ffffff", color: "#0f172a", sfx: "blip2.wav" },
  { text: "طموح", bg: "#1e3a8a", color: "#93c5fd", sfx: "riser1.wav" },
  { text: "إلهام", bg: "#a16207", color: "#fef08a", sfx: "metal1.wav" },
  { text: "ذكاء", bg: "#064e3b", color: "#6ee7b7", sfx: "blip1.wav" },
  { text: "جاذبية", bg: "#000000", color: "#a855f7", sfx: "subdrop.wav" },
  { text: "توازن", bg: "#334155", color: "#f8fafc", sfx: "snap1.wav" },
  { text: "بركان", bg: "#7f1d1d", color: "#fca5a5", sfx: "impact1.wav" },
  { text: "سيادة", bg: "#18181b", color: "#fbbf24", sfx: "metal1.wav" },
  { text: "ريادة", bg: "#0369a1", color: "#bae6fd", sfx: "whoosh1.wav" },
  { text: "عزم", bg: "#831843", color: "#fbcfe8", sfx: "impact2.wav" },
  { text: "سحر", bg: "#4a044e", color: "#f0abfc", sfx: "laser1.wav" },
  { text: "فخامة", bg: "#0a0a0a", color: "#e2e8f0", sfx: "shutter1.wav" },
  { text: "ومضة", bg: "#f59e0b", color: "#18181b", sfx: "glitch1.wav" },
  { text: "إعصار", bg: "#0f172a", color: "#38bdf8", sfx: "whoosh2.wav" },
  { text: "أثر", bg: "#14532d", color: "#bbf7d0", sfx: "subdrop.wav" },
  { text: "احتراف", bg: "#1e293b", color: "#f1f5f9", sfx: "snap1.wav" },
  { text: "انطلاقة", bg: "#991b1b", color: "#fef2f2", sfx: "impact1.wav" },
  { text: "ثبات", bg: "#292524", color: "#d6d3d1", sfx: "impact2.wav" },
  { text: "إبهار", bg: "#86198f", color: "#fdf4ff", sfx: "blip2.wav" },
  { text: "نصل", bg: "#09090b", color: "#00ffcc", sfx: "metal1.wav" },
  { text: "ليزر", bg: "#000000", color: "#ef4444", sfx: "laser1.wav" },
  { text: "وميض الرؤية", bg: "#1e1b4b", color: "#38bdf8", sfx: "riser1.wav" },
  { text: "ارتعاش", bg: "#450a0a", color: "#fca5a5", sfx: "glitch1.wav" },
  { text: "اختراق", bg: "#022c22", color: "#34d399", sfx: "whoosh1.wav" },
  { text: "قمة", bg: "#082f49", color: "#7dd3fc", sfx: "impact1.wav" },
  { text: "صناع المستقبل", bg: "#18181b", color: "#a3e635", sfx: "blip1.wav" },
  { text: "الآن", bg: "#dc2626", color: "#ffffff", sfx: "impact2.wav" },
  { text: "البداية", bg: "#000000", color: "#ffffff", sfx: "impact1.wav" }
];

console.log(`Total scenes count: ${scenesData.length}`);

// Generate transitions and animations code for GSAP
// Every scene gets:
// duration = 0.8s
// t = index * 0.8s
const SCENE_DURATION = 0.8;

const sfxDurations = {
  "whoosh1.wav": 0.60,
  "whoosh2.wav": 0.70,
  "impact1.wav": 0.70,
  "impact2.wav": 0.80,
  "glitch1.wav": 0.50,
  "laser1.wav": 0.40,
  "blip1.wav": 0.25,
  "blip2.wav": 0.25,
  "subdrop.wav": 0.80,
  "snap1.wav": 0.30,
  "metal1.wav": 0.60,
  "stutter1.wav": 0.50,
  "riser1.wav": 0.70,
  "shutter1.wav": 0.35,
  "pop1.wav": 0.30
};

let clipsHtml = '';
let sfxHtml = `\n    <!-- Background Continuous Driving Rhythm -->\n    <audio id="bg-rhythm" src="assets/sfx/beat60s.wav" data-start="0" data-duration="60" data-volume="0.65"></audio>\n`;
let gsapAnimations = '';

scenesData.forEach((s, idx) => {
  const i = idx + 1;
  const start = (idx * SCENE_DURATION).toFixed(2);
  const dur = SCENE_DURATION.toFixed(2);
  const audioDur = (sfxDurations[s.sfx] || 0.50).toFixed(2);
  
  clipsHtml += `      <!-- Scene ${i}: ${s.text} -->\n`;
  clipsHtml += `      <div id="scene-${i}" class="clip scene-box" data-start="${start}" data-duration="${dur}" data-layout-allow-overflow="true" style="background-color: ${s.bg}; z-index: ${i};">\n`;
  clipsHtml += `        <div id="text-${i}" class="scene-text" data-layout-allow-overflow="true" style="color: ${s.color};">${s.text}</div>\n`;
  clipsHtml += `      </div>\n\n`;

  // Place SFX at exact scene start time with stable id and matched duration
  sfxHtml += `    <audio id="sfx-${i}" src="assets/sfx/${s.sfx}" data-start="${start}" data-duration="${audioDur}" data-volume="0.85"></audio>\n`;
});

// Construct unique 75 transitions & 75 text animations in JS
function generateGsapCode() {
  let code = `
        const masterTL = gsap.timeline({ paused: true });
  `;

  for (let idx = 0; idx < scenesData.length; idx++) {
    const i = idx + 1;
    const t = (idx * SCENE_DURATION).toFixed(2);
    const box = `"#scene-${i}"`;
    const txt = `"#text-${i}"`;

    // 75 UNIQUE SCENE TRANSITIONS (Box container):
    switch (i) {
      case 1: // Fade in + gentle zoom
        code += `        masterTL.fromTo(${box}, { opacity: 0, scale: 1.3 }, { opacity: 1, scale: 1, duration: 0.45, ease: "power2.out" }, ${t});\n`;
        break;
      case 2: // Slide Up from bottom
        code += `        masterTL.fromTo(${box}, { y: 1080 }, { y: 0, duration: 0.35, ease: "power3.out" }, ${t});\n`;
        break;
      case 3: // Wipe from right
        code += `        masterTL.fromTo(${box}, { clipPath: "inset(0 0 0 100%)" }, { clipPath: "inset(0 0 0 0%)", duration: 0.32, ease: "power2.out" }, ${t});\n`;
        break;
      case 4: // Diagonal slash polygon
        code += `        masterTL.fromTo(${box}, { clipPath: "polygon(0 0, 0 0, 0 100%, 0 100%)" }, { clipPath: "polygon(0 0, 100% 0, 100% 100%, 0 100%)", duration: 0.35, ease: "power2.out" }, ${t});\n`;
        break;
      case 5: // Circle iris expand
        code += `        masterTL.fromTo(${box}, { clipPath: "circle(0% at 50% 50%)" }, { clipPath: "circle(150% at 50% 50%)", duration: 0.4, ease: "power2.out" }, ${t});\n`;
        break;
      case 6: // Diamond polygon expand
        code += `        masterTL.fromTo(${box}, { clipPath: "polygon(50% 50%, 50% 50%, 50% 50%, 50% 50%)" }, { clipPath: "polygon(50% -50%, 150% 50%, 50% 150%, -50% 50%)", duration: 0.38, ease: "power3.out" }, ${t});\n`;
        break;
      case 7: // Slide from Left
        code += `        masterTL.fromTo(${box}, { x: -1920 }, { x: 0, duration: 0.35, ease: "power3.out" }, ${t});\n`;
        break;
      case 8: // Vertical curtain open
        code += `        masterTL.fromTo(${box}, { clipPath: "inset(50% 0 50% 0)" }, { clipPath: "inset(0% 0 0% 0)", duration: 0.36, ease: "power2.out" }, ${t});\n`;
        break;
      case 9: // Horizontal curtain open
        code += `        masterTL.fromTo(${box}, { clipPath: "inset(0 50% 0 50%)" }, { clipPath: "inset(0 0% 0 0%)", duration: 0.36, ease: "power2.out" }, ${t});\n`;
        break;
      case 10: // Conic sector wipe
        code += `        masterTL.fromTo(${box}, { clipPath: "polygon(50% 50%, 50% 0, 50% 0, 50% 0, 50% 0)" }, { clipPath: "polygon(50% 50%, 50% 0, 100% 0, 100% 100%, 0 100%)", duration: 0.35, ease: "power2.out" }, ${t});\n`;
        break;
      case 11: // Drop from Top
        code += `        masterTL.fromTo(${box}, { y: -1080 }, { y: 0, duration: 0.35, ease: "power3.out" }, ${t});\n`;
        break;
      case 12: // 3D Flip X in
        code += `        masterTL.fromTo(${box}, { rotationX: -90, transformOrigin: "50% 0%" }, { rotationX: 0, duration: 0.4, ease: "power2.out" }, ${t});\n`;
        break;
      case 13: // 3D Flip Y in
        code += `        masterTL.fromTo(${box}, { rotationY: 90, transformOrigin: "100% 50%" }, { rotationY: 0, duration: 0.4, ease: "power2.out" }, ${t});\n`;
        break;
      case 14: // Ellipse horizontal expand
        code += `        masterTL.fromTo(${box}, { clipPath: "ellipse(0% 0% at 50% 50%)" }, { clipPath: "ellipse(120% 120% at 50% 50%)", duration: 0.38, ease: "power2.out" }, ${t});\n`;
        break;
      case 15: // Corner wipe TL to BR
        code += `        masterTL.fromTo(${box}, { clipPath: "polygon(0 0, 0 0, 0 0)" }, { clipPath: "polygon(0 0, 200% 0, 0 200%)", duration: 0.36, ease: "power2.out" }, ${t});\n`;
        break;
      case 16: // Corner wipe BR to TL
        code += `        masterTL.fromTo(${box}, { clipPath: "polygon(100% 100%, 100% 100%, 100% 100%)" }, { clipPath: "polygon(100% 100%, -100% 100%, 100% -100%)", duration: 0.36, ease: "power2.out" }, ${t});\n`;
        break;
      case 17: // Skew X slide in
        code += `        masterTL.fromTo(${box}, { x: 1920, skewX: 35 }, { x: 0, skewX: 0, duration: 0.35, ease: "power3.out" }, ${t});\n`;
        break;
      case 18: // Skew Y slide in
        code += `        masterTL.fromTo(${box}, { y: 1080, skewY: -25 }, { y: 0, skewY: 0, duration: 0.35, ease: "power3.out" }, ${t});\n`;
        break;
      case 19: // Macro zoom out
        code += `        masterTL.fromTo(${box}, { scale: 3.5 }, { scale: 1, duration: 0.4, ease: "expo.out" }, ${t});\n`;
        break;
      case 20: // Hexagon polygon expand
        code += `        masterTL.fromTo(${box}, { clipPath: "polygon(50% 50%, 50% 50%, 50% 50%, 50% 50%, 50% 50%, 50% 50%)" }, { clipPath: "polygon(50% -20%, 120% 20%, 120% 80%, 50% 120%, -20% 80%, -20% 20%)", duration: 0.38, ease: "power3.out" }, ${t});\n`;
        break;
      case 21: // 4 corners inward contract
        code += `        masterTL.fromTo(${box}, { clipPath: "inset(50% 50% 50% 50%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.38, ease: "power2.out" }, ${t});\n`;
        break;
      case 22: // Slide from Right
        code += `        masterTL.fromTo(${box}, { x: 1920 }, { x: 0, duration: 0.35, ease: "power3.out" }, ${t});\n`;
        break;
      case 23: // Plus sign polygon expand
        code += `        masterTL.fromTo(${box}, { clipPath: "polygon(45% 45%, 45% 45%, 45% 45%, 45% 45%, 45% 45%, 45% 45%, 45% 45%, 45% 45%)" }, { clipPath: "polygon(35% -50%, 65% -50%, 65% 35%, 150% 35%, 150% 65%, 65% 65%, 65% 150%, 35% 150%)", duration: 0.4, ease: "power3.out" }, ${t});\n`;
        break;
      case 24: // Star polygon expand
        code += `        masterTL.fromTo(${box}, { clipPath: "polygon(50% 50%, 50% 50%, 50% 50%, 50% 50%, 50% 50%, 50% 50%, 50% 50%, 50% 50%)" }, { clipPath: "polygon(50% -60%, 80% 20%, 160% 50%, 80% 80%, 50% 160%, 20% 80%, -60% 50%, 20% 20%)", duration: 0.4, ease: "power2.out" }, ${t});\n`;
        break;
      case 25: // Spiral spin in
        code += `        masterTL.fromTo(${box}, { rotation: 360, scale: 0.2 }, { rotation: 0, scale: 1, duration: 0.45, ease: "power3.out" }, ${t});\n`;
        break;
      case 26: // Counter-clockwise spiral
        code += `        masterTL.fromTo(${box}, { rotation: -360, scale: 0.2 }, { rotation: 0, scale: 1, duration: 0.45, ease: "power3.out" }, ${t});\n`;
        break;
      case 27: // Diagonal slide TL
        code += `        masterTL.fromTo(${box}, { x: -1920, y: -1080 }, { x: 0, y: 0, duration: 0.36, ease: "power3.out" }, ${t});\n`;
        break;
      case 28: // Diagonal slide BR
        code += `        masterTL.fromTo(${box}, { x: 1920, y: 1080 }, { x: 0, y: 0, duration: 0.36, ease: "power3.out" }, ${t});\n`;
        break;
      case 29: // Diagonal slide TR
        code += `        masterTL.fromTo(${box}, { x: 1920, y: -1080 }, { x: 0, y: 0, duration: 0.36, ease: "power3.out" }, ${t});\n`;
        break;
      case 30: // Diagonal slide BL
        code += `        masterTL.fromTo(${box}, { x: -1920, y: 1080 }, { x: 0, y: 0, duration: 0.36, ease: "power3.out" }, ${t});\n`;
        break;
      case 31: // Box frame contraction
        code += `        masterTL.fromTo(${box}, { clipPath: "inset(25% 25% 25% 25%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.38, ease: "power2.out" }, ${t});\n`;
        break;
      case 32: // Triangle wedge from bottom
        code += `        masterTL.fromTo(${box}, { clipPath: "polygon(50% 100%, 50% 100%, 50% 100%)" }, { clipPath: "polygon(50% -100%, -50% 100%, 150% 100%)", duration: 0.38, ease: "power3.out" }, ${t});\n`;
        break;
      case 33: // Triangle wedge from top
        code += `        masterTL.fromTo(${box}, { clipPath: "polygon(50% 0%, 50% 0%, 50% 0%)" }, { clipPath: "polygon(50% 200%, -50% 0%, 150% 0%)", duration: 0.38, ease: "power3.out" }, ${t});\n`;
        break;
      case 34: // Horizontal slats / blinds
        code += `        masterTL.fromTo(${box}, { clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0% 0)", duration: 0.35, ease: "power2.out" }, ${t});\n`;
        break;
      case 35: // Door swing rotateY
        code += `        masterTL.fromTo(${box}, { rotationY: -85, transformOrigin: "0% 50%" }, { rotationY: 0, duration: 0.4, ease: "power2.out" }, ${t});\n`;
        break;
      case 36: // Micro tunnel push
        code += `        masterTL.fromTo(${box}, { scale: 0.05 }, { scale: 1, duration: 0.35, ease: "expo.out" }, ${t});\n`;
        break;
      case 37: // Diagonal stripe slice 45deg
        code += `        masterTL.fromTo(${box}, { clipPath: "polygon(-50% 0, -50% 0, -50% 100%, -50% 100%)" }, { clipPath: "polygon(0% 0, 150% 0, 100% 100%, -50% 100%)", duration: 0.38, ease: "power2.out" }, ${t});\n`;
        break;
      case 38: // Horizontal slit expand
        code += `        masterTL.fromTo(${box}, { clipPath: "inset(48% 0 48% 0)" }, { clipPath: "inset(0% 0 0% 0)", duration: 0.36, ease: "power2.out" }, ${t});\n`;
        break;
      case 39: // Vertical slit expand
        code += `        masterTL.fromTo(${box}, { clipPath: "inset(0 48% 0 48%)" }, { clipPath: "inset(0 0% 0 0%)", duration: 0.36, ease: "power2.out" }, ${t});\n`;
        break;
      case 40: // Card flip down top edge
        code += `        masterTL.fromTo(${box}, { rotationX: 90, transformOrigin: "50% 0%" }, { rotationX: 0, duration: 0.4, ease: "power2.out" }, ${t});\n`;
        break;
      case 41: // Card flip up bottom edge
        code += `        masterTL.fromTo(${box}, { rotationX: -90, transformOrigin: "50% 100%" }, { rotationX: 0, duration: 0.4, ease: "power2.out" }, ${t});\n`;
        break;
      case 42: // Pendulum swing TL
        code += `        masterTL.fromTo(${box}, { rotation: 45, transformOrigin: "0% 0%" }, { rotation: 0, duration: 0.42, ease: "power2.out" }, ${t});\n`;
        break;
      case 43: // Pendulum swing TR
        code += `        masterTL.fromTo(${box}, { rotation: -45, transformOrigin: "100% 0%" }, { rotation: 0, duration: 0.42, ease: "power2.out" }, ${t});\n`;
        break;
      case 44: // Rolling tumble in left
        code += `        masterTL.fromTo(${box}, { x: -1200, rotation: -180 }, { x: 0, rotation: 0, duration: 0.4, ease: "power3.out" }, ${t});\n`;
        break;
      case 45: // Rolling tumble in right
        code += `        masterTL.fromTo(${box}, { x: 1200, rotation: 180 }, { x: 0, rotation: 0, duration: 0.4, ease: "power3.out" }, ${t});\n`;
        break;
      case 46: // Accordion horizontal fold
        code += `        masterTL.fromTo(${box}, { scaleX: 0, transformOrigin: "0% 50%" }, { scaleX: 1, duration: 0.38, ease: "power3.out" }, ${t});\n`;
        break;
      case 47: // Accordion vertical fold
        code += `        masterTL.fromTo(${box}, { scaleY: 0, transformOrigin: "50% 0%" }, { scaleY: 1, duration: 0.38, ease: "power3.out" }, ${t});\n`;
        break;
      case 48: // Elastic rubber band bounce
        code += `        masterTL.fromTo(${box}, { scale: 0.1 }, { scale: 1, duration: 0.5, ease: "elastic.out(1, 0.4)" }, ${t});\n`;
        break;
      case 49: // Heavy anvil slam
        code += `        masterTL.fromTo(${box}, { y: -1080 }, { y: 0, duration: 0.45, ease: "bounce.out" }, ${t});\n`;
        break;
      case 50: // High overshoot pop
        code += `        masterTL.fromTo(${box}, { scale: 0.2 }, { scale: 1, duration: 0.4, ease: "back.out(2.5)" }, ${t});\n`;
        break;
      case 51: // Overshoot slide left
        code += `        masterTL.fromTo(${box}, { x: -1920 }, { x: 0, duration: 0.4, ease: "back.out(2)" }, ${t});\n`;
        break;
      case 52: // Overshoot slide right
        code += `        masterTL.fromTo(${box}, { x: 1920 }, { x: 0, duration: 0.4, ease: "back.out(2)" }, ${t});\n`;
        break;
      case 53: // Overshoot slide top
        code += `        masterTL.fromTo(${box}, { y: -1080 }, { y: 0, duration: 0.4, ease: "back.out(2)" }, ${t});\n`;
        break;
      case 54: // Overshoot slide bottom
        code += `        masterTL.fromTo(${box}, { y: 1080 }, { y: 0, duration: 0.4, ease: "back.out(2)" }, ${t});\n`;
        break;
      case 55: // Blur focus pull snap
        code += `        masterTL.fromTo(${box}, { filter: "blur(40px)" }, { filter: "blur(0px)", duration: 0.38, ease: "power2.out" }, ${t});\n`;
        break;
      case 56: // Color invert flash
        code += `        masterTL.fromTo(${box}, { filter: "invert(100%)" }, { filter: "invert(0%)", duration: 0.35, ease: "steps(4)" }, ${t});\n`;
        break;
      case 57: // Circle off-center TR
        code += `        masterTL.fromTo(${box}, { clipPath: "circle(0% at 90% 10%)" }, { clipPath: "circle(160% at 90% 10%)", duration: 0.4, ease: "power2.out" }, ${t});\n`;
        break;
      case 58: // Circle off-center BL
        code += `        masterTL.fromTo(${box}, { clipPath: "circle(0% at 10% 90%)" }, { clipPath: "circle(160% at 10% 90%)", duration: 0.4, ease: "power2.out" }, ${t});\n`;
        break;
      case 59: // Blob polygon morph
        code += `        masterTL.fromTo(${box}, { clipPath: "polygon(50% 40%, 60% 50%, 50% 60%, 40% 50%)" }, { clipPath: "polygon(50% -50%, 150% 30%, 120% 140%, -40% 110%)", duration: 0.4, ease: "power3.out" }, ${t});\n`;
        break;
      case 60: // Chevron arrow right
        code += `        masterTL.fromTo(${box}, { clipPath: "polygon(0 0, 0 0, 0 100%, 0 100%)" }, { clipPath: "polygon(0 0, 80% 0, 100% 50%, 80% 100%, 0 100%)", duration: 0.36, ease: "power2.out" }, ${t});\n`;
        break;
      case 61: // Chevron arrow left
        code += `        masterTL.fromTo(${box}, { clipPath: "polygon(100% 0, 100% 0, 100% 100%, 100% 100%)" }, { clipPath: "polygon(100% 0, 20% 0, 0 50%, 20% 100%, 100% 100%)", duration: 0.36, ease: "power2.out" }, ${t});\n`;
        break;
      case 62: // Zigzag serrated wipe
        code += `        masterTL.fromTo(${box}, { clipPath: "polygon(0 0, 0 0, 0 100%)" }, { clipPath: "polygon(0 0, 100% 0, 95% 33%, 100% 66%, 95% 100%, 0 100%)", duration: 0.36, ease: "power2.out" }, ${t});\n`;
        break;
      case 63: // Double diagonal pinch
        code += `        masterTL.fromTo(${box}, { clipPath: "polygon(0 50%, 100% 50%, 100% 50%, 0 50%)" }, { clipPath: "polygon(0 0, 100% 0, 100% 100%, 0 100%)", duration: 0.35, ease: "power2.out" }, ${t});\n`;
        break;
      case 64: // Rhombus shear slide
        code += `        masterTL.fromTo(${box}, { x: -1920, skewX: -25 }, { x: 0, skewX: 0, duration: 0.36, ease: "power3.out" }, ${t});\n`;
        break;
      case 65: // Corner fan wipe BL
        code += `        masterTL.fromTo(${box}, { clipPath: "polygon(0 100%, 0 100%, 0 100%)" }, { clipPath: "polygon(0 100%, 0 -50%, 200% 100%)", duration: 0.38, ease: "power2.out" }, ${t});\n`;
        break;
      case 66: // Corner fan wipe TR
        code += `        masterTL.fromTo(${box}, { clipPath: "polygon(100% 0, 100% 0, 100% 0)" }, { clipPath: "polygon(100% 0, 100% 200%, -50% 0)", duration: 0.38, ease: "power2.out" }, ${t});\n`;
        break;
      case 67: // Floor rise perspective
        code += `        masterTL.fromTo(${box}, { rotationX: 85, transformOrigin: "50% 100%" }, { rotationX: 0, duration: 0.4, ease: "power2.out" }, ${t});\n`;
        break;
      case 68: // Ceiling drop perspective
        code += `        masterTL.fromTo(${box}, { rotationX: -85, transformOrigin: "50% 0%" }, { rotationX: 0, duration: 0.4, ease: "power2.out" }, ${t});\n`;
        break;
      case 69: // Door split horizontal
        code += `        masterTL.fromTo(${box}, { scaleX: 0, transformOrigin: "50% 50%" }, { scaleX: 1, duration: 0.35, ease: "power3.out" }, ${t});\n`;
        break;
      case 70: // Isometric cube slide
        code += `        masterTL.fromTo(${box}, { rotationY: -45, rotationX: 20, x: 800 }, { rotationY: 0, rotationX: 0, x: 0, duration: 0.4, ease: "power2.out" }, ${t});\n`;
        break;
      case 71: // Strobe flash cut
        code += `        masterTL.fromTo(${box}, { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "steps(3)" }, ${t});\n`;
        break;
      case 72: // High speed tunnel push
        code += `        masterTL.fromTo(${box}, { scale: 0.01, opacity: 0.5 }, { scale: 1, opacity: 1, duration: 0.35, ease: "expo.out" }, ${t});\n`;
        break;
      case 73: // Diagonal blade slice
        code += `        masterTL.fromTo(${box}, { clipPath: "polygon(100% 0, 100% 0, 0 100%, 0 100%)" }, { clipPath: "polygon(0 0, 100% 0, 100% 100%, 0 100%)", duration: 0.35, ease: "power2.out" }, ${t});\n`;
        break;
      case 74: // Epicenter shockwave
        code += `        masterTL.fromTo(${box}, { scale: 0.3 }, { scale: 1, duration: 0.38, ease: "back.out(2)" }, ${t});\n`;
        break;
      case 75: // Supernova climax expand
        code += `        masterTL.fromTo(${box}, { scale: 0.1, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: "expo.out" }, ${t});\n`;
        break;
    }

    // 75 UNIQUE TEXT ANIMATIONS (Internal text inside scene):
    switch (i) {
      case 1:
        code += `        masterTL.fromTo(${txt}, { scale: 0.3 }, { scale: 1, duration: 0.5, ease: "elastic.out(1, 0.4)" }, ${t});\n`;
        break;
      case 2:
        code += `        masterTL.fromTo(${txt}, { scaleX: 1.8, transformOrigin: "50% 50%" }, { scaleX: 1, duration: 0.45, ease: "power3.out" }, ${t});\n`;
        break;
      case 3:
        code += `        masterTL.fromTo(${txt}, { scaleX: 0.4, transformOrigin: "50% 50%" }, { scaleX: 1, duration: 0.5, ease: "power2.out" }, ${t});\n`;
        break;
      case 4:
        code += `        masterTL.fromTo(${txt}, { filter: "blur(25px)" }, { filter: "blur(0px)", duration: 0.4, ease: "power2.out" }, ${t});\n`;
        break;
      case 5:
        code += `        masterTL.fromTo(${txt}, { rotationY: 90 }, { rotationY: 0, duration: 0.42, ease: "power2.out" }, ${t});\n`;
        break;
      case 6:
        code += `        masterTL.fromTo(${txt}, { rotationX: -90 }, { rotationX: 0, duration: 0.42, ease: "power2.out" }, ${t});\n`;
        break;
      case 7:
        code += `        masterTL.fromTo(${txt}, { skewX: -35 }, { skewX: 0, duration: 0.4, ease: "power3.out" }, ${t});\n`;
        break;
      case 8:
        code += `        masterTL.fromTo(${txt}, { skewY: 30 }, { skewY: 0, duration: 0.4, ease: "power3.out" }, ${t});\n`;
        break;
      case 9:
        code += `        masterTL.fromTo(${txt}, { y: -250 }, { y: 0, duration: 0.45, ease: "bounce.out" }, ${t});\n`;
        break;
      case 10:
        code += `        masterTL.fromTo(${txt}, { y: 250 }, { y: 0, duration: 0.4, ease: "power3.out" }, ${t});\n`;
        break;
      case 11:
        code += `        masterTL.fromTo(${txt}, { x: 450 }, { x: 0, duration: 0.38, ease: "power4.out" }, ${t});\n`;
        break;
      case 12:
        code += `        masterTL.fromTo(${txt}, { x: -450 }, { x: 0, duration: 0.38, ease: "power4.out" }, ${t});\n`;
        break;
      case 13:
        code += `        masterTL.fromTo(${txt}, { x: -300, y: -180 }, { x: 0, y: 0, duration: 0.4, ease: "power3.out" }, ${t});\n`;
        break;
      case 14:
        code += `        masterTL.fromTo(${txt}, { scale: 0.8 }, { scale: 1.15, duration: 0.25, yoyo: true, repeat: 1, ease: "power2.inOut" }, ${t});\n`;
        break;
      case 15:
        code += `        masterTL.fromTo(${txt}, { scale: 3.2 }, { scale: 1, duration: 0.42, ease: "expo.out" }, ${t});\n`;
        break;
      case 16:
        code += `        masterTL.fromTo(${txt}, { rotation: -180 }, { rotation: 0, duration: 0.45, ease: "back.out(1.5)" }, ${t});\n`;
        break;
      case 17:
        code += `        masterTL.fromTo(${txt}, { rotation: 180 }, { rotation: 0, duration: 0.45, ease: "power3.out" }, ${t});\n`;
        break;
      case 18:
        code += `        masterTL.fromTo(${txt}, { scaleX: 2.2, scaleY: 0.4 }, { scaleX: 1, scaleY: 1, duration: 0.45, ease: "elastic.out(1, 0.4)" }, ${t});\n`;
        break;
      case 19:
        code += `        masterTL.fromTo(${txt}, { scaleX: 0.4, scaleY: 2.2 }, { scaleX: 1, scaleY: 1, duration: 0.45, ease: "elastic.out(1, 0.4)" }, ${t});\n`;
        break;
      case 20:
        code += `        masterTL.fromTo(${txt}, { rotationZ: 15, rotationY: -25 }, { rotationZ: 0, rotationY: 0, duration: 0.42, ease: "power2.out" }, ${t});\n`;
        break;
      case 21:
        code += `        masterTL.fromTo(${txt}, { y: 150, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: "power3.out" }, ${t});\n`;
        break;
      case 22:
        code += `        masterTL.fromTo(${txt}, { x: 25 }, { x: -25, duration: 0.05, repeat: 5, yoyo: true, ease: "linear" }, ${t});\n`;
        break;
      case 23:
        code += `        masterTL.fromTo(${txt}, { textShadow: "0px 0px 0px rgba(0,0,0,0)" }, { textShadow: "12px 12px 0px rgba(0,0,0,0.8)", duration: 0.38, ease: "power3.out" }, ${t});\n`;
        break;
      case 24:
        code += `        masterTL.fromTo(${txt}, { opacity: 0.2, scale: 0.8 }, { opacity: 1, scale: 1, duration: 0.35, ease: "power2.out" }, ${t});\n`;
        break;
      case 25:
        code += `        masterTL.fromTo(${txt}, { scaleY: 0, transformOrigin: "50% 100%" }, { scaleY: 1, duration: 0.4, ease: "power3.out" }, ${t});\n`;
        break;
      case 26:
        code += `        masterTL.fromTo(${txt}, { scaleY: 0, transformOrigin: "50% 0%" }, { scaleY: 1, duration: 0.4, ease: "power3.out" }, ${t});\n`;
        break;
      case 27:
        code += `        masterTL.fromTo(${txt}, { scaleX: 0, transformOrigin: "50% 50%" }, { scaleX: 1, duration: 0.4, ease: "power3.out" }, ${t});\n`;
        break;
      case 28:
        code += `        masterTL.fromTo(${txt}, { skewX: 45 }, { skewX: 0, duration: 0.4, ease: "power3.out" }, ${t});\n`;
        break;
      case 29:
        code += `        masterTL.fromTo(${txt}, { skewX: -45 }, { skewX: 0, duration: 0.4, ease: "power3.out" }, ${t});\n`;
        break;
      case 30:
        code += `        masterTL.fromTo(${txt}, { scale: 0.9 }, { scale: 1.12, duration: 0.22, yoyo: true, repeat: 1, ease: "power2.out" }, ${t});\n`;
        break;
      case 31:
        code += `        masterTL.fromTo(${txt}, { rotation: 35, transformOrigin: "50% 0%" }, { rotation: 0, duration: 0.45, ease: "power2.out" }, ${t});\n`;
        break;
      case 32:
        code += `        masterTL.fromTo(${txt}, { rotation: -35, transformOrigin: "50% 100%" }, { rotation: 0, duration: 0.45, ease: "power2.out" }, ${t});\n`;
        break;
      case 33:
        code += `        masterTL.fromTo(${txt}, { scale: 0.1 }, { scale: 1, duration: 0.42, ease: "back.out(3)" }, ${t});\n`;
        break;
      case 34:
        code += `        masterTL.fromTo(${txt}, { x: -350 }, { x: 0, duration: 0.45, ease: "back.out(2)" }, ${t});\n`;
        break;
      case 35:
        code += `        masterTL.fromTo(${txt}, { y: -250 }, { y: 0, duration: 0.45, ease: "back.out(2)" }, ${t});\n`;
        break;
      case 36:
        code += `        masterTL.fromTo(${txt}, { y: 250 }, { y: 0, duration: 0.45, ease: "back.out(2)" }, ${t});\n`;
        break;
      case 37:
        code += `        masterTL.fromTo(${txt}, { rotationX: 180 }, { rotationX: 0, duration: 0.42, ease: "power2.out" }, ${t});\n`;
        break;
      case 38:
        code += `        masterTL.fromTo(${txt}, { rotation: -90, x: -300 }, { rotation: 0, x: 0, duration: 0.42, ease: "power3.out" }, ${t});\n`;
        break;
      case 39:
        code += `        masterTL.fromTo(${txt}, { scale: 0.5 }, { scale: 1, duration: 0.5, ease: "elastic.out(1, 0.3)" }, ${t});\n`;
        break;
      case 40:
        code += `        masterTL.fromTo(${txt}, { x: 700 }, { x: 0, duration: 0.35, ease: "power4.out" }, ${t});\n`;
        break;
      case 41:
        code += `        masterTL.fromTo(${txt}, { x: -700 }, { x: 0, duration: 0.35, ease: "power4.out" }, ${t});\n`;
        break;
      case 42:
        code += `        masterTL.fromTo(${txt}, { x: -30 }, { x: 0, duration: 0.35, ease: "steps(4)" }, ${t});\n`;
        break;
      case 43:
        code += `        masterTL.fromTo(${txt}, { filter: "drop-shadow(0 0 35px #fff)" }, { filter: "drop-shadow(0 0 0px #fff)", duration: 0.45, ease: "power2.out" }, ${t});\n`;
        break;
      case 44:
        code += `        masterTL.fromTo(${txt}, { filter: "invert(1)" }, { filter: "invert(0)", duration: 0.35, ease: "power1.out" }, ${t});\n`;
        break;
      case 45:
        code += `        masterTL.fromTo(${txt}, { x: -450, y: -300 }, { x: 0, y: 0, duration: 0.4, ease: "power3.out" }, ${t});\n`;
        break;
      case 46:
        code += `        masterTL.fromTo(${txt}, { x: 450, y: 300 }, { x: 0, y: 0, duration: 0.4, ease: "power3.out" }, ${t});\n`;
        break;
      case 47:
        code += `        masterTL.fromTo(${txt}, { x: 450, y: -300 }, { x: 0, y: 0, duration: 0.4, ease: "power3.out" }, ${t});\n`;
        break;
      case 48:
        code += `        masterTL.fromTo(${txt}, { x: -450, y: 300 }, { x: 0, y: 0, duration: 0.4, ease: "power3.out" }, ${t});\n`;
        break;
      case 49:
        code += `        masterTL.fromTo(${txt}, { rotation: 360, scale: 0.2 }, { rotation: 0, scale: 1, duration: 0.45, ease: "power3.out" }, ${t});\n`;
        break;
      case 50:
        code += `        masterTL.fromTo(${txt}, { rotation: -360, scale: 0.2 }, { rotation: 0, scale: 1, duration: 0.45, ease: "power3.out" }, ${t});\n`;
        break;
      case 51:
        code += `        masterTL.fromTo(${txt}, { scale: 2.2 }, { scale: 1, duration: 0.38, ease: "back.out(2)" }, ${t});\n`;
        break;
      case 52:
        code += `        masterTL.fromTo(${txt}, { scale: 1.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, ease: "power3.out" }, ${t});\n`;
        break;
      case 53:
        code += `        masterTL.fromTo(${txt}, { x: 300 }, { x: -40, duration: 0.5, ease: "power1.inOut" }, ${t});\n`;
        break;
      case 54:
        code += `        masterTL.fromTo(${txt}, { x: -300 }, { x: 40, duration: 0.5, ease: "power1.inOut" }, ${t});\n`;
        break;
      case 55:
        code += `        masterTL.fromTo(${txt}, { y: 150 }, { y: 0, duration: 0.45, ease: "bounce.out" }, ${t});\n`;
        break;
      case 56:
        code += `        masterTL.fromTo(${txt}, { y: -220 }, { y: 0, duration: 0.38, ease: "power4.out" }, ${t});\n`;
        break;
      case 57:
        code += `        masterTL.fromTo(${txt}, { scale: 0.55 }, { scale: 1, duration: 0.45, ease: "elastic.out(1.2, 0.5)" }, ${t});\n`;
        break;
      case 58:
        code += `        masterTL.fromTo(${txt}, { rotationX: 45, rotationY: 45 }, { rotationX: 0, rotationY: 0, duration: 0.4, ease: "power2.out" }, ${t});\n`;
        break;
      case 59:
        code += `        masterTL.fromTo(${txt}, { rotationX: -45, rotationY: -45 }, { rotationX: 0, rotationY: 0, duration: 0.4, ease: "power2.out" }, ${t});\n`;
        break;
      case 60:
        code += `        masterTL.fromTo(${txt}, { scaleX: 0.75, scaleY: 1.35 }, { scaleX: 1, scaleY: 1, duration: 0.42, ease: "elastic.out(1, 0.4)" }, ${t});\n`;
        break;
      case 61:
        code += `        masterTL.fromTo(${txt}, { scaleX: 1.35, scaleY: 0.75 }, { scaleX: 1, scaleY: 1, duration: 0.42, ease: "elastic.out(1, 0.4)" }, ${t});\n`;
        break;
      case 62:
        code += `        masterTL.fromTo(${txt}, { y: -300 }, { y: 0, duration: 0.32, ease: "power4.in" }, ${t});\n`;
        break;
      case 63:
        code += `        masterTL.fromTo(${txt}, { y: 350 }, { y: 0, duration: 0.36, ease: "power4.out" }, ${t});\n`;
        break;
      case 64:
        code += `        masterTL.fromTo(${txt}, { scale: 0.05 }, { scale: 1, duration: 0.38, ease: "expo.out" }, ${t});\n`;
        break;
      case 65:
        code += `        masterTL.fromTo(${txt}, { rotationX: -90, transformOrigin: "50% 0%" }, { rotationX: 0, duration: 0.4, ease: "power2.out" }, ${t});\n`;
        break;
      case 66:
        code += `        masterTL.fromTo(${txt}, { rotationX: 90, transformOrigin: "50% 100%" }, { rotationX: 0, duration: 0.4, ease: "power2.out" }, ${t});\n`;
        break;
      case 67:
        code += `        masterTL.fromTo(${txt}, { x: 550 }, { x: 0, duration: 0.35, ease: "expo.out" }, ${t});\n`;
        break;
      case 68:
        code += `        masterTL.fromTo(${txt}, { x: -550 }, { x: 0, duration: 0.35, ease: "expo.out" }, ${t});\n`;
        break;
      case 69:
        code += `        masterTL.fromTo(${txt}, { scale: 0.3 }, { scale: 1, duration: 0.35, ease: "power2.out" }, ${t});\n`;
        break;
      case 70:
        code += `        masterTL.fromTo(${txt}, { rotationZ: -25 }, { rotationZ: 0, duration: 0.45, ease: "elastic.out(1, 0.4)" }, ${t});\n`;
        break;
      case 71:
        code += `        masterTL.fromTo(${txt}, { rotationZ: 25 }, { rotationZ: 0, duration: 0.45, ease: "elastic.out(1, 0.4)" }, ${t});\n`;
        break;
      case 72:
        code += `        masterTL.fromTo(${txt}, { scaleX: 2.2, opacity: 0 }, { scaleX: 1, opacity: 1, duration: 0.45, ease: "power3.out" }, ${t});\n`;
        break;
      case 73:
        code += `        masterTL.fromTo(${txt}, { scaleX: 0.35, scaleY: 1.5 }, { scaleX: 1, scaleY: 1, duration: 0.42, ease: "power3.out" }, ${t});\n`;
        break;
      case 74:
        code += `        masterTL.fromTo(${txt}, { scale: 2.8 }, { scale: 1, duration: 0.35, ease: "expo.out" }, ${t});\n`;
        break;
      case 75:
        code += `        masterTL.fromTo(${txt}, { scale: 0.2 }, { scale: 1, duration: 0.55, ease: "elastic.out(1.2, 0.4)" }, ${t});\n`;
        break;
    }
  }

  code += `        window.__timelines["master"] = masterTL;\n`;
  return code;
}

const htmlContent = `<!DOCTYPE html>
<html lang="ar">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Showcase - 75 Scenes Kinetic Typography</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@800;900&display=swap" rel="stylesheet">
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script>
    <style>
      * {
        box-sizing: border-box;
      }
      body,
      html {
        margin: 0;
        padding: 0;
        width: 1920px;
        height: 1080px;
        background-color: #000000;
        overflow: hidden;
        font-family: 'Cairo', system-ui, -apple-system, sans-serif;
      }

      #master-root {
        width: 1920px;
        height: 1080px;
        position: relative;
        overflow: hidden;
      }

      .scene-box {
        position: absolute;
        inset: 0;
        width: 1920px;
        height: 1080px;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        will-change: transform, clip-path, opacity, filter;
      }

      .scene-text {
        font-family: 'Cairo', system-ui, -apple-system, sans-serif;
        font-weight: 900;
        font-size: 155px;
        line-height: 1.15;
        text-align: center;
        letter-spacing: 2px;
        user-select: none;
        white-space: nowrap;
        padding: 20px 40px;
        display: inline-block;
        transform-style: preserve-3d;
        will-change: transform, opacity, filter;
      }
    </style>
  </head>
  <body>
    <div id="master-root" data-composition-id="master" data-width="1920" data-height="1080" data-start="0" data-duration="60">

${clipsHtml}
${sfxHtml}
      <script>
        window.__timelines = window.__timelines || {};
${generateGsapCode()}
      </script>
    </div>
  </body>
</html>
`;

fs.writeFileSync(path.resolve('index.html'), htmlContent, 'utf8');
console.log('Successfully generated index.html with 75 distinct scenes and animations!');
