import React, { useMemo, useRef, useState } from "react";
import { Maximize2, Plus, Volume2, ZoomIn, ZoomOut } from "lucide-react";
import { ComputedShot, SHOT_TYPE_MAP } from "../types";
import { buildWaveformSamples } from "../data/demoProject";

interface TimelineProps {
  shots: ComputedShot[];
  totalDuration: number;
  currentTime: number;
  selectedId: string | null;
  zoomPxPerSec: number;
  onZoomChange: (pxPerSec: number) => void;
  onFitToScreen: (containerWidth: number) => void;
  onSeek: (timeSec: number) => void;
  onSelect: (id: string) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onResizeShot: (id: string, newDuration: number) => void;
  onAddShot: () => void;
}

export const Timeline: React.FC<TimelineProps> = ({
  shots,
  totalDuration,
  currentTime,
  selectedId,
  zoomPxPerSec,
  onZoomChange,
  onFitToScreen,
  onSeek,
  onSelect,
  onReorder,
  onResizeShot,
  onAddShot,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const trackWidthPx = Math.max(400, totalDuration * zoomPxPerSec);
  const waveform = useMemo(
    () => buildWaveformSamples(shots, totalDuration, Math.max(180, Math.min(480, Math.round(totalDuration * 14)))),
    [shots, totalDuration],
  );

  const ticks = useMemo(() => {
    const step = zoomPxPerSec >= 100 ? 1 : zoomPxPerSec >= 50 ? 2 : zoomPxPerSec >= 18 ? 5 : 10;
    const out: number[] = [];
    for (let t = 0; t <= Math.ceil(totalDuration); t += step) {
      out.push(t);
    }
    return out;
  }, [totalDuration, zoomPxPerSec]);

  const seekFromClientX = (clientX: number, targetEl: HTMLElement) => {
    const rect = targetEl.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
    onSeek((x / Math.max(1, rect.width)) * totalDuration);
  };

  const handleResizePointerDown = (
    e: React.PointerEvent,
    shot: ComputedShot,
  ) => {
    e.stopPropagation();
    e.preventDefault();
    const startX = e.clientX;
    const initialDur = shot.duration;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const next = Math.max(0.15, Number((initialDur + dx / zoomPxPerSec).toFixed(2)));
      onResizeShot(shot.id, next);
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  return (
    <section className="timeline-dock">
      <div className="timeline-toolbar">
        <div className="toolbar-group">
          <button className="btn btn-primary" onClick={onAddShot}>
            <Plus size={14} /> إضافة لقطة
          </button>
          <span style={{ fontSize: 11, color: "#a1a1aa" }}>
            {shots.length} لقطة · المدة الكلية{" "}
            <strong className="mono" style={{ color: "#f4f4f5" }}>
              {totalDuration.toFixed(2)}s
            </strong>
          </span>
        </div>

        <div className="toolbar-group">
          <button
            className="btn"
            title="تصغير"
            onClick={() => onZoomChange(Math.max(4, zoomPxPerSec - 12))}
          >
            <ZoomOut size={13} />
          </button>
          <input
            type="range"
            min={4}
            max={180}
            value={zoomPxPerSec}
            onChange={(e) => onZoomChange(Number(e.target.value))}
            style={{ width: 96 }}
          />
          <button
            className="btn"
            title="تكبير"
            onClick={() => onZoomChange(Math.min(180, zoomPxPerSec + 16))}
          >
            <ZoomIn size={13} />
          </button>
          <button
            className="btn"
            onClick={() => onFitToScreen((scrollRef.current?.clientWidth ?? 1000) - 52)}
          >
            <Maximize2 size={13} /> ملاءمة للشاشة
          </button>
        </div>
      </div>

      <div ref={scrollRef} className="timeline-scroll">
        <div className="timeline-inner" style={{ width: trackWidthPx }}>
          {/* Playhead */}
          <div
            className="playhead"
            style={{ left: `${(currentTime / Math.max(0.01, totalDuration)) * 100}%` }}
          />

          {/* Time Ruler */}
          <div
            className="ruler-row"
            onPointerDown={(e) => seekFromClientX(e.clientX, e.currentTarget)}
          >
            {ticks.map((t) => {
              const isEnd = t >= totalDuration - 0.1;
              return (
                <div
                  key={t}
                  className="ruler-tick"
                  style={{
                    left: `${(t / Math.max(0.01, totalDuration)) * 100}%`,
                    ...(isEnd ? { transform: "translateX(-100%)", borderLeft: "none", borderRight: "1px solid rgba(255,255,255,0.14)", paddingLeft: 0, paddingRight: 4 } : {}),
                  }}
                >
                  {t}s
                </div>
              );
            })}
          </div>

          {/* Visual Track */}
          <div className="track-row visual-track">
            {shots.map((shot) => {
              const meta = SHOT_TYPE_MAP[shot.type];
              const wPct = (shot.duration / Math.max(0.01, totalDuration)) * 100;
              const isSelected = shot.id === selectedId;
              const isTiny = shot.duration * zoomPxPerSec < 56;
              return (
                <div
                  key={shot.id}
                  draggable
                  onDragStart={() => setDragIndex(shot.index)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIndex !== null && dragIndex !== shot.index) {
                      onReorder(dragIndex, shot.index);
                    }
                    setDragIndex(null);
                  }}
                  onDragEnd={() => setDragIndex(null)}
                  onClick={() => onSelect(shot.id)}
                  title={`${meta.labelEn} — ${shot.name} (${shot.duration.toFixed(2)}s)`}
                  className={`shot-block${isSelected ? " selected" : ""}${dragIndex === shot.index ? " dragging" : ""}`}
                  style={{
                    width: `${wPct}%`,
                    background: `linear-gradient(180deg, ${meta.color}2e 0%, ${meta.color}14 100%)`,
                    borderTop: `3px solid ${meta.color}`,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 4,
                      fontSize: 10,
                      fontWeight: 800,
                      color: meta.color,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                    }}
                  >
                    <span>{isTiny ? meta.labelEn.slice(0, 3) : meta.labelEn}</span>
                    {!isTiny && (
                      <span className="mono" style={{ color: shot.band.color }}>
                        {shot.duration.toFixed(2)}s
                      </span>
                    )}
                  </div>

                  {!isTiny && (
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: "#F4F4F5",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        direction: "rtl",
                      }}
                    >
                      {shot.name}
                    </div>
                  )}

                  {shot.transitionIn === "j_cut" && <span className="jcut-badge">J</span>}
                  {shot.transitionOut === "l_cut" && <span className="lcut-badge">L</span>}

                  <div
                    className="shot-resize-handle"
                    onPointerDown={(e) => handleResizePointerDown(e, shot)}
                    title="اسحب لتغيير المدة"
                  />
                </div>
              );
            })}
          </div>

          {/* Synchronized Audio Track */}
          <div
            className="track-row audio-track"
            onPointerDown={(e) => seekFromClientX(e.clientX, e.currentTarget)}
          >
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                alignItems: "center",
                gap: 2,
                padding: "0 2px",
              }}
            >
              {waveform.map((amp, i) => (
                <div
                  key={i}
                  style={{
                    flex: 1,
                    height: `${Math.max(4, amp * 82)}%`,
                    background: amp <= 0.05 ? "rgba(239,68,68,0.28)" : "rgba(34,211,238,0.62)",
                    borderRadius: 1,
                  }}
                />
              ))}
            </div>
            <div
              style={{
                position: "absolute",
                top: 4,
                left: 8,
                fontSize: 10,
                fontWeight: 800,
                color: "#67e8f9",
                display: "flex",
                alignItems: "center",
                gap: 4,
                background: "rgba(7,8,10,0.7)",
                padding: "1px 6px",
                borderRadius: 3,
              }}
            >
              <Volume2 size={11} /> AUDIO TRACK
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
