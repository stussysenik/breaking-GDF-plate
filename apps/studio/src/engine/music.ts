// Music is rehearsal context, never part of the exported motion: the track
// stays on this machine and the record stays pure animation interchange.
// These are the pure parts of legacy's music block: tempo and phase from the
// onset flux, the beat grid in frames, and snapping to it.

export type Tempo = { bpm: number; phase: number };

// Energy per 10 ms hop, positive difference, autocorrelation over 70-180 bpm
// picks the beat period, then the strongest comb phase places the first beat.
export function detectTempo(samples: Float32Array, sampleRate: number): Tempo | null {
  const hop = Math.max(32, Math.round(sampleRate / 100));
  const env: number[] = [];
  for (let i = 0; i + hop <= samples.length; i += hop) {
    let e = 0;
    for (let k = i; k < i + hop; k++) e += samples[k] * samples[k];
    env.push(e);
  }
  const flux = env.map((v, i) => Math.max(0, v - (env[i - 1] || 0)));
  const rate = sampleRate / hop;
  const lagMin = Math.floor((60 * rate) / 180);
  const lagMax = Math.ceil((60 * rate) / 70);
  if (lagMax <= lagMin || flux.length < lagMax * 2) return null;
  const ac = new Float64Array(lagMax + 1);
  for (let lag = lagMin; lag <= lagMax; lag++) {
    let s = 0;
    for (let i = 0; i + lag < flux.length; i++) s += flux[i] * flux[i + lag];
    ac[lag] = s;
  }
  let bestLag = lagMin;
  for (let lag = lagMin; lag <= lagMax; lag++) if (ac[lag] > ac[bestLag]) bestLag = lag;
  if (!(ac[bestLag] > 0)) return null;
  let phase = 0;
  let score = -1;
  for (let ph = 0; ph < bestLag; ph++) {
    let s = 0;
    for (let k = ph; k < flux.length; k += bestLag) s += flux[k];
    if (s > score) { score = s; phase = ph; }
  }
  return { bpm: (60 * rate) / bestLag, phase: phase / rate };
}

// Every loop of the track restarts at its first beat, so the grid a timeline
// draws and the grid snapping targets are one function.
export function beatFrames(bpm: number, phase: number, trackDur: number, frames: number, fps: number): number[] {
  if (!(bpm > 0) || !(trackDur > 0) || !(fps > 0) || frames <= 0) return [];
  const span = frames / fps;
  const step = 60 / bpm;
  const out: number[] = [];
  for (let base = 0; base < span; base += trackDur) {
    for (let t = base + phase; t < Math.min(span, base + trackDur); t += step) out.push(Math.round(t * fps));
  }
  return [...new Set(out)].filter((f) => f >= 0 && f < frames).sort((a, b) => a - b);
}

export function snapFrame(f: number, beats: number[] | null): number {
  if (!beats?.length) return f;
  let best = f;
  let bd = Infinity;
  for (const b of beats) {
    const d = Math.abs(b - f);
    if (d < bd) { bd = d; best = b; }
  }
  return best;
}

// Min/max per column, legacy's waveform: one column pair per bucket.
export function waveformPeaks(samples: Float32Array, columns = 2048): Float32Array {
  const peaks = new Float32Array(columns * 2);
  const per = samples.length / columns;
  for (let i = 0; i < columns; i++) {
    let lo = 0;
    let hi = 0;
    const a = Math.floor(i * per);
    const b = Math.min(samples.length, Math.floor((i + 1) * per));
    for (let k = a; k < b; k++) {
      const v = samples[k];
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    peaks[i * 2] = lo;
    peaks[i * 2 + 1] = hi;
  }
  return peaks;
}
