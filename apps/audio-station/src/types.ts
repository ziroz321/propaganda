export interface SfxCatalogItem {
  sfx_id: string;
  category: string;
  narrative_category: string;
  path: string;
  duration_ms: number;
  peak_offset_ms: number;
  peak_dbfs: number;
  tags: string[];
}

export interface SfxEvent {
  id: string;
  sfx_id: string;
  at_ms: number;
  gain_db: number;
  align_to_peak: boolean;
}

export interface ListeningCheckpoint {
  rank: number;
  reason: string;
  timestamp_sec: number;
  sfx_id: string;
  note: string;
}

export interface SegmentPayload {
  id: string;
  label: string;
  durationSec: number;
  videoUrl: string;
  narrationUrl: string;
  events: Array<Omit<SfxEvent, "id">>;
  audit: {
    loudnorm?: { output_i?: string; output_tp?: string };
    listening_checkpoints_top5?: ListeningCheckpoint[];
  } | null;
}

export interface OpenverseCandidate {
  id: string;
  title: string;
  creator: string;
  duration_sec: number;
  url: string;
  foreign_landing_url: string;
  tags: string[];
}

export interface TasteLogEntry {
  timestamp: string;
  segmentId: string;
  atMs: number;
  action: "swap" | "delete" | "add" | "gain";
  fromSfxId?: string;
  toSfxId?: string;
  gainDb?: number;
}
