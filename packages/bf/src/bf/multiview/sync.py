"""Audio sync across cameras: a log-mel NCC lag scan behind an overlap gate.

Two phones record the same room, so the shared audio is the clock. The score
of a lag `d` is the median per-window NCC of log-mel features, pairing
`A[t] <-> B[t-d]` (`d > 0`: B started later). A lag is only scored when the
overlap is at least `MIN_OVERLAP_S`, because a few seconds of overlap can
correlate by chance: on this footage a 4.1 s overlap scored 0.76 while every
true candidate scored below 0.74. A self-similar track still yields a family
of near-equal lags, so the caller must treat sync as a gate with an owner
check, never as a single winning number.
"""

from __future__ import annotations

import wave

import numpy as np
from scipy.fft import rfftfreq
from scipy.signal import stft

FPS = 100  # mel frames per second
MIN_OVERLAP_S = 60.0


def load_wav(path) -> tuple[np.ndarray, int]:
    """16-bit PCM wav -> (mono float64 in [-1, 1], sample rate)."""
    with wave.open(str(path)) as w:
        fs = w.getframerate()
        channels = w.getnchannels()
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16)
    x = x.astype(np.float64) / 32768.0
    return (x.reshape(-1, channels).mean(axis=1) if channels > 1 else x), fs


def mel_filterbank(fs, n_fft, n_mels=40, fmin=100.0, fmax=6000.0) -> np.ndarray:
    """Triangular mel filters, `n_mels x (n_fft/2 + 1)`."""
    freqs = rfftfreq(n_fft, 1 / fs)
    hz2mel = lambda f: 2595 * np.log10(1 + f / 700)  # noqa: E731
    mel2hz = lambda m: 700 * (10 ** (m / 2595) - 1)  # noqa: E731
    centers = mel2hz(np.linspace(hz2mel(fmin), hz2mel(fmax), n_mels + 2))
    fb = np.zeros((n_mels, len(freqs)))
    for i in range(n_mels):
        lo, c, hi = centers[i], centers[i + 1], centers[i + 2]
        fb[i] = np.clip(np.minimum((freqs - lo) / (c - lo), (hi - freqs) / (hi - c)), 0, None)
    return fb


def logmel(x, fs, fps=FPS) -> np.ndarray:
    """Log-mel spectrogram, mean-removed per band so level does not matter."""
    hop = fs // fps
    _, _, Z = stft(x, fs, nperseg=2 * hop, noverlap=hop)
    M = np.log1p(20 * np.abs(Z).T @ mel_filterbank(fs, 2 * hop).T)
    return M - M.mean(axis=0, keepdims=True)


def _pair(A, B, d):
    """The overlapping slices at lag d, pairing A[t] <-> B[t-d]."""
    if d >= 0:
        a, b = A[d:], B[: len(A) - d]
    else:
        a, b = A[: len(A) + d], B[-d:]
    n = min(len(a), len(b))
    return a[:n], b[:n], n


def windowed_ncc(A, B, d, window=15 * FPS, min_overlap_s=MIN_OVERLAP_S):
    """Median per-window NCC at lag d; None below the overlap gate."""
    a, b, n = _pair(A, B, d)
    if n < min_overlap_s * FPS or n < window:
        return None
    num = (a * b).sum(axis=1)
    den = np.linalg.norm(a, axis=1) * np.linalg.norm(b, axis=1) + 1e-12
    s = num / den
    nw = n // window
    s = s[: nw * window].reshape(nw, window)
    return float(np.median(np.median(s, axis=1)))


def lag_scan(A, B, step_s=0.1, top=6, suppress_s=5.0):
    """Top `(score, lag_s)` candidates, best first, peaks `suppress_s` apart."""
    step = max(1, int(step_s * FPS))
    scored = []
    for d in range(-(len(B) - 1), len(A), step):
        s = windowed_ncc(A, B, d)
        if s is not None:
            scored.append((s, d / FPS))
    scored.sort(reverse=True)
    out = []
    for s, lag in scored:
        if all(abs(lag - o) > suppress_s for _, o in out):
            out.append((s, lag))
        if len(out) == top:
            break
    return out


def profile(A, B, lag_s, window_s=15.0) -> dict | None:
    """Per-window NCC at one lag: an alias averages out, a true lag holds.

    A true pairing keeps most windows positive; an alias can still have a
    high median but carries a negative tail, so p10 and min are the fields
    the owner's-ear decision reads.
    """
    d = int(round(lag_s * FPS))
    a, b, n = _pair(A, B, d)
    w = int(window_s * FPS)
    if n < w:
        return None
    scores = []
    for s in range(0, n - w, w // 2):
        u, v = a[s : s + w], b[s : s + w]
        nz = np.linalg.norm(u, axis=1) * np.linalg.norm(v, axis=1) + 1e-12
        scores.append(float(np.median((u * v).sum(axis=1) / nz)))
    scores = np.array(scores)
    return {
        "lag": lag_s,
        "windows": len(scores),
        "median": float(np.median(scores)),
        "p10": float(np.percentile(scores, 10)),
        "min": float(scores.min()),
        "frac_pos": float((scores > 0.1).mean()),
    }


def write_mix(path_a, path_b, lag_s, out) -> None:
    """Stereo listening mix (L = A, R = shifted B) for the owner's ear."""
    x, fs = load_wav(path_a)
    y, fs_b = load_wav(path_b)
    if fs != fs_b:
        raise ValueError(f"sample rates differ ({fs} vs {fs_b}); resample first")
    d = int(round(lag_s * fs))
    a0, b0 = (0, d) if d >= 0 else (-d, 0)
    total = max(len(x) + a0, len(y) + b0)
    mix = np.zeros((total, 2))
    mix[a0 : a0 + len(x), 0] = x
    mix[b0 : b0 + len(y), 1] = y
    mix -= mix.mean(axis=0)
    mix = (mix / np.abs(mix).max() * 0.7 * 32767).astype(np.int16)
    with wave.open(str(out), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(fs)
        w.writeframes(mix.tobytes())


__all__ = [
    "FPS",
    "MIN_OVERLAP_S",
    "lag_scan",
    "load_wav",
    "logmel",
    "mel_filterbank",
    "profile",
    "windowed_ncc",
    "write_mix",
]
