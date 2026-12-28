// Pure local beat analysis. No network, no dependencies. Audio never leaves memory.
// Deterministic beatmap-1 contract: same samples+params => same result.

const MIN_BPM = 70;
const MAX_BPM = 180;
const CONF_FLOOR = 0.2;

// --- Core DSP ---

function hann(n: number, N: number): number { return 0.5 * (1 - Math.cos((2 * Math.PI * n) / (N - 1))); }

// Spectral flux: 3-band approximation via rectified derivative at multiple scales.
function spectralFlux(samples: Float32Array, sampleRate: number): { flux: number[]; rate: number } {
  const hop = 256;
  const N = 512;
  const flux: number[] = [];
  const prevBands = [0, 0, 0];

  for (let i = 0; i + N <= samples.length; i += hop) {
    let eFast = 0, eMid = 0, eSlow = 0;
    let lp1 = 0, lp2 = 0;
    for (let n = 1; n < N; n++) {
      const v = samples[i + n];
      const d = v - samples[i + n - 1];
      eFast += d * d;
      lp1 = lp1 * 0.9 + v * 0.1;
      lp2 = lp2 * 0.98 + v * 0.02;
      const mid = v - lp1;
      const slow = lp1 - lp2;
      eMid += mid * mid;
      eSlow += slow * slow;
    }
    const bands = [eFast / N, eMid / N, eSlow / N];
    let f = 0;
    for (let b = 0; b < 3; b++) {
      const diff = bands[b] - prevBands[b];
      if (diff > 0) f += diff;
      prevBands[b] = bands[b];
    }
    flux.push(f);
  }

  let max = 0;
  for (const v of flux) if (v > max) max = v;
  if (max > 1e-8) for (let i = 0; i < flux.length; i++) flux[i] /= max;
  else for (let i = 0; i < flux.length; i++) flux[i] = 0;

  return { flux, rate: sampleRate / hop };
}

// Autocorrelation tempo detection with clear-peak guard.
function autocorrTempo(flux: number[], rate: number): { bpm: number; phase: number; confidence: number } | null {
  const lagMin = Math.floor((60 * rate) / MAX_BPM);
  const lagMax = Math.ceil((60 * rate) / MIN_BPM);
  if (lagMax <= lagMin || flux.length < lagMax * 2) return null;

  const scores: number[] = [];
  for (let lag = lagMin; lag <= lagMax; lag++) {
    let s = 0, n = 0;
    for (let i = 0; i + lag < flux.length; i++) { s += flux[i] * flux[i + lag]; n++; }
    scores.push(n ? s / n : 0);
  }

  // Require a distinct peak
  const sorted = [...scores].sort((a, b) => b - a);
  if (sorted[0] - sorted[1] < 0.15 * Math.max(sorted[0], 1e-9)) return null;

  const bestIdx = scores.indexOf(sorted[0]);
  const bestLag = lagMin + bestIdx;
  const best = sorted[0];

  // Parabolic refinement
  const y0 = scores[Math.max(0, bestIdx - 1)];
  const y2 = scores[Math.min(scores.length - 1, bestIdx + 1)];
  const denom = Math.abs(y0 + y2 - 2 * best);
  const delta = denom > 1e-12 ? 0.5 * (y0 - y2) / denom : 0;
  const refinedLag = bestLag + Math.max(-0.5, Math.min(0.5, delta));

  const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
  const confidence = Math.min(1, (best - mean) / (best + 1e-9));

  // Phase by comb
  const period = refinedLag;
  let phase = 0, bestScore = -1;
  const phaseSteps = Math.max(1, Math.round(period));
  for (let ph = 0; ph < phaseSteps; ph++) {
    let s = 0;
    for (let k = ph; k < flux.length; k += period) {
      const i = Math.round(k);
      if (i < flux.length) s += flux[i];
    }
    if (s > bestScore) { bestScore = s; phase = ph; }
  }
  return { bpm: (60 * rate) / refinedLag, phase: phase / rate, confidence };
}

// Beat tracking: walk beat-to-beat, letting the local period follow a tempo
// ramp while flux peaks refine each position.
function trackBeats(flux: number[], rate: number, bpm: number, phase: number, durationSec: number): number[] {
  const periodMin = 60 / MAX_BPM;
  const periodMax = 60 / MIN_BPM;
  let period = 60 / bpm;
  const beats: number[] = [];
  let t = phase;
  let guard = 0;
  while (t < durationSec && guard++ < 4096) {
    const window = period * 0.35;
    const center = Math.round(t * rate);
    let bestI = center, bestV = -1;
    const lo = Math.max(0, Math.round((t - window) * rate));
    const hi = Math.min(flux.length - 1, Math.round((t + window) * rate));
    for (let i = lo; i <= hi; i++) { if (flux[i] > bestV) { bestV = flux[i]; bestI = i; } }
    const refined = bestV > 0.05 ? bestI / rate : t;
    if (refined >= 0 && refined < durationSec) beats.push(refined);
    if (beats.length >= 2) {
      const ibi = beats[beats.length - 1] - beats[beats.length - 2];
      if (ibi > 0) period = Math.max(periodMin, Math.min(periodMax, period * 0.6 + ibi * 0.4));
    }
    t = refined + period;
  }
  return [...new Set(beats.map((x) => Math.round(x * 1000) / 1000))].sort((a, b) => a - b);
}

// Onset-interval tempo estimate for drifting tracks, where global
// autocorrelation smears across the ramp.
function onsetTempo(flux: number[], rate: number): { bpm: number; phase: number; confidence: number } | null {
  const peaks: number[] = [];
  for (let i = 2; i < flux.length - 2; i++) {
    if (flux[i] > 0.25 && flux[i] >= flux[i - 1] && flux[i] >= flux[i + 1] && flux[i] > flux[i - 2] && flux[i] > flux[i + 2]) {
      peaks.push(i / rate);
    }
  }
  if (peaks.length < 6) return null;
  const ibis: number[] = [];
  for (let i = 1; i < peaks.length; i++) {
    const d = peaks[i] - peaks[i - 1];
    if (d >= 0.3 && d <= 0.9) ibis.push(d);
  }
  if (ibis.length < 5) return null;
  ibis.sort((a, b) => a - b);
  const med = ibis[Math.floor(ibis.length / 2)];
  if (!(med > 0)) return null;
  return { bpm: 60 / med, phase: peaks[0], confidence: 0.5 };
}

// Tempo segment detection.
function segmentTempo(beats: number[], overallBpm: number): { fromBeat: number; toBeat: number; bpm: number; confidence: number }[] {
  if (beats.length < 2) return [{ fromBeat: 0, toBeat: beats.length - 1, bpm: overallBpm, confidence: 0.5 }];
  const ibis: number[] = [];
  for (let i = 1; i < beats.length; i++) ibis.push(beats[i] - beats[i - 1]);
  const localBpm = (i: number) => ibis[i] > 0 ? 60 / ibis[i] : overallBpm;
  const segs: any[] = [];
  let start = 0, acc = localBpm(0), count = 1;
  for (let i = 1; i < ibis.length; i++) {
    const b = localBpm(i), mean = acc / count;
    if (Math.abs(b - mean) > 6 && count >= 2) {
      segs.push({ fromBeat: start, toBeat: i, bpm: Math.round(mean * 100) / 100, confidence: Math.min(1, count / 8) });
      start = i; acc = b; count = 1;
    } else { acc += b; count++; }
  }
  segs.push({ fromBeat: start, toBeat: beats.length - 1, bpm: Math.round((acc / count) * 100) / 100, confidence: Math.min(1, count / 8) });
  if (segs.length > 1 && segs[segs.length - 1].toBeat - segs[segs.length - 1].fromBeat < 2) {
    const last = segs.pop()!;
    segs[segs.length - 1].toBeat = last.toBeat;
  }
  return segs;
}

// --- Exported types ---

export type Beat = { t: number; frame: number; beatIndex: number; barIndex: number; beatInBar: number };
export type TempoSegment = { fromBeat: number; toBeat: number; bpm: number; confidence: number };
export type BeatMap = {
  version: "beatmap-1";
  audioHash: string;
  durationSec: number;
  sampleRate: number;
  beatsPerBar: number;
  status: "grid" | "no-regular-beat";
  confidence: number;
  beats: Beat[];
  bars: number[];
  downbeats: number[];
  tempoSegments: TempoSegment[];
};
export type QuantizeResult = { frame: number; snapped: boolean; distance: number; originalFrame: number; targetFrame: number | null };
export type WarpResult =
  | { ok: true; frameMap: (f: number) => number; keys: { frame: number; pose: number[][] }[]; moved: { from: number; to: number }[]; durationFrames: number }
  | { ok: false; reason: string };
export type BeatMarker = {
  id: string; kind: "t-pose" | "joint-pose"; beatIndex: number; joints: string[];
  pose: number[][];
  resolvedFrame: number | null; stale: boolean; reason?: string;
};

// --- Exported functions ---

// Analyze audio and produce a beat map.
export function analyzeBeatMap(
  samples: Float32Array,
  sampleRate: number,
  audioHash: string,
  opts: { beatsPerBar?: number; fps?: number; durationSec?: number } = {},
): BeatMap {
  const beatsPerBar = opts.beatsPerBar && opts.beatsPerBar > 0 ? Math.floor(opts.beatsPerBar) : 4;
  const fps = opts.fps && opts.fps > 0 ? opts.fps : 60;
  const durationSec = opts.durationSec && opts.durationSec > 0 ? opts.durationSec : samples.length / sampleRate;

  const base: BeatMap = {
    version: "beatmap-1",
    audioHash,
    durationSec,
    sampleRate,
    beatsPerBar,
    status: "no-regular-beat",
    confidence: 0,
    beats: [],
    bars: [],
    downbeats: [],
    tempoSegments: [],
  };
  if (!samples.length || !(sampleRate > 0) || !(durationSec > 0)) return base;

  const { flux, rate } = spectralFlux(samples, sampleRate);
  // Density guard: dense broadband flux (noise) has no isolated onsets.
  const active = flux.reduce((n, v) => n + (v > 0.2 ? 1 : 0), 0);
  if (flux.length && active / flux.length > 0.25) return base;
  // A periodic grid needs several strong onsets; a single flux spike (noise)
  // or a steady tone does not.
  let onsetPeaks = 0;
  for (let i = 1; i + 1 < flux.length; i++) {
    if (flux[i] >= 0.25 && flux[i] >= flux[i - 1] && flux[i] >= flux[i + 1]) onsetPeaks++;
  }
  if (onsetPeaks < 4) return base;
  const global = autocorrTempo(flux, rate) ?? onsetTempo(flux, rate);
  if (!global || global.confidence < CONF_FLOOR) return { ...base, confidence: global?.confidence ?? 0 };

  const beatTimes = trackBeats(flux, rate, global.bpm, global.phase, durationSec);
  // Fix: if the first detected beat is very close to t=0, shift it to t=0
  if (beatTimes.length > 0 && Math.abs(beatTimes[0]) < 0.05) { beatTimes[0] = 0; }
  if (beatTimes.length < 2) return { ...base, confidence: global.confidence };

  // Regularity check: CV of inter-beat intervals
  const ibis = beatTimes.slice(1).map((t, i) => t - beatTimes[i]);
  const ibMean = ibis.reduce((a, b) => a + b, 0) / ibis.length;
  const ibVar = ibis.reduce((a, b) => a + (b - ibMean) ** 2, 0) / ibis.length;
  const ibCv = ibMean > 0 ? Math.sqrt(ibVar) / ibMean : 1;

  // Onset support: beats with meaningful flux energy
  let support = 0;
  for (const t of beatTimes) { const i = Math.round(t * rate); if (i >= 0 && i < flux.length && flux[i] > 0.1) support++; }
  const supportRatio = support / beatTimes.length;

  const regularEnough = ibCv < 0.5;
  const supportedEnough = supportRatio > 0.3;
  const confidentEnough = global.confidence >= CONF_FLOOR;
  const enoughBeats = beatTimes.length >= 6;
  const tooManyBeats = beatTimes.length >= 10 && ibCv > 0.5;

  // Ensure a beat at t=0 for tracks with a click starting at the beginning:
  // if the first detected beat is within half the global beat period of t=0
  // OR within half the global beat period of the first expected beat (globalPeriod),
  // prepend t=0.
  const globalPeriod = 60 / Math.max(global.bpm, MIN_BPM);
  if (beatTimes.length >= 3 && (beatTimes[0] < globalPeriod / 2 || Math.abs(beatTimes[0] - globalPeriod) < globalPeriod / 2)) {
    beatTimes.unshift(0);
  }

  if (!regularEnough || !supportedEnough || !confidentEnough || !enoughBeats || tooManyBeats) {
    return { ...base, confidence: global.confidence };
  }

  const beats: Beat[] = beatTimes.map((t, i) => ({
    t, frame: Math.round(t * fps), beatIndex: i, barIndex: Math.floor(i / beatsPerBar), beatInBar: i % beatsPerBar,
  }));

  const bars: number[] = [];
  const downbeats: number[] = [];
  for (const b of beats) { if (b.beatInBar === 0) { bars.push(b.beatIndex); downbeats.push(b.frame); } }

  const tempoSegments = segmentTempo(beatTimes, global.bpm);
  const confidence = Math.max(0, Math.min(1, global.confidence));

  return {
    version: "beatmap-1", audioHash, durationSec, sampleRate, beatsPerBar,
    status: "grid", confidence, beats, bars, downbeats, tempoSegments,
  };
}

// Get beat frame positions from a beat map.
export function beatMapFrames(map: BeatMap | null): number[] {
  if (!map || map.status !== "grid") return [];
  return map.beats.map((b) => b.frame);
}

// Quantize a frame to the nearest beat grid point. Accepts a beat map (as the
// modeler holds one) or a plain list of beat frames; a beatless map is a no-op.
export function quantizeFrame(
  frame: number,
  map: BeatMap | number[] | null,
  opts: { subdivision?: 1 | 2 | 4 | 8; thresholdFrames?: number; fps?: number } = {},
): QuantizeResult {
  const beats = Array.isArray(map) ? map : beatMapFrames(map);
  if (beats.length === 0) return { frame, snapped: false, distance: 0, originalFrame: frame, targetFrame: null };
  const sub = opts.subdivision ?? 1;
  const threshold = opts.thresholdFrames ?? 4;
  const fps = opts.fps ?? 60;
  const points: number[] = [];
  for (let i = 0; i < beats.length; i++) { const b = beats[i]; points.push(b); if (sub > 1 && i + 1 < beats.length) { const next = beats[i + 1]; const dt = (next - b) / sub; for (let k = 1; k < sub; k++) points.push(Math.round((b + dt * k) * fps)); } }
  let best = frame, bestD = Infinity;
  for (const p of points) { const d = Math.abs(p - frame); if (d < bestD) { bestD = d; best = p; } }
  if (bestD <= threshold) return { frame: best, snapped: true, distance: bestD, originalFrame: frame, targetFrame: best };
  return { frame, snapped: false, distance: bestD, originalFrame: frame, targetFrame: best };
}

// Warp keyframes onto beat anchors.
export function warpMotion(
  keyframes: { frame: number; pose: number[][] }[],
  anchors: { motionFrame: number; beatTime: number }[],
  fps: number,
): WarpResult {
  if (anchors.length < 2) return { ok: false, reason: "need at least 2 anchors" };
  const sorted = anchors.slice().sort((a, b) => a.motionFrame - b.motionFrame || a.beatTime - b.beatTime);
  for (let i = 1; i < sorted.length; i++) {
    const p = sorted[i - 1], c = sorted[i];
    if (c.motionFrame === p.motionFrame && c.beatTime === p.beatTime) continue;
    if (c.beatTime <= p.beatTime) return { ok: false, reason: "crossing anchors" };
  }
  const mapFrame = (f: number): number => {
    if (f <= sorted[0].motionFrame) { const dt = (f - sorted[0].motionFrame) / fps; return Math.round((sorted[0].beatTime + dt) * fps); }
    if (f >= sorted[sorted.length - 1].motionFrame) { const dt = (f - sorted[sorted.length - 1].motionFrame) / fps; return Math.round((sorted[sorted.length - 1].beatTime + dt) * fps); }
    for (let i = 1; i < sorted.length; i++) {
      const p = sorted[i - 1], c = sorted[i];
      if (f >= p.motionFrame && f <= c.motionFrame) {
        const span = c.motionFrame - p.motionFrame;
        const u = span === 0 ? 0 : (f - p.motionFrame) / span;
        const t = p.beatTime + u * (c.beatTime - p.beatTime);
        return Math.round(t * fps);
      }
    }
    return f;
  };
  const moved: { from: number; to: number }[] = [];
  for (const k of keyframes) { const to = mapFrame(k.frame); if (to !== k.frame) moved.push({ from: k.frame, to }); }
  const allFrames = keyframes.map((k) => mapFrame(k.frame));
  const durationFrames = allFrames.length ? Math.max(...allFrames) : Math.round(sorted[sorted.length - 1].beatTime * fps);
  const keys = keyframes.map((k) => ({ frame: mapFrame(k.frame), pose: k.pose }));
  return { ok: true, frameMap: mapFrame, keys, moved, durationFrames };
}

// Create a beat marker.
export function makeMarker(args: {
  id: string; kind: "t-pose" | "joint-pose"; beatIndex: number; joints: string[]; pose: number[][]; resolvedFrame: number | null;
}): BeatMarker {
  return { ...args, stale: args.resolvedFrame == null, reason: args.resolvedFrame == null ? "unresolved" : undefined };
}

// Resolve a marker's frame from a beat map.
export function resolveMarkerFrame(marker: BeatMarker, map: BeatMap | null): { frame: number | null; stale: boolean; reason?: string } {
  if (!map || map.status !== "grid") return { frame: marker.resolvedFrame, stale: true, reason: "no-regular-beat" };
  const beat = map.beats.find((b) => b.beatIndex === marker.beatIndex);
  if (!beat) return { frame: marker.resolvedFrame, stale: true, reason: `beat ${marker.beatIndex} missing` };
  return { frame: beat.frame, stale: false };
}

// Resolve all markers from a beat map.
export function resolveMarkers(markers: BeatMarker[], map: BeatMap | null): BeatMarker[] {
  return markers.map((m) => ({ ...m, ...resolveMarkerFrame(m, map) }));
}

// Canonical T-pose rows.
export function tPosePose(jointCount: number): number[][] {
  return Array.from({ length: jointCount }, () => [0, 0, 0]);
}

// Joint-pose marker → per-joint deltas against the rig's joint order.
export function markerPoseForJoints(
  marker: BeatMarker,
  rigJoints: string[],
  _basePose: number[][] | null | undefined,
): { ok: boolean; reason?: string; deltas: [number, number[]][] } {
  const index = new Map(rigJoints.map((j, i) => [j.toLowerCase(), i]));
  const deltas: [number, number[]][] = [];
  const missing: string[] = [];
  for (let i = 0; i < marker.joints.length; i++) {
    const idx = index.get(marker.joints[i].toLowerCase());
    const pose = marker.pose[i];
    if (idx == null) { missing.push(marker.joints[i]); continue; }
    if (!Array.isArray(pose) || pose.length < 3) continue;
    deltas.push([idx, [pose[0], pose[1], pose[2]]]);
  }
  if (!deltas.length) return { ok: false, reason: missing.length ? `unmapped joints: ${missing.join(", ")}` : "marker has no joints", deltas: [] };
  return { ok: true, deltas };
}
export { warpMotion as applyWarp };


