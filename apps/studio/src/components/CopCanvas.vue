<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { attachZoom, type ZoomView } from "../engine/canvasZoom";

const props = defineProps<{ dcop?: [number, number][]; deckMm?: number }>();
const cv = ref<HTMLCanvasElement | null>(null);
const view = ref<ZoomView>({ scale: 1, x: 0, y: 0 });
let off: (() => void) | null = null;

function draw() {
  const el = cv.value;
  if (!el) return;
  const g = el.getContext("2d");
  if (!g) return;
  const W = el.width, H = el.height;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, W, H);
  g.setTransform(view.value.scale, 0, 0, view.value.scale, view.value.x, view.value.y);
  const pad = 28;
  const size = props.deckMm ?? 904;
  const half = size / 2;
  const sx = (W - pad * 2) / size;
  const sy = (H - pad * 2) / size;
  const x = (v: number) => pad + (v + half) * sx;
  const y = (v: number) => H - pad - (v + half) * sy;
  const cs = getComputedStyle(document.documentElement);
  const line = cs.getPropertyValue("--color-line").trim() || "#c8c8c8";
  const acc = cs.getPropertyValue("--color-accentWarm").trim() || "#da1e28";
  const muted = cs.getPropertyValue("--color-muted").trim() || "#666";
  g.strokeStyle = line; g.lineWidth = 1;
  g.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
  for (let i = 1; i < 3; i++) {
    const gx = pad + i * (W - pad * 2) / 3;
    const gy = pad + i * (H - pad * 2) / 3;
    g.beginPath(); g.moveTo(gx, pad); g.lineTo(gx, H - pad); g.stroke();
    g.beginPath(); g.moveTo(pad, gy); g.lineTo(W - pad, gy); g.stroke();
  }
  g.fillStyle = muted; g.font = "10px IBM Plex Mono, monospace";
  g.fillText("+X", W - pad - 14, H / 2 - 4);
  g.fillText("+Y", W / 2 + 4, pad + 10);
  const pts = props.dcop ?? [];
  if (!pts.length) { g.fillText("no dcop data (honest)", pad + 8, H - pad - 8); return; }
  g.strokeStyle = acc; g.lineWidth = 1.5; g.beginPath();
  pts.forEach((p, i) => { const px = x(p[0] || 0), py = y(p[1] || 0); i ? g.lineTo(px, py) : g.moveTo(px, py); });
  g.stroke();
  const last = pts[pts.length - 1] || [0, 0];
  g.fillStyle = acc; g.beginPath(); g.arc(x(last[0] || 0), y(last[1] || 0), 3.5, 0, Math.PI * 2); g.fill();
}

onMounted(() => {
  draw();
  if (cv.value) off = attachZoom(cv.value, view, draw);
});
onBeforeUnmount(() => off?.());
watch(() => [props.dcop, props.deckMm], draw, { deep: true });
</script>

<template>
  <div>
    <div class="muted" style="margin-bottom:6px">Top-down orthographic · CoP trajectory (real dcop)</div>
    <canvas ref="cv" width="420" height="420" style="width:min(420px,100%);height:auto;border:1px solid var(--line);background:var(--bg);display:block;cursor:grab"></canvas>
    <div class="muted" style="margin-top:2px">wheel zooms · drag pans · double-click resets</div>
  </div>
</template>
