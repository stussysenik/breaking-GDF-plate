<script setup lang="ts">
// Legacy drawWave: the strip maps frame f to time f / fps, exactly where
// playback puts the track, and reads the track modulo its length because the
// element loops. One column per pixel, extremes kept.
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from "vue";
const props = defineProps<{ peaks: Float32Array | null; dur: number; frames: number; fps: number }>();
const cv = useTemplateRef<HTMLCanvasElement>("cv");
let sig = "";
let ro: ResizeObserver | null = null;
function draw() {
  const c = cv.value;
  if (!c) return;
  const w = c.clientWidth;
  const h = c.clientHeight;
  if (!w || !h) return;
  const theme = document.documentElement.dataset.theme || "light";
  const key = [props.peaks?.length ?? 0, props.dur, props.frames, props.fps, w, h, theme].join("|");
  if (key === sig) return;
  sig = key;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  c.width = Math.round(w * dpr);
  c.height = Math.round(h * dpr);
  const g = c.getContext("2d");
  if (!g) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  const m = props.peaks;
  if (!m || !props.dur || !props.frames) return;
  const span = props.frames / props.fps;
  const N = m.length / 2;
  const at = (t: number) => Math.min(N - 1, Math.max(0, ((t % props.dur) / props.dur) * N));
  g.strokeStyle = getComputedStyle(c).getPropertyValue("--line") || "#888";
  g.globalAlpha = 0.5;
  g.beginPath();
  for (let x = 0; x < w; x++) {
    const a = at((x / w) * span);
    const b = at(((x + 1) / w) * span);
    const i0 = Math.floor(Math.min(a, b));
    const i1 = Math.max(i0 + 1, Math.ceil(Math.max(a, b)));
    let lo = 0;
    let hi = 0;
    for (let i = i0; i <= Math.min(N - 1, i1); i++) {
      lo = Math.min(lo, m[i * 2]);
      hi = Math.max(hi, m[i * 2 + 1]);
    }
    const y0 = h / 2 - hi * (h / 2 - 2);
    const y1 = h / 2 - lo * (h / 2 - 2);
    g.moveTo(x + 0.5, y0);
    g.lineTo(x + 0.5, Math.max(y1, y0 + 0.5));
  }
  g.stroke();
}
watch(() => [props.peaks, props.dur, props.frames, props.fps], draw);
onMounted(() => {
  draw();
  ro = new ResizeObserver(draw);
  if (cv.value) ro.observe(cv.value);
});
onBeforeUnmount(() => ro?.disconnect());
</script>

<template>
  <canvas ref="cv" class="wave" aria-hidden="true"></canvas>
</template>

<style scoped>
.wave {
  width: 100%;
  height: 28px;
  display: block;
  margin-top: 4px;
}
</style>
