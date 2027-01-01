import type { SfxCatalogItem, SfxEvent } from "./types";

/**
 * Zero-latency Web Audio API engine for instant narration + peak-aligned SFX playback
 * and single-click sound auditioning without waiting for FFmpeg.
 */
export class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private narrationBuffer: AudioBuffer | null = null;
  private sfxBuffers = new Map<string, AudioBuffer>();
  private activeNodes: AudioNode[] = [];
  private auditionNode: AudioBufferSourceNode | null = null;

  private async ensureCtx(): Promise<AudioContext> {
    if (!this.ctx) {
      this.ctx = new AudioContext();
    }
    if (this.ctx.state === "suspended") {
      await this.ctx.resume();
    }
    return this.ctx;
  }

  async loadNarration(url: string): Promise<Float32Array> {
    const ctx = await this.ensureCtx();
    const res = await fetch(url);
    const arr = await res.arrayBuffer();
    this.narrationBuffer = await ctx.decodeAudioData(arr);
    return this.narrationBuffer.getChannelData(0);
  }

  async loadSfx(item: SfxCatalogItem): Promise<AudioBuffer> {
    const cached = this.sfxBuffers.get(item.sfx_id);
    if (cached) return cached;
    const ctx = await this.ensureCtx();
    const res = await fetch(`/api/sfx/${encodeURIComponent(item.path).replace(/%2F/g, "/")}`);
    if (!res.ok) throw new Error(`Failed to load SFX ${item.sfx_id}: HTTP ${res.status}`);
    const arr = await res.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arr);
    this.sfxBuffers.set(item.sfx_id, decoded);
    return decoded;
  }

  async audition(item: SfxCatalogItem, gainDb = 0): Promise<void> {
    const ctx = await this.ensureCtx();
    if (this.auditionNode) {
      try {
        this.auditionNode.stop();
      } catch {
        // already stopped
      }
    }
    const buf = await this.loadSfx(item);
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = buf;
    gain.gain.value = Math.min(1.5, Math.pow(10, gainDb / 20));
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start(0);
    this.auditionNode = src;
  }

  stop(): void {
    for (const node of this.activeNodes) {
      try {
        if ("stop" in node && typeof (node as AudioBufferSourceNode).stop === "function") {
          (node as AudioBufferSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // ignore stopped nodes
      }
    }
    this.activeNodes = [];
  }

  async playFrom(
    startSec: number,
    events: SfxEvent[],
    catalogMap: Map<string, SfxCatalogItem>,
    opts: {
      muteVo: boolean;
      muteSfx: boolean;
      mutedGroups?: Set<string>;
      soloGroups?: Set<string>;
    },
  ): Promise<void> {
    this.stop();
    const ctx = await this.ensureCtx();
    const now = ctx.currentTime + 0.03;

    // Preload any needed SFX buffers in parallel
    await Promise.all(
      events.map(async (ev) => {
        const item = catalogMap.get(ev.sfx_id);
        if (item) {
          try {
            await this.loadSfx(item);
          } catch {
            // ignore missing single clip
          }
        }
      }),
    );

    if (!opts.muteVo && this.narrationBuffer && startSec < this.narrationBuffer.duration) {
      const voSrc = ctx.createBufferSource();
      const voGain = ctx.createGain();
      voSrc.buffer = this.narrationBuffer;
      voGain.gain.value = 1.0;
      voSrc.connect(voGain);
      voGain.connect(ctx.destination);
      voSrc.start(now, Math.max(0, startSec));
      this.activeNodes.push(voSrc, voGain);
    }

    if (!opts.muteSfx) {
      const hasSolo = Boolean(opts.soloGroups && opts.soloGroups.size > 0);
      for (const ev of events) {
        const item = catalogMap.get(ev.sfx_id);
        const buf = this.sfxBuffers.get(ev.sfx_id);
        if (!item || !buf) continue;

        const grp = item.narrative_category || item.category;
        if (hasSolo && !opts.soloGroups!.has(grp)) continue;
        if (!hasSolo && opts.mutedGroups?.has(grp)) continue;

        const peakShift = ev.align_to_peak ? item.peak_offset_ms : 0;
        const absSec = Math.max(0, (ev.at_ms - peakShift) / 1000);
        const endSec = absSec + buf.duration;
        if (endSec <= startSec) continue;

        const src = ctx.createBufferSource();
        const gain = ctx.createGain();
        src.buffer = buf;
        gain.gain.value = Math.min(1.8, Math.pow(10, (ev.gain_db + 3) / 20));
        src.connect(gain);
        gain.connect(ctx.destination);

        if (absSec >= startSec) {
          src.start(now + (absSec - startSec));
        } else {
          src.start(now, startSec - absSec);
        }
        this.activeNodes.push(src, gain);
      }
    }
  }
}
