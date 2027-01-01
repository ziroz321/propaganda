#!/usr/bin/env python3
"""Cinema-Grade Deterministic DSP SFX Synthesizer for PROPAGANDA.

Generates 10 clean, zero-buzz, band-limited documentary SFX across all 5 stem groups
(tagged `*_dsp_01`) using proper digital signal processing (one-pole/biquad-style IIR
filtering, soft tanh saturation, smooth pitch envelopes, and -1.5 dBFS peak normalization).
"""

from __future__ import annotations

import math
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

REPO_ROOT = Path(__file__).resolve().parents[3]
SFX_DIR = REPO_ROOT / "packages" / "brand-kit" / "assets" / "sfx"
ENRICH_SCRIPT = Path(__file__).resolve().parent / "enrich_sfx_catalog.py"
SR = 48000
TARGET_PEAK = 10.0 ** (-1.5 / 20.0)


def lowpass_1pole(x: np.ndarray, cutoff_hz: float | np.ndarray, sr: int = SR) -> np.ndarray:
    """Clean time-varying 1-pole IIR low-pass filter (zero ringing)."""
    y = np.zeros_like(x, dtype=np.float64)
    if np.ndim(cutoff_hz) == 0:
        rc = 1.0 / (2.0 * math.pi * max(20.0, float(cutoff_hz)))
        dt = 1.0 / sr
        a = dt / (rc + dt)
        acc = 0.0
        for i in range(len(x)):
            acc += a * (x[i] - acc)
            y[i] = acc
        return y
    dt = 1.0 / sr
    acc = 0.0
    fc = np.asarray(cutoff_hz, dtype=np.float64)
    for i in range(len(x)):
        rc = 1.0 / (2.0 * math.pi * max(20.0, float(fc[i])))
        a = dt / (rc + dt)
        acc += a * (x[i] - acc)
        y[i] = acc
    return y


def highpass_1pole(x: np.ndarray, cutoff_hz: float, sr: int = SR) -> np.ndarray:
    return x - lowpass_1pole(x, cutoff_hz, sr)


def pink_noise(n: int, rng: np.random.Generator) -> np.ndarray:
    """Voss-McCartney-style smooth pink noise via FFT 1/sqrt(f) shaping."""
    white = rng.normal(0.0, 1.0, n)
    spec = np.fft.rfft(white)
    freqs = np.fft.rfftfreq(n, d=1.0 / SR)
    scale = 1.0 / np.maximum(1.0, np.sqrt(freqs / 40.0))
    scale[0] = 0.0
    shaped = np.fft.irfft(spec * scale, n=n)
    return shaped / (np.max(np.abs(shaped)) + 1e-9)


def write_norm_wav(rel_path: str, sig: np.ndarray) -> None:
    out = SFX_DIR / rel_path
    out.parent.mkdir(parents=True, exist_ok=True)
    # Tiny 5ms fade in/out to guarantee zero DC clicks
    fade_n = min(len(sig) // 8, int(SR * 0.005))
    if fade_n > 1:
        sig = sig.copy()
        sig[:fade_n] *= np.linspace(0.0, 1.0, fade_n)
        sig[-fade_n:] *= np.linspace(1.0, 0.0, fade_n)
    peak = float(np.max(np.abs(sig))) if len(sig) else 0.0
    if peak > 1e-7:
        sig = sig * (TARGET_PEAK / peak)
    pcm = (np.clip(sig, -0.99, 0.99) * 32767.0).astype(np.int16)
    with wave.open(str(out), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())
    print(f"Generated: {rel_path} ({len(sig)/SR:.2f}s)")


def main() -> int:
    rng = np.random.default_rng(20261231)

    # 1. camera/cam_silk_whoosh_dsp_01.wav (0.85s silky low-passed air swoosh)
    dur = 0.85
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.exp(-((t - 0.42) ** 2) / (2 * (0.16 ** 2)))
    n_pink = pink_noise(len(t), rng)
    fc = 180.0 + 1350.0 * env
    sig = lowpass_1pole(highpass_1pole(n_pink, 90.0), fc) * env
    write_norm_wav("camera/cam_silk_whoosh_dsp_01.wav", sig)

    # 2. transitions/trans_cinematic_whoosh_dsp_01.wav (0.70s tight cut whoosh + soft sub body)
    dur = 0.70
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.exp(-((t - 0.34) ** 2) / (2 * (0.105 ** 2)))
    air = lowpass_1pole(highpass_1pole(pink_noise(len(t), rng), 120.0), 260.0 + 2600.0 * env) * env
    sub = np.sin(2 * math.pi * np.cumsum(72.0 - 28.0 * (t / dur)) / SR) * np.exp(-((t - 0.36) ** 2) / (2 * (0.08 ** 2)))
    sig = np.tanh(1.25 * (air * 0.85 + sub * 0.55))
    write_norm_wav("transitions/trans_cinematic_whoosh_dsp_01.wav", sig)

    # 3. transitions/trans_tape_glitch_dsp_01.wav (0.36s clean analog tape/CRT micro-cut)
    dur = 0.36
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    burst = (np.sin(2 * math.pi * 18.0 * t) > 0.15).astype(np.float64)
    env = np.exp(-((t - 0.15) ** 2) / (2 * (0.075 ** 2))) * (0.35 + 0.65 * burst)
    raw = highpass_1pole(lowpass_1pole(pink_noise(len(t), rng), 3400.0), 420.0)
    sig = raw * env
    write_norm_wav("transitions/trans_tape_glitch_dsp_01.wav", sig)

    # 4. ui_evidence/ui_soft_lock_dsp_01.wav (0.18s tactile muted mechanical pin/UI lock)
    dur = 0.18
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    body = np.sin(2 * math.pi * 340.0 * t) * np.exp(-t * 36.0)
    click = np.sin(2 * math.pi * 1650.0 * t) * np.exp(-t * 95.0) * 0.45
    wood = lowpass_1pole(pink_noise(len(t), rng), 1800.0) * np.exp(-t * 80.0) * 0.35
    sig = np.tanh(1.3 * (body + click + wood))
    write_norm_wav("ui_evidence/ui_soft_lock_dsp_01.wav", sig)

    # 5. ui_evidence/ui_marker_sweep_dsp_01.wav (0.65s felt-tip highlighter sweep on paper)
    dur = 0.65
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.minimum(1.0, t / 0.06) * np.minimum(1.0, (dur - t) / 0.14)
    grain = 0.78 + 0.22 * np.sin(2 * math.pi * 11.0 * t)
    felt = highpass_1pole(lowpass_1pole(pink_noise(len(t), rng), 2900.0), 750.0)
    sig = felt * env * grain
    write_norm_wav("ui_evidence/ui_marker_sweep_dsp_01.wav", sig)

    # 6. drama_impact/drama_sub_hit_dsp_01.wav (1.25s deep warm cinema sub-bass impact)
    dur = 1.25
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    t0 = 0.04
    tr = np.maximum(0.0, t - t0)
    gate = np.minimum(1.0, tr / 0.008) * (t >= t0)
    freq = 33.0 + 78.0 * np.exp(-tr * 14.0)
    sub = np.sin(2 * math.pi * np.cumsum(freq) / SR) * np.exp(-tr * 2.8)
    punch = lowpass_1pole(pink_noise(len(t), rng), 320.0) * np.exp(-tr * 28.0) * 0.55
    sig = np.tanh(1.45 * (sub + punch) * gate)
    write_norm_wav("drama_impact/drama_sub_hit_dsp_01.wav", sig)

    # 7. drama_impact/drama_verdict_thud_dsp_01.wav (0.75s heavy documentary dossier/table thud)
    dur = 0.75
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    tr = np.maximum(0.0, t - 0.03)
    gate = np.minimum(1.0, tr / 0.006) * (t >= 0.03)
    freq = 42.0 + 86.0 * np.exp(-tr * 22.0)
    body = np.sin(2 * math.pi * np.cumsum(freq) / SR) * np.exp(-tr * 6.5)
    knock = lowpass_1pole(highpass_1pole(pink_noise(len(t), rng), 110.0), 900.0) * np.exp(-tr * 42.0) * 0.75
    sig = np.tanh(1.5 * (body * 0.85 + knock * 0.65) * gate)
    write_norm_wav("drama_impact/drama_verdict_thud_dsp_01.wav", sig)

    # 8. drama_impact/drama_tension_riser_dsp_01.wav (2.40s smooth cinema tension riser cutting cleanly at 2.25s)
    dur = 2.40
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    rise = np.clip(t / 2.24, 0.0, 1.0)
    tail = np.where(t <= 2.24, rise ** 2.4, np.exp(-(t - 2.24) * 32.0))
    air = lowpass_1pole(highpass_1pole(pink_noise(len(t), rng), 140.0), 220.0 + 3400.0 * (rise ** 2.1))
    sub = np.sin(2 * math.pi * np.cumsum(42.0 + 36.0 * (rise ** 1.8)) / SR)
    sig = np.tanh(1.2 * (air * 0.75 + sub * 0.45) * tail)
    write_norm_wav("drama_impact/drama_tension_riser_dsp_01.wav", sig)

    # 9. ambience_nature/amb_crt_hum_dsp_01.wav (5.0s warm dark studio room tone + gentle analog hum)
    dur = 5.0
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.minimum(1.0, t / 0.35) * np.minimum(1.0, (dur - t) / 0.45)
    room = lowpass_1pole(highpass_1pole(pink_noise(len(t), rng), 45.0), 420.0) * 0.75
    hum = (0.14 * np.sin(2 * math.pi * 60.0 * t) + 0.05 * np.sin(2 * math.pi * 120.0 * t + 0.3))
    sig = (room + hum) * env
    write_norm_wav("ambience_nature/amb_crt_hum_dsp_01.wav", sig)

    # 10. ambience_nature/amb_window_rain_dsp_01.wav (5.0s soft rain wash + gentle window droplets)
    dur = 5.0
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.minimum(1.0, t / 0.35) * np.minimum(1.0, (dur - t) / 0.45)
    wash = highpass_1pole(lowpass_1pole(pink_noise(len(t), rng), 3200.0), 320.0) * 0.48
    drops = np.zeros_like(t)
    for _ in range(95):
        pos = int(rng.integers(int(SR * 0.1), len(t) - int(SR * 0.08)))
        dlen = int(SR * 0.035)
        dt_arr = np.linspace(0, 0.035, dlen, endpoint=False)
        f_drop = float(rng.uniform(900.0, 2600.0))
        amp = float(rng.uniform(0.08, 0.28))
        drops[pos : pos + dlen] += np.sin(2 * math.pi * f_drop * dt_arr) * np.exp(-dt_arr * 140.0) * amp
    sig = (wash + lowpass_1pole(drops, 2400.0)) * env
    write_norm_wav("ambience_nature/amb_window_rain_dsp_01.wav", sig)

    subprocess.run([sys.executable, str(ENRICH_SCRIPT)], check=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
