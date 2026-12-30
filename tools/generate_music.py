#!/usr/bin/env python3
"""Synthesize the three original built-in reminder melodies shipped with the plugin.

The tunes are generated from scratch with additive synthesis; no samples or
third-party recordings are used. Run with Python + numpy, then encode the WAV
files to MP3 with ffmpeg (see tools/build_music.ps1).
"""
from __future__ import annotations

import argparse
import math
import pathlib
import wave

import numpy as np

SR = 44100
TAU = 2.0 * math.pi


def midi(note: int) -> float:
    return 440.0 * (2.0 ** ((note - 69) / 12.0))


def pan(mono: np.ndarray, position: float = 0.0) -> np.ndarray:
    """Constant-power pan; position is -1 (left) .. 0 (center) .. 1 (right)."""
    angle = (max(-1.0, min(1.0, position)) + 1.0) * math.pi / 4.0
    return np.stack([mono * math.cos(angle), mono * math.sin(angle)], axis=1)


def add_at(buffer: np.ndarray, start_sec: float, wave_data: np.ndarray) -> None:
    start = max(0, int(round(start_sec * SR)))
    if start >= len(buffer):
        return
    end = min(len(buffer), start + len(wave_data))
    buffer[start:end] += wave_data[: end - start]


def fade_edges(mono: np.ndarray, attack: float = 0.003, release: float = 0.03) -> np.ndarray:
    a = max(1, int(attack * SR))
    r = max(1, int(release * SR))
    out = mono.copy()
    out[: min(a, len(out))] *= np.linspace(0.0, 1.0, min(a, len(out)), endpoint=False)
    out[-min(r, len(out)) :] *= np.linspace(1.0, 0.0, min(r, len(out)))
    return out


def bell(freq: float, duration: float, gain: float = 1.0, brightness: float = 1.0) -> np.ndarray:
    """Glass/bell-like additive tone with inharmonic upper partials."""
    n = int(duration * SR)
    t = np.arange(n) / SR
    partials = [(1.0, 1.0, 1.35), (2.0, 0.36, 0.85), (2.76, 0.20 * brightness, 0.55),
                (4.07, 0.12 * brightness, 0.38), (5.43, 0.07 * brightness, 0.26)]
    mono = np.zeros(n)
    for ratio, amp, decay in partials:
        f = freq * ratio
        if f >= SR / 2:
            continue
        mono += amp * np.sin(TAU * f * t) * np.exp(-t / decay)
    attack = np.minimum(t / 0.006, 1.0)
    return fade_edges(mono * attack * gain, 0.001, 0.06)


def celesta(freq: float, duration: float, gain: float = 1.0) -> np.ndarray:
    """Soft music-box tone (fundamental + a warm fifth and a faint octave)."""
    n = int(duration * SR)
    t = np.arange(n) / SR
    mono = (
        1.00 * np.sin(TAU * freq * t) * np.exp(-t / 1.1)
        + 0.20 * np.sin(TAU * freq * 2.0 * t) * np.exp(-t / 0.45)
        + 0.07 * np.sin(TAU * freq * 3.0 * t) * np.exp(-t / 0.25)
        + 0.12 * np.sin(TAU * freq * 1.5 * t) * np.exp(-t / 0.6)
    )
    attack = np.minimum(t / 0.008, 1.0)
    return fade_edges(mono * attack * gain, 0.001, 0.08)


def pad(freqs, duration: float, gain: float = 0.3, attack: float = 0.6, release: float = 1.2) -> np.ndarray:
    """Warm stereo pad made from slowly detuned additive voices."""
    n = int(duration * SR)
    t = np.arange(n) / SR
    left = np.zeros(n)
    right = np.zeros(n)
    for index, f in enumerate(freqs):
        for voice, detune in enumerate((-0.0045, 0.0, 0.0042)):
            ff = f * (1.0 + detune)
            phase = index * 0.7 + voice * 0.9
            lfo = 1.0 + 0.06 * np.sin(TAU * (0.18 + index * 0.03) * t + phase)
            wave_a = np.sin(TAU * ff * t + phase) + 0.23 * np.sin(TAU * 2 * ff * t + phase * 0.6) + 0.08 * np.sin(TAU * 3 * ff * t)
            panned = pan(wave_a * lfo, (-0.55, 0.0, 0.55)[voice]) / len(freqs)
            left += panned[:, 0]
            right += panned[:, 1]
    mono_env = np.ones(n)
    a = min(n, int(attack * SR))
    r = min(n, int(release * SR))
    mono_env[:a] = np.sin(np.linspace(0.0, math.pi / 2.0, a)) ** 2
    mono_env[-r:] *= np.cos(np.linspace(0.0, math.pi / 2.0, r)) ** 2
    stereo = np.stack([left, right], axis=1) * mono_env[:, None] * gain
    return stereo


def pluck_bass(freq: float, duration: float, gain: float = 0.26) -> np.ndarray:
    n = int(duration * SR)
    t = np.arange(n) / SR
    mono = np.sin(TAU * freq * t) + 0.18 * np.sin(TAU * 2 * freq * t)
    env = np.minimum(t / 0.012, 1.0) * np.exp(-t / 0.55)
    return pan(fade_edges(mono * env * gain, 0.001, 0.08), 0.0)


def brass(freq: float, duration: float, gain: float = 0.22) -> np.ndarray:
    n = int(duration * SR)
    t = np.arange(n) / SR
    vibrato = 1.0 + 0.003 * np.sin(TAU * 5.2 * t)
    phase = TAU * freq * np.cumsum(vibrato) / SR
    mono = np.zeros(n)
    for h in range(1, 9):
        if freq * h >= SR / 2:
            break
        mono += (1.0 / (h ** 1.28)) * np.sin(h * phase)
    env = np.minimum(t / 0.035, 1.0) * (0.72 + 0.28 * np.exp(-t / 0.45))
    release = np.minimum((duration - t) / 0.14, 1.0)
    return pan(fade_edges(mono * env * np.clip(release, 0.0, 1.0) * gain, 0.005, 0.06), 0.12)


def soft_kick(duration: float = 0.24, gain: float = 0.24) -> np.ndarray:
    n = int(duration * SR)
    t = np.arange(n) / SR
    freq = 52.0 + 72.0 * np.exp(-t / 0.035)
    phase = TAU * np.cumsum(freq) / SR
    mono = np.sin(phase) * np.exp(-t / 0.07) * np.minimum(t / 0.003, 1.0)
    return pan(fade_edges(mono * gain, 0.001, 0.03), 0.0)


def add_reverb(stereo: np.ndarray, mix: float = 0.22) -> np.ndarray:
    """Small, airy room using a handful of cross-fed delay taps."""
    out = stereo.copy()
    dry = stereo.copy()
    for delay, gain, cross in (
        (0.083, 0.34, 0.35), (0.157, 0.27, 0.45), (0.241, 0.20, 0.55),
        (0.349, 0.14, 0.60), (0.487, 0.09, 0.65), (0.641, 0.055, 0.70),
    ):
        d = int(delay * SR)
        if d >= len(dry):
            continue
        wet = dry[:-d]
        out[d:, 0] += gain * mix * ((1.0 - cross) * wet[:, 0] + cross * wet[:, 1])
        out[d:, 1] += gain * mix * ((1.0 - cross) * wet[:, 1] + cross * wet[:, 0])
    return out


def finalize(stereo: np.ndarray, peak: float = 0.9) -> np.ndarray:
    # Gentle high-pass-ish DC removal and a soft clip before peak normalization.
    stereo = stereo - np.mean(stereo, axis=0, keepdims=True)
    stereo = np.tanh(stereo * 1.05) / 1.05
    m = float(np.max(np.abs(stereo)))
    if m > 0:
        stereo *= peak / m
    fade = int(0.04 * SR)
    stereo[:fade] *= np.linspace(0.0, 1.0, fade)[:, None]
    stereo[-fade:] *= np.linspace(1.0, 0.0, fade)[:, None]
    return stereo


def make_aurora() -> np.ndarray:
    """8 seconds, C major: bright chimes over a soft sunrise pad (90 BPM)."""
    total = 8.6
    buf = np.zeros((int(total * SR), 2))
    chords = [
        (0.0, 2.0, [midi(48), midi(55), midi(60), midi(64), midi(67)]),  # Cmaj
        (2.0, 4.0, [midi(41), midi(53), midi(57), midi(60), midi(64)]),  # Fmaj7
        (4.0, 6.0, [midi(45), midi(52), midi(57), midi(60), midi(64)]),  # Am7
        (6.0, 8.2, [midi(43), midi(50), midi(55), midi(59), midi(62)]),  # G
    ]
    for start, end, notes in chords:
        add_at(buf, start, pad(notes, end - start + 0.45, gain=0.26, attack=0.55, release=1.1))
    for start, note in [(0.0, 36), (2.0, 41), (4.0, 45), (6.0, 43)]:
        add_at(buf, start, pluck_bass(midi(note), 1.9, gain=0.22))
    melody = [
        (0.10, 72, 0.92), (0.55, 76, 0.78), (1.00, 79, 0.85), (1.45, 84, 1.00),
        (2.00, 83, 0.76), (2.45, 81, 0.70), (2.90, 79, 0.72), (3.35, 76, 0.64),
        (4.00, 81, 0.80), (4.45, 84, 0.85), (4.90, 88, 0.95), (5.35, 86, 0.72),
        (6.00, 83, 0.82), (6.45, 86, 0.78), (6.90, 91, 1.00), (7.35, 86, 0.58),
    ]
    for i, (start, note, gain) in enumerate(melody):
        add_at(buf, start, pan(bell(midi(note), 2.1, gain=0.27 * gain, brightness=0.95), 0.22 if i % 2 else -0.22))
        # A quiet octave-below echo adds warmth without muddying the melody.
        if i % 4 == 0:
            add_at(buf, start + 0.06, pan(bell(midi(note - 12), 2.4, gain=0.12 * gain), 0.0))
    add_at(buf, 7.82, pan(bell(midi(84), 2.5, gain=0.22, brightness=0.8), 0.0))
    return finalize(add_reverb(buf, 0.26))


def make_starlight() -> np.ndarray:
    """9 seconds, F major: a slow celesta lullaby floating over wide pads (72 BPM)."""
    total = 9.6
    buf = np.zeros((int(total * SR), 2))
    chords = [
        (0.0, 3.0, [midi(41), midi(48), midi(53), midi(57), midi(60), midi(64)]),   # Fmaj9
        (3.0, 6.0, [midi(38), midi(45), midi(50), midi(53), midi(57), midi(60)]),  # Dm9-ish
        (6.0, 9.3, [midi(46), midi(53), midi(57), midi(60), midi(62), midi(65)]),  # Bbmaj7
    ]
    for start, end, notes in chords:
        add_at(buf, start, pad(notes, end - start + 0.6, gain=0.23, attack=0.95, release=1.5))
    add_at(buf, 0.0, pluck_bass(midi(29), 2.8, gain=0.14))
    add_at(buf, 3.0, pluck_bass(midi(38), 2.8, gain=0.14))
    add_at(buf, 6.0, pluck_bass(midi(34), 3.1, gain=0.14))
    melody = [
        (0.35, 77, 0.85), (0.92, 81, 0.78), (1.49, 84, 0.82), (2.06, 88, 0.95),
        (2.68, 86, 0.70), (3.25, 84, 0.68), (3.82, 81, 0.66), (4.39, 77, 0.62),
        (4.96, 81, 0.76), (5.53, 86, 0.86), (6.10, 89, 0.94), (6.67, 88, 0.72),
        (7.24, 84, 0.75), (7.81, 81, 0.66), (8.38, 77, 0.75), (8.90, 84, 0.45),
    ]
    for i, (start, note, gain) in enumerate(melody):
        add_at(buf, start, pan(celesta(midi(note), 2.4, gain=0.26 * gain), 0.25 if i % 2 else -0.25))
        if i in (0, 4, 8, 12):
            add_at(buf, start + 0.09, pan(celesta(midi(note - 12), 2.8, gain=0.10), 0.0))
    add_at(buf, 8.92, pan(celesta(midi(89), 1.8, gain=0.12), 0.0))
    return finalize(add_reverb(buf, 0.32))


def make_victory() -> np.ndarray:
    """5.6 seconds, G major: a light, upbeat fanfare for quick wins (120 BPM)."""
    total = 5.8
    buf = np.zeros((int(total * SR), 2))
    chords = [
        (0.0, 1.55, [midi(43), midi(50), midi(55), midi(59), midi(62)]),   # G
        (1.55, 2.75, [midi(48), midi(52), midi(55), midi(60), midi(64)]),  # C
        (2.75, 3.95, [midi(50), midi(54), midi(57), midi(62), midi(66)]),  # D
        (3.95, 5.45, [midi(43), midi(50), midi(55), midi(59), midi(62), midi(67)]),  # G
    ]
    for start, end, notes in chords:
        add_at(buf, start, pad(notes, end - start + 0.35, gain=0.19, attack=0.16, release=0.55))
    fanfare = [
        (0.08, 74, 0.75), (0.30, 79, 0.88), (0.52, 83, 0.96), (0.74, 86, 1.00),
        (1.08, 83, 0.72), (1.30, 79, 0.72),
        (1.62, 84, 0.88), (1.84, 88, 0.98), (2.06, 91, 0.86),
        (2.82, 86, 0.82), (3.04, 90, 0.95), (3.26, 93, 0.86),
        (4.02, 79, 0.86), (4.24, 83, 0.92), (4.46, 86, 1.00), (4.68, 91, 0.95),
    ]
    for start, note, gain in fanfare:
        add_at(buf, start, brass(midi(note), 0.72, gain=0.15 * gain))
        add_at(buf, start, pan(bell(midi(note + 12), 1.1, gain=0.12 * gain, brightness=1.15), 0.28))
    for beat in range(11):
        t = beat * 0.5
        if t < 5.0:
            add_at(buf, t, soft_kick(0.24, gain=0.14 if beat % 2 == 0 else 0.07))
    add_at(buf, 5.02, pan(bell(midi(91), 1.9, gain=0.32, brightness=1.1), 0.0))
    add_at(buf, 5.02, pan(bell(midi(86), 1.9, gain=0.20, brightness=0.95), 0.0))
    add_at(buf, 0.0, pluck_bass(midi(43), 1.45, gain=0.18))
    add_at(buf, 1.55, pluck_bass(midi(36), 1.15, gain=0.18))
    add_at(buf, 2.75, pluck_bass(midi(38), 1.15, gain=0.18))
    add_at(buf, 3.95, pluck_bass(midi(43), 1.35, gain=0.20))
    return finalize(add_reverb(buf, 0.20))


TRACKS = {"aurora": make_aurora, "starlight": make_starlight, "victory": make_victory}


def write_wav(path: pathlib.Path, stereo: np.ndarray) -> None:
    pcm = np.clip(np.round(stereo * 32767.0), -32768, 32767).astype(np.int16)
    with wave.open(str(path), "wb") as handle:
        handle.setnchannels(2)
        handle.setsampwidth(2)
        handle.setframerate(SR)
        handle.writeframes(pcm.tobytes())


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("out", type=pathlib.Path, help="directory for the generated WAV files")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    for name, maker in TRACKS.items():
        audio = maker()
        target = args.out / f"{name}.wav"
        write_wav(target, audio)
        print(f"wrote {target}  duration={len(audio) / SR:.2f}s  peak={float(np.max(np.abs(audio))):.3f}")


if __name__ == "__main__":
    main()
