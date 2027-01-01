import React, { useEffect, useMemo, useRef, useState } from "react";
import { Download, Pause, Play, RotateCcw, Sparkles, Upload } from "lucide-react";
import {
  RHYTHM_BANDS,
  RHYTHM_PATTERNS,
  RhythmPatternId,
  SHOT_TYPE_MAP,
  Shot,
  ShotType,
  TRANSITION_MAP,
  TransitionType,
  computeTimeline,
  formatTimecode,
} from "./types";
import { DEMO_PROJECT_SHOTS, applyRhythmPattern } from "./data/demoProject";
import { PreviewMonitor } from "./components/PreviewMonitor";
import { PropertiesPanel } from "./components/PropertiesPanel";
import { Timeline } from "./components/Timeline";

export function App() {
  const [shots, setShots] = useState<Shot[]>(DEMO_PROJECT_SHOTS);
  const [selectedId, setSelectedId] = useState<string | null>(DEMO_PROJECT_SHOTS[0].id);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [zoomPxPerSec, setZoomPxPerSec] = useState(64);
  const [rhythmPattern, setRhythmPattern] = useState<RhythmPatternId>("fast_varied");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const { computed, totalDuration, chapters, diagnostics } = useMemo(
    () => computeTimeline(shots),
    [shots],
  );

  const activeShot = useMemo(
    () => computed.find((s) => currentTime >= s.start && currentTime < s.end) ?? computed[computed.length - 1],
    [computed, currentTime],
  );

  const prevShot = useMemo(
    () => (activeShot && activeShot.index > 0 ? computed[activeShot.index - 1] : undefined),
    [activeShot, computed],
  );

  const selectedShot = useMemo(
    () => computed.find((s) => s.id === selectedId),
    [computed, selectedId],
  );

  // Playback loop (interactive preview only)
  const lastFrameRef = useRef<number | null>(null);
  useEffect(() => {
    if (!isPlaying) {
      lastFrameRef.current = null;
      return;
    }
    let rafId = 0;
    const tick = (now: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const dt = (now - lastFrameRef.current) / 1000;
      lastFrameRef.current = now;
      setCurrentTime((prev) => {
        const next = prev + dt;
        if (next >= totalDuration) {
          setIsPlaying(false);
          return totalDuration;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, totalDuration]);

  // Spacebar play/pause shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        setIsPlaying((p) => {
          if (!p && currentTime >= totalDuration - 0.02) setCurrentTime(0);
          return !p;
        });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [currentTime, totalDuration]);

  const handleTogglePlay = () => {
    if (!isPlaying && currentTime >= totalDuration - 0.02) {
      setCurrentTime(0);
    }
    setIsPlaying((p) => !p);
  };

  const handleUpdateShot = (patch: Partial<Shot>) => {
    if (!selectedId) return;
    setShots((prev) => prev.map((s) => (s.id === selectedId ? { ...s, ...patch } : s)));
  };

  const handleAddShot = () => {
    const id = `sh_${Date.now().toString(36)}`;
    const newShot: Shot = {
      id,
      type: "image",
      name: "لقطة جديدة",
      description: "وصف اللقطة الجديدة",
      duration: 1.2,
      chapter: selectedShot?.chapter || "جديد",
      transitionIn: "hard_cut",
      transitionOut: "hard_cut",
      notes: "",
    };
    setShots((prev) => {
      if (!selectedShot) return [...prev, newShot];
      const copy = [...prev];
      copy.splice(selectedShot.index + 1, 0, newShot);
      return copy;
    });
    setSelectedId(id);
  };

  const handleDuplicate = () => {
    if (!selectedShot) return;
    const id = `sh_${Date.now().toString(36)}`;
    const clone: Shot = { ...shots[selectedShot.index], id, name: `${selectedShot.name} (نسخة)` };
    setShots((prev) => {
      const copy = [...prev];
      copy.splice(selectedShot.index + 1, 0, clone);
      return copy;
    });
    setSelectedId(id);
  };

  const handleSplit = () => {
    if (!selectedShot || selectedShot.duration < 0.35) return;
    const half = Number((selectedShot.duration / 2).toFixed(2));
    const rem = Math.max(0.15, Number((selectedShot.duration - half).toFixed(2)));
    const id2 = `sh_${Date.now().toString(36)}`;
    setShots((prev) => {
      const copy = [...prev];
      const orig = copy[selectedShot.index];
      copy[selectedShot.index] = { ...orig, duration: half, transitionOut: "hard_cut" };
      copy.splice(selectedShot.index + 1, 0, {
        ...orig,
        id: id2,
        name: `${orig.name} (ب)`,
        duration: rem,
        transitionIn: "hard_cut",
      });
      return copy;
    });
    setSelectedId(id2);
  };

  const handleMergeNext = () => {
    if (!selectedShot || selectedShot.index >= shots.length - 1) return;
    setShots((prev) => {
      const copy = [...prev];
      const cur = copy[selectedShot.index];
      const next = copy[selectedShot.index + 1];
      copy[selectedShot.index] = {
        ...cur,
        duration: Number((cur.duration + next.duration).toFixed(2)),
        transitionOut: next.transitionOut,
        notes: [cur.notes, next.notes].filter(Boolean).join(" | "),
      };
      copy.splice(selectedShot.index + 1, 1);
      return copy;
    });
  };

  const handleDelete = () => {
    if (!selectedShot || shots.length <= 1) return;
    const idx = selectedShot.index;
    const nextList = shots.filter((s) => s.id !== selectedShot.id);
    setShots(nextList);
    setSelectedId(nextList[Math.max(0, idx - 1)]?.id ?? null);
  };

  const handleReorder = (fromIndex: number, toIndex: number) => {
    setShots((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, moved);
      return copy;
    });
  };

  const handleResizeShot = (id: string, newDuration: number) => {
    setShots((prev) => prev.map((s) => (s.id === id ? { ...s, duration: newDuration } : s)));
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || !Array.isArray(parsed.shots) || parsed.shots.length === 0) {
          window.alert("ملف JSON لا يحتوي على مصفوفة لقطات (shots) صالحة.");
          return;
        }
        const imported: Shot[] = parsed.shots.map((raw: Record<string, unknown>, idx: number) => {
          const typeKey = String(raw.type ?? "image") as ShotType;
          const trInKey = String(raw.transitionIn ?? "hard_cut") as TransitionType;
          const trOutKey = String(raw.transitionOut ?? "hard_cut") as TransitionType;
          const dur = Number(raw.duration);
          return {
            id: typeof raw.id === "string" && raw.id.trim() ? raw.id : `sh_imp_${idx + 1}`,
            type: typeKey in SHOT_TYPE_MAP ? typeKey : "image",
            name: typeof raw.name === "string" && raw.name.trim() ? raw.name : `لقطة ${idx + 1}`,
            description: typeof raw.description === "string" ? raw.description : "",
            duration: Number.isFinite(dur) ? Math.max(0.15, Number(dur.toFixed(2))) : 1.5,
            chapter: typeof raw.chapter === "string" ? raw.chapter : "",
            transitionIn: trInKey in TRANSITION_MAP ? trInKey : "hard_cut",
            transitionOut: trOutKey in TRANSITION_MAP ? trOutKey : "hard_cut",
            notes: typeof raw.notes === "string" ? raw.notes : "",
          };
        });
        setIsPlaying(false);
        setShots(imported);
        setSelectedId(imported[0].id);
        setCurrentTime(0);
        if (
          typeof parsed.rhythmPattern === "string" &&
          RHYTHM_PATTERNS.some((p) => p.id === parsed.rhythmPattern)
        ) {
          setRhythmPattern(parsed.rhythmPattern as RhythmPatternId);
        }
      } catch {
        window.alert("تعذّر قراءة ملف JSON. تأكد من سلامة الصيغة.");
      }
    };
    reader.readAsText(file, "utf-8");
    e.target.value = "";
  };

  const handleExportJson = () => {
    const payload = {
      schema: "propaganda.rhythm-plan.v1",
      totalDurationSec: totalDuration,
      rhythmPattern,
      shots: computed.map(({ id, type, name, description, start, end, duration, chapter, transitionIn, transitionOut, notes }) => ({
        id,
        type,
        name,
        description,
        start,
        end,
        duration,
        chapter,
        transitionIn,
        transitionOut,
        notes,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "rhythm-plan.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="studio-shell">
      <header className="topbar">
        <div className="brand-group">
          <span className="brand-badge">PROPAGANDA</span>
          <span className="brand-title">Visual Rhythm &amp; Scene Composer</span>
        </div>

        <div className="toolbar-group">
          <select
            value={rhythmPattern}
            onChange={(e) => setRhythmPattern(e.target.value as RhythmPatternId)}
            style={{
              background: "#161922",
              border: "1px solid rgba(255,255,255,0.1)",
              color: "#f4f4f5",
              fontSize: 12,
              fontFamily: "inherit",
              padding: "5px 9px",
              borderRadius: 6,
            }}
          >
            {RHYTHM_PATTERNS.map((p) => (
              <option key={p.id} value={p.id}>
                نمط الإيقاع: {p.label}
              </option>
            ))}
          </select>
          <button
            className="btn"
            onClick={() => {
              setShots((prev) => applyRhythmPattern(prev, rhythmPattern));
              setCurrentTime(0);
            }}
          >
            <Sparkles size={13} /> تطبيق النمط
          </button>
          <button
            className="btn"
            onClick={() => {
              setIsPlaying(false);
              setShots(DEMO_PROJECT_SHOTS);
              setSelectedId(DEMO_PROJECT_SHOTS[0].id);
              setCurrentTime(0);
            }}
          >
            <RotateCcw size={13} /> إعادة المشروع التجريبي
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportJson}
            style={{ display: "none" }}
          />
          <button className="btn" onClick={() => fileInputRef.current?.click()}>
            <Upload size={13} /> استيراد JSON
          </button>
          <button className="btn" onClick={handleExportJson}>
            <Download size={13} /> تصدير JSON
          </button>
        </div>
      </header>

      <main className="main-area">
        <section className="monitor-pane">
          <PreviewMonitor
            currentTime={currentTime}
            activeShot={activeShot}
            prevShot={prevShot}
            totalDuration={totalDuration}
          />

          <div className="monitor-hud">
            <div className="toolbar-group">
              <button className="btn btn-primary" onClick={handleTogglePlay}>
                {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                {isPlaying ? "إيقاف" : "تشغيل"}
              </button>
              <button
                className="btn"
                onClick={() => {
                  setIsPlaying(false);
                  setCurrentTime(0);
                }}
              >
                <RotateCcw size={14} /> البداية
              </button>
              <span className="time-pill mono">
                {formatTimecode(currentTime)} / {formatTimecode(totalDuration)}
              </span>
            </div>

            <div className="chapter-pills">
              {chapters.map((ch) => (
                <button
                  key={ch.name}
                  className={`chapter-pill${activeShot?.chapter === ch.name ? " active" : ""}`}
                  onClick={() => {
                    setCurrentTime(ch.start);
                    const first = computed.find((s) => s.chapter === ch.name);
                    if (first) setSelectedId(first.id);
                  }}
                >
                  {ch.name}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", fontSize: 10, color: "#a1a1aa" }}>
            {RHYTHM_BANDS.map((b) => (
              <span key={b.id} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                <span style={{ width: 7, height: 7, borderRadius: "50%", background: b.color }} />
                {b.label} <span className="mono">({b.rangeLabel})</span>
              </span>
            ))}
          </div>
        </section>

        <PropertiesPanel
          shot={selectedShot}
          canMergeNext={!!selectedShot && selectedShot.index < shots.length - 1}
          diagnostics={diagnostics}
          onUpdate={handleUpdateShot}
          onDuplicate={handleDuplicate}
          onSplit={handleSplit}
          onMergeNext={handleMergeNext}
          onDelete={handleDelete}
          onSelectShot={(id) => {
            setSelectedId(id);
            const target = computed.find((s) => s.id === id);
            if (target) setCurrentTime(target.start);
          }}
        />
      </main>

      <Timeline
        shots={computed}
        totalDuration={totalDuration}
        currentTime={currentTime}
        selectedId={selectedId}
        zoomPxPerSec={zoomPxPerSec}
        onZoomChange={setZoomPxPerSec}
        onFitToScreen={(width) =>
          setZoomPxPerSec(Math.max(4, Math.min(180, Math.floor(width / Math.max(1, totalDuration)))))
        }
        onSeek={(t) => setCurrentTime(t)}
        onSelect={(id) => {
          setSelectedId(id);
          const target = computed.find((s) => s.id === id);
          if (target) setCurrentTime(target.start + 0.01);
        }}
        onReorder={handleReorder}
        onResizeShot={handleResizeShot}
        onAddShot={handleAddShot}
      />
    </div>
  );
}

export default App;
