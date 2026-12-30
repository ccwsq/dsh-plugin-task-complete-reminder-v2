#!/usr/bin/env python3
"""Synthesize an original whip whoosh + crack sound effect.

No recording or third-party sample is used. The output is a 44.1 kHz stereo
WAV; encode it to MP3 with ffmpeg after running this script.
"""
from __future__ import annotations

import argparse
import math
import pathlib
import wave

import numpy as np

SR = 44100
TAU = 2.0 * math.pi


def svf_bandpass(signal: np.ndarray, center_fn, q: float = 1.4) -> np.ndarray:
    """Chamberlin state-variable band-pass with a time-varying centre frequency."""
    low = 0.0
    band = 0.0
    out = np.empty(len(signal), dtype=np.float64)
    damp = 1.0 / q
    for index, sample in enumerate(signal):
        f = 2.0 * math.sin(math.pi * center_fn(index) / SR)
        low += f * band
        high = sample - low - damp * band
        band += f * high
        out[index] = band
    return out


def fade(mono: np.ndarray, attack: float, release: float) -> np.ndarray:
    out = mono.copy()
    a = max(1, int(attack * SR))
    r = max(1, int(release * SR))
    out[: min(a, len(out))] *= np.linspace(0.0, 1.0, min(a, len(out)), endpoint=False)
    out[-min(r, len(out)) :] *= np.linspace(1.0, 0.0, min(r, len(out)))
    return out


def make_whip() -> np.ndarray:
    rng = np.random.default_rng(20261230)
    duration = 0.82
    n = int(duration * SR)
    t = np.arange(n) / SR
    left = np.zeros(n)
    right = np.zeros(n)

    # 1) Air whoosh leading into the crack (two slightly different stereo takes).
    whoosh_len = int(0.31 * SR)
    for channel, center_hi, seed_shift in ((left, 3600.0, 0.0), (right, 4100.0, 17.0)):
        noise = rng.standard_normal(whoosh_len)
        sweep = lambda i, hi=center_hi: 520.0 + (hi - 520.0) * ((i / whoosh_len) ** 1.7) + seed_shift
        body = svf_bandpass(noise, sweep, q=1.25)
        tw = np.arange(whoosh_len) / SR
        env = np.sin(np.minimum(tw / 0.29, 1.0) * math.pi / 2.0) ** 2.1
        env *= np.exp(-np.maximum(tw - 0.275, 0.0) / 0.018)
        channel[:whoosh_len] += body * env * 0.62

    # 2) Sharp leather crack: broadband snap + brief high ring + low thump.
    crack_start = 0.292
    crack_i = int(crack_start * SR)
    for channel, sign, seed in ((left, 1.0, 101), (right, 0.94, 202)):
        local = np.random.default_rng(seed)
        cn = int(0.17 * SR)
        tc = np.arange(cn) / SR
        snap = local.standard_normal(cn) * (np.exp(-tc / 0.010) * 0.95 + np.exp(-tc / 0.055) * 0.23)
        # Bright transient and raspy high band.
        crack_high = svf_bandpass(local.standard_normal(cn), lambda i: 4300.0 + sign * 150.0, q=0.8)
        crack_high *= np.exp(-tc / 0.024)
        thump = np.sin(TAU * (82.0 * tc + 95.0 * (1 - np.exp(-tc / 0.038)) * 0.038)) * np.exp(-tc / 0.085)
        body = (snap * 0.55 + crack_high * 0.42 + thump * 0.72) * sign
        end = min(n, crack_i + cn)
        channel[crack_i:end] += body[: end - crack_i]
        # Secondary short leather flap just after the main snap.
        flap_i = int((crack_start + 0.085) * SR)
        fn = int(0.075 * SR)
        tf = np.arange(fn) / SR
        flap = local.standard_normal(fn) * np.exp(-tf / 0.016) * 0.22
        flap = svf_bandpass(flap, lambda i: 2100.0, q=0.7) * np.exp(-tf / 0.022)
        end2 = min(n, flap_i + fn)
        channel[flap_i:end2] += flap[: end2 - flap_i] * sign

    # 3) Tiny room reflections for air after the crack.
    wet = np.stack([left, right], axis=1)
    out = wet.copy()
    for delay, gain, cross in ((0.061, 0.18, 0.4), (0.113, 0.12, 0.55), (0.181, 0.075, 0.65), (0.263, 0.045, 0.7)):
        d = int(delay * SR)
        src = wet[:-d]
        out[d:, 0] += gain * ((1 - cross) * src[:, 0] + cross * src[:, 1])
        out[d:, 1] += gain * ((1 - cross) * src[:, 1] + cross * src[:, 0])

    # Fade edges, gently remove DC, normalize, and apply a soft tanh limiter.
    out[: int(0.004 * SR)] *= np.linspace(0.0, 1.0, int(0.004 * SR))[:, None]
    out[-int(0.06 * SR):] *= np.linspace(1.0, 0.0, int(0.06 * SR))[:, None]
    out -= np.mean(out, axis=0, keepdims=True)
    peak = float(np.max(np.abs(out)))
    if peak > 0:
        out = np.tanh(out / peak * 1.3) / np.tanh(1.3)
    peak = float(np.max(np.abs(out)))
    if peak > 0:
        out *= 0.94 / peak
    return out


def write_wav(path: pathlib.Path, stereo: np.ndarray) -> None:
    pcm = np.clip(np.round(stereo * 32767.0), -32768, 32767).astype(np.int16)
    with wave.open(str(path), "wb") as handle:
        handle.setnchannels(2)
        handle.setsampwidth(2)
        handle.setframerate(SR)
        handle.writeframes(pcm.tobytes())


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("out", type=pathlib.Path)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    audio = make_whip()
    target = args.out / "whip-crack.wav"
    write_wav(target, audio)
    rms = float(np.sqrt(np.mean(audio ** 2)))
    print(f"wrote {target} duration={len(audio) / SR:.2f}s rms={20 * math.log10(max(rms, 1e-9)):.1f}dB peak={float(np.max(np.abs(audio))):.3f}")


if __name__ == "__main__":
    main()
