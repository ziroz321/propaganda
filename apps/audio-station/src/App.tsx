import { useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  Eye,
  EyeOff,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { StudioAudioEngine } from "./audioEngine";
import type {
  OpenverseCandidate,
  SegmentPayload,
  SfxCatalogItem,
  SfxEvent,
  TasteLogEntry,
} from "./types";

const STEM_GROUPS = [
  { id: "camera", label: "Camera", color: "#22d3ee" },
  { id: "transitions", label: "Transitions", color: "#a855f7" },
  { id: "ui_evidence", label: "UI & Evidence", color: "#60a5fa" },
  { id: "drama_impact", label: "Drama & Impact", color: "#dc2626" },
  { id: "ambience_nature", label: "Ambience", color: "#10b981" },
] as const;

const CATEGORIES = [
  { id: "all", label: "All" },
  ...STEM_GROUPS.map((g) => ({ id: g.id, label: g.label })),
] as const;

function fmtTime(sec: number): string {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = (s % 60).toFixed(2).padStart(5, "0");
  return `${String(m).padStart(2, "0")}:${r}`;
}

export default function App() {
  const engineRef = useRef<StudioAudioEngine | null>(null);
  if (!engineRef.current) engineRef.current = new StudioAudioEngine();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number>(0);
  const playOriginRef = useRef<{ wallMs: number; timeSec: number } | null>(null);

  const [segments, setSegments] = useState<Array<{ id: string; label: string }>>([]);
  const [segmentId, setSegmentId] = useState<string>("");
  const [segment, setSegment] = useState<SegmentPayload | null>(null);
  const [catalog, setCatalog] = useState<SfxCatalogItem[]>([]);
  const [events, setEvents] = useState<SfxEvent[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tasteLogs, setTasteLogs] = useState<TasteLogEntry[]>([]);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [muteVo, setMuteVo] = useState(false);
  const [muteSfx, setMuteSfx] = useState(false);
  const [hiddenGroups, setHiddenGroups] = useState<Set<string>>(new Set());
  const [mutedGroups, setMutedGroups] = useState<Set<string>>(new Set());
  const [soloGroups, setSoloGroups] = useState<Set<string>>(new Set());

  const [drawerTab, setDrawerTab] = useState<"library" | "openverse">("library");
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState<string>("all");
  const [ovQuery, setOvQuery] = useState("");
  const [ovResults, setOvResults] = useState<OpenverseCandidate[]>([]);
  const [ovBusy, setOvBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [busyRemix, setBusyRemix] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const catalogMap = useMemo(() => new Map(catalog.map((c) => [c.sfx_id, c])), [catalog]);
  const selectedEvent = useMemo(() => events.find((e) => e.id === selectedId) ?? null, [events, selectedId]);
  const durationSec = segment?.durationSec ?? 45;

  // Initial load: segments + catalog
  useEffect(() => {
    void (async () => {
      const [segRes, catRes] = await Promise.all([fetch("/api/segments"), fetch("/api/catalog")]);
      const segData = await segRes.json();
      const catData = await catRes.json();
      setCatalog(catData.items ?? []);
      const list = segData.segments ?? [];
      setSegments(list);
      if (list.length > 0) setSegmentId(list[0].id);
    })();
  }, []);

  // Load selected segment + waveform
  useEffect(() => {
    if (!segmentId) return;
    stopPlayback();
    void (async () => {
      const res = await fetch(`/api/segment/${segmentId}`);
      const data: SegmentPayload = await res.json();
      setSegment(data);
      const mapped: SfxEvent[] = (data.events ?? []).map((ev, idx) => ({
        id: `cue_${idx}_${ev.at_ms}`,
        sfx_id: ev.sfx_id,
        at_ms: ev.at_ms,
        gain_db: ev.gain_db ?? -9,
        align_to_peak: ev.align_to_peak ?? true,
      }));
      setEvents(mapped);
      setSelectedId(mapped[0]?.id ?? null);
      setCurrentTime(0);
      setTasteLogs([]);
      setStatusMsg(data.audit?.loudnorm?.output_i ? `${data.audit.loudnorm.output_i} LUFS` : "");

      try {
        const samples = await engineRef.current!.loadNarration(data.narrationUrl);
        drawWaveform(samples);
      } catch {
        // narration waveform optional
      }
    })();
  }, [segmentId]);

  function drawWaveform(samples: Float32Array) {
    const canvas = waveCanvasRef.current;
    if (!canvas) return;
    const width = (canvas.width = canvas.clientWidth * 2 || 1200);
    const height = (canvas.height = canvas.clientHeight * 2 || 160);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    const step = Math.max(1, Math.floor(samples.length / width));
    const mid = height / 2;
    ctx.fillStyle = "rgba(34, 211, 238, 0.42)";
    for (let x = 0; x < width; x++) {
      let max = 0;
      const base = x * step;
      for (let j = 0; j < step; j += 8) {
        const v = Math.abs(samples[base + j] || 0);
        if (v > max) max = v;
      }
      const h = Math.max(2, max * height * 0.85);
      ctx.fillRect(x, mid - h / 2, 1.5, h);
    }
  }

  function stopPlayback() {
    cancelAnimationFrame(rafRef.current);
    playOriginRef.current = null;
    engineRef.current?.stop();
    if (videoRef.current) videoRef.current.pause();
    setIsPlaying(false);
  }

  async function startPlayback(fromSec: number) {
    const startAt = fromSec >= durationSec - 0.05 ? 0 : fromSec;
    setCurrentTime(startAt);
    if (videoRef.current) {
      videoRef.current.currentTime = startAt;
      void videoRef.current.play().catch(() => {});
    }
    await engineRef.current!.playFrom(startAt, events, catalogMap, {
      muteVo,
      muteSfx,
      mutedGroups,
      soloGroups,
    });
    playOriginRef.current = { wallMs: performance.now(), timeSec: startAt };
    setIsPlaying(true);

    const tick = () => {
      const origin = playOriginRef.current;
      if (!origin) return;
      const t = origin.timeSec + (performance.now() - origin.wallMs) / 1000;
      if (t >= durationSec) {
        setCurrentTime(durationSec);
        stopPlayback();
        return;
      }
      setCurrentTime(t);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }

  function togglePlay() {
    if (isPlaying) stopPlayback();
    else void startPlayback(currentTime);
  }

  function seekTo(sec: number, autoPlay = false) {
    const clamped = Math.max(0, Math.min(durationSec, sec));
    stopPlayback();
    setCurrentTime(clamped);
    if (videoRef.current) videoRef.current.currentTime = clamped;
    if (autoPlay) void startPlayback(clamped);
  }

  // Spacebar play/pause
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Drag SFX chip horizontally
  useEffect(() => {
    if (!draggingId) return;
    const onMove = (e: MouseEvent) => {
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const newMs = Math.round(ratio * durationSec * 1000);
      setEvents((prev) => prev.map((ev) => (ev.id === draggingId ? { ...ev, at_ms: newMs } : ev)));
    };
    const onUp = () => setDraggingId(null);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [draggingId, durationSec]);

  function handleSwapSfx(item: SfxCatalogItem) {
    void engineRef.current?.audition(item, 0);
    if (!selectedEvent) return;
    const prevId = selectedEvent.sfx_id;
    setEvents((prev) => prev.map((ev) => (ev.id === selectedEvent.id ? { ...ev, sfx_id: item.sfx_id } : ev)));
    if (prevId !== item.sfx_id && segment) {
      setTasteLogs((prev) => [
        ...prev,
        {
          timestamp: new Date().toISOString(),
          segmentId: segment.id,
          atMs: selectedEvent.at_ms,
          action: "swap",
          fromSfxId: prevId,
          toSfxId: item.sfx_id,
          gainDb: selectedEvent.gain_db,
        },
      ]);
    }
  }

  function toggleSetItem(setter: React.Dispatch<React.SetStateAction<Set<string>>>, id: string) {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleAddCueAtPlayhead() {
    const defaultItem =
      (catFilter !== "all" ? catalog.find((c) => c.narrative_category === catFilter) : null) || catalog[0];
    if (!defaultItem) return;
    const newCue: SfxEvent = {
      id: `cue_${Date.now()}`,
      sfx_id: defaultItem.sfx_id,
      at_ms: Math.round(currentTime * 1000),
      gain_db: defaultItem.narrative_category === "ambience_nature" ? -18.0 : -9.0,
      align_to_peak: defaultItem.narrative_category !== "ambience_nature",
    };
    setEvents((prev) => [...prev, newCue].sort((a, b) => a.at_ms - b.at_ms));
    setSelectedId(newCue.id);
    void engineRef.current?.audition(defaultItem, newCue.gain_db);
  }

  function handleDeleteSelected() {
    if (!selectedEvent || !segment) return;
    setTasteLogs((prev) => [
      ...prev,
      {
        timestamp: new Date().toISOString(),
        segmentId: segment.id,
        atMs: selectedEvent.at_ms,
        action: "delete",
        fromSfxId: selectedEvent.sfx_id,
      },
    ]);
    setEvents((prev) => prev.filter((e) => e.id !== selectedEvent.id));
    setSelectedId(null);
  }

  function updateSelected(patch: Partial<SfxEvent>) {
    if (!selectedEvent) return;
    setEvents((prev) => prev.map((e) => (e.id === selectedEvent.id ? { ...e, ...patch } : e)));
  }

  async function saveOrRemix(mode: "save" | "remix") {
    if (!segment) return;
    setBusyRemix(true);
    setStatusMsg(mode === "remix" ? "Mixing..." : "Saving...");
    try {
      const cleanEvents = events
        .slice()
        .sort((a, b) => a.at_ms - b.at_ms)
        .map(({ sfx_id, at_ms, gain_db, align_to_peak }) => ({ sfx_id, at_ms, gain_db, align_to_peak }));
      const res = await fetch(`/api/segment/${segment.id}/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ events: cleanEvents, tasteLogs }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setTasteLogs([]);
      if (mode === "remix" && data.audit) {
        setSegment((prev) => (prev ? { ...prev, audit: data.audit } : prev));
        setStatusMsg(`Mixed · ${data.audit?.loudnorm?.output_i ?? "-14"} LUFS`);
      } else {
        setStatusMsg(`Saved (${cleanEvents.length})`);
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Error");
    } finally {
      setBusyRemix(false);
    }
  }

  async function searchOpenverse() {
    if (!ovQuery.trim()) return;
    setOvBusy(true);
    try {
      const res = await fetch(`/api/openverse/search?q=${encodeURIComponent(ovQuery.trim())}`);
      const data = await res.json();
      setOvResults(data.results ?? []);
    } finally {
      setOvBusy(false);
    }
  }

  async function importOpenverse(query: string) {
    setOvBusy(true);
    setStatusMsg("Importing CC0...");
    try {
      const category = catFilter === "all" ? "ui_evidence" : catFilter;
      const res = await fetch("/api/openverse/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, category }),
      });
      const data = await res.json();
      if (data.catalog?.items) {
        setCatalog(data.catalog.items);
        setDrawerTab("library");
        setStatusMsg(`Catalog: ${data.catalog.items.length}`);
      }
    } finally {
      setOvBusy(false);
    }
  }

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.filter((item) => {
      if (catFilter !== "all" && item.narrative_category !== catFilter) return false;
      if (!q) return true;
      return item.sfx_id.toLowerCase().includes(q) || item.tags.some((t) => t.toLowerCase().includes(q));
    });
  }, [catalog, catFilter, search]);

  // Pro DAW Stem-Grouped Multi-Lane Interval Packing (zero overlap inside each visible group)
  const groupedLanes = useMemo(() => {
    return STEM_GROUPS.map((grp) => {
      const groupClips = events
        .map((ev) => {
          const item = catalogMap.get(ev.sfx_id);
          const cat = item?.narrative_category ?? "ui_evidence";
          if (cat !== grp.id) return null;
          const durSec = Math.max(0.25, (item?.duration_ms ?? 500) / 1000);
          const peakShiftSec = ev.align_to_peak ? (item?.peak_offset_ms ?? 0) / 1000 : 0;
          const startSec = Math.max(0, ev.at_ms / 1000 - peakShiftSec);
          const leftPct = Math.max(0, Math.min(93, (startSec / durationSec) * 100));
          const widthPct = Math.min(100 - leftPct, Math.max(7.2, (durSec / durationSec) * 100));
          const peakRatio = item && item.duration_ms > 0 ? Math.min(1, item.peak_offset_ms / item.duration_ms) : 0;
          return { ev, cat, leftPct, widthPct, endPct: leftPct + widthPct, peakRatio };
        })
        .filter((c): c is NonNullable<typeof c> => c !== null)
        .sort((a, b) => a.leftPct - b.leftPct);

      const laneEnds: number[] = [];
      const lanes: Array<typeof groupClips> = [];
      for (const clip of groupClips) {
        let placed = -1;
        for (let i = 0; i < laneEnds.length; i++) {
          if (clip.leftPct >= laneEnds[i] + 0.5) {
            placed = i;
            break;
          }
        }
        if (placed === -1) {
          placed = lanes.length;
          lanes.push([]);
          laneEnds.push(0);
        }
        lanes[placed].push(clip);
        laneEnds[placed] = clip.endPct;
      }
      if (lanes.length === 0) lanes.push([]);
      return { group: grp, count: groupClips.length, lanes };
    });
  }, [events, catalogMap, durationSec]);

  return (
    <div className="app">
      {/* Minimal Top Bar */}
      <header className="topbar">
        <div className="brand-group">
          <div className="brand">
            PROPAGANDA <span>AUDIO</span>
          </div>
          <select className="seg-select" value={segmentId} onChange={(e) => setSegmentId(e.target.value)}>
            {segments.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        <div className="transport-group">
          <button className="btn primary" onClick={togglePlay}>
            {isPlaying ? <Pause size={13} /> : <Play size={13} />}
            {isPlaying ? "Pause" : "Play"}
          </button>
          <span className="timecode">
            {fmtTime(currentTime)} / {fmtTime(durationSec)}
          </span>
          <button className={`btn ${muteVo ? "muted" : "active"}`} onClick={() => setMuteVo((v) => !v)}>
            {muteVo ? <VolumeX size={13} /> : <Volume2 size={13} />} VO
          </button>
          <button className={`btn ${muteSfx ? "muted" : "active"}`} onClick={() => setMuteSfx((v) => !v)}>
            {muteSfx ? <VolumeX size={13} /> : <Volume2 size={13} />} SFX
          </button>
        </div>

        <div className="action-group">
          {statusMsg && <span className="status-dot">{statusMsg}</span>}
          <button className="btn" disabled={busyRemix} onClick={() => void saveOrRemix("save")}>
            <Save size={13} /> Save
          </button>
          <button className="btn primary" disabled={busyRemix} onClick={() => void saveOrRemix("remix")}>
            <RefreshCw size={13} /> Re-Mix
          </button>
        </div>
      </header>

      {/* Main 2-Column Workspace */}
      <main className="workspace">
        {/* Left: Video Monitor + Clean Timeline */}
        <section className="left-stage">
          <div className="monitor-zone">
            <div className="video-frame">
              {segment && <video ref={videoRef} src={segment.videoUrl} muted playsInline preload="auto" />}
            </div>

            {segment?.audit?.listening_checkpoints_top5 && (
              <div className="checkpoints-bar">
                {segment.audit.listening_checkpoints_top5.map((cp) => (
                  <button
                    key={cp.rank}
                    className="cp-pill"
                    title={cp.note}
                    onClick={() => seekTo(Math.max(0, cp.timestamp_sec - 0.6), true)}
                  >
                    #{cp.rank} · {cp.timestamp_sec.toFixed(1)}s
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="timeline-zone">
            <div className="timeline-head">
              <div className="group-toggles">
                {groupedLanes.map(({ group, count }) => {
                  const isHidden = hiddenGroups.has(group.id);
                  return (
                    <button
                      key={group.id}
                      className={`grp-pill ${isHidden ? "hidden-grp" : ""}`}
                      onClick={() => toggleSetItem(setHiddenGroups, group.id)}
                      title={isHidden ? `Show ${group.label}` : `Hide ${group.label}`}
                    >
                      <span className="grp-dot" style={{ background: group.color }} />
                      {group.label} ({count})
                      {isHidden ? <EyeOff size={10} /> : <Eye size={10} />}
                    </button>
                  );
                })}
              </div>
              <button className="btn" onClick={handleAddCueAtPlayhead}>
                <Plus size={12} /> Add at {currentTime.toFixed(2)}s
              </button>
            </div>

            <div className="timeline-shell">
              <div className="track-headers">
                <div className="track-hdr-vo">
                  <span>VO</span>
                  <span>{events.length}</span>
                </div>
                {groupedLanes
                  .filter(({ group }) => !hiddenGroups.has(group.id))
                  .map(({ group, lanes }) => {
                    const isMuted = mutedGroups.has(group.id);
                    const isSolo = soloGroups.has(group.id);
                    return (
                      <div
                        key={group.id}
                        className="track-hdr-group"
                        style={{ height: `${lanes.length * 30}px` }}
                      >
                        <div className="grp-hdr-label">
                          <span className="grp-dot" style={{ background: group.color }} />
                          <span>{group.label}</span>
                        </div>
                        <div className="grp-mini-btns">
                          <button
                            className={`mini-btn ${isMuted ? "m-on" : ""}`}
                            title={`Mute ${group.label}`}
                            onClick={() => toggleSetItem(setMutedGroups, group.id)}
                          >
                            M
                          </button>
                          <button
                            className={`mini-btn ${isSolo ? "s-on" : ""}`}
                            title={`Solo ${group.label}`}
                            onClick={() => toggleSetItem(setSoloGroups, group.id)}
                          >
                            S
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>

              <div
                ref={trackRef}
                className="timeline-track"
                onMouseDown={(e) => {
                  if ((e.target as HTMLElement).closest(".sfx-chip")) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  seekTo(ratio * durationSec, false);
                }}
              >
                <div className="vo-row">
                  <canvas ref={waveCanvasRef} className="wave-canvas" />
                </div>

                {groupedLanes
                  .filter(({ group }) => !hiddenGroups.has(group.id))
                  .map(({ group, lanes }) => {
                    const hasSolo = soloGroups.size > 0;
                    const dimmed = hasSolo ? !soloGroups.has(group.id) : mutedGroups.has(group.id);
                    return (
                      <div key={group.id} className={`sfx-group-block ${dimmed ? "dimmed" : ""}`}>
                        {lanes.map((lane, laneIdx) => (
                          <div key={laneIdx} className="sfx-lane-row">
                            {lane.map(({ ev, cat, leftPct, widthPct, peakRatio }) => {
                              const shortName = ev.sfx_id.replace(/_ov_01|_real|_01|_02/g, "");
                              return (
                                <div
                                  key={ev.id}
                                  className={`sfx-chip cat-${cat} ${ev.id === selectedId ? "selected" : ""}`}
                                  style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                                  title={`${ev.sfx_id} @ ${(ev.at_ms / 1000).toFixed(2)}s (${ev.gain_db} dB)`}
                                  onMouseDown={(e) => {
                                    e.stopPropagation();
                                    setSelectedId(ev.id);
                                    setDraggingId(ev.id);
                                    const item = catalogMap.get(ev.sfx_id);
                                    if (item) void engineRef.current?.audition(item, ev.gain_db);
                                  }}
                                >
                                  {ev.align_to_peak && peakRatio > 0.04 && (
                                    <span
                                      className="sfx-peak-tick"
                                      style={{ left: `${(peakRatio * 100).toFixed(1)}%` }}
                                    />
                                  )}
                                  {shortName}
                                </div>
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    );
                  })}

                <div className="playhead" style={{ left: `${(currentTime / durationSec) * 100}%` }} />
              </div>
            </div>
          </div>
        </section>

        {/* Right: Clean Cue Controls + Sound Picker Drawer */}
        <aside className="right-drawer">
          {selectedEvent && (
            <div className="cue-editor">
              <div className="cue-row">
                <span className="cue-name">{selectedEvent.sfx_id}</span>
                <button className="icon-btn" title="Delete cue" onClick={handleDeleteSelected}>
                  <Trash2 size={13} />
                </button>
              </div>
              <div className="cue-controls">
                <span>{(selectedEvent.at_ms / 1000).toFixed(2)}s</span>
                <button
                  className="btn"
                  onClick={() => updateSelected({ at_ms: Math.max(0, selectedEvent.at_ms - 50) })}
                >
                  -50ms
                </button>
                <button
                  className="btn"
                  onClick={() => updateSelected({ at_ms: selectedEvent.at_ms + 50 })}
                >
                  +50ms
                </button>
                <button
                  className={`btn ${selectedEvent.align_to_peak ? "active" : ""}`}
                  onClick={() => updateSelected({ align_to_peak: !selectedEvent.align_to_peak })}
                >
                  Peak
                </button>
              </div>
              <div className="cue-controls">
                <span>Gain</span>
                <input
                  type="range"
                  min={-24}
                  max={0}
                  step={0.5}
                  value={selectedEvent.gain_db}
                  onChange={(e) => updateSelected({ gain_db: Number(e.target.value) })}
                />
                <span>{selectedEvent.gain_db.toFixed(1)} dB</span>
              </div>
            </div>
          )}

          <div className="drawer-tabs">
            <button
              className={`tab-btn ${drawerTab === "library" ? "active" : ""}`}
              onClick={() => setDrawerTab("library")}
            >
              Library ({catalog.length})
            </button>
            <button
              className={`tab-btn ${drawerTab === "openverse" ? "active" : ""}`}
              onClick={() => setDrawerTab("openverse")}
            >
              Openverse CC0
            </button>
          </div>

          {drawerTab === "library" ? (
            <>
              <div className="search-box">
                <input
                  className="search-input"
                  placeholder="Filter sounds..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="cat-pills">
                {CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    className={`cat-pill ${catFilter === c.id ? "active" : ""}`}
                    onClick={() => setCatFilter(c.id)}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
              <div className="sound-list">
                {filteredCatalog.map((item) => {
                  const isCurrent = selectedEvent?.sfx_id === item.sfx_id;
                  return (
                    <div key={item.sfx_id} className={`sound-row ${isCurrent ? "current" : ""}`}>
                      <button
                        className="icon-btn"
                        title="Audition"
                        onClick={() => void engineRef.current?.audition(item, 0)}
                      >
                        <Play size={11} />
                      </button>
                      <div className="sound-meta">
                        <div className="sound-id">{item.sfx_id}</div>
                        <div className="sound-sub">
                          {(item.duration_ms / 1000).toFixed(2)}s · peak {item.peak_offset_ms}ms
                        </div>
                      </div>
                      {selectedEvent && !isCurrent && (
                        <button className="swap-btn" onClick={() => handleSwapSfx(item)}>
                          Swap
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <div className="search-box">
                <input
                  className="search-input"
                  placeholder="Search Freesound CC0..."
                  value={ovQuery}
                  onChange={(e) => setOvQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void searchOpenverse();
                  }}
                />
                <button className="btn primary" disabled={ovBusy} onClick={() => void searchOpenverse()}>
                  <Search size={12} />
                </button>
              </div>
              <div className="sound-list">
                {ovResults.map((cand) => (
                  <div key={cand.id} className="sound-row">
                    <button
                      className="icon-btn"
                      title="Preview"
                      onClick={() => {
                        const a = new Audio(`/api/openverse/proxy?url=${encodeURIComponent(cand.url)}`);
                        void a.play();
                      }}
                    >
                      <Play size={11} />
                    </button>
                    <div className="sound-meta">
                      <div className="sound-id">{cand.title}</div>
                      <div className="sound-sub">
                        {cand.duration_sec}s · {cand.creator}
                      </div>
                    </div>
                    <button
                      className="swap-btn"
                      disabled={ovBusy}
                      onClick={() => void importOpenverse(cand.title)}
                    >
                      <Download size={11} />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </aside>
      </main>
    </div>
  );
}
