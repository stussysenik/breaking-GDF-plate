<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { comOf, support } from "../engine/balance";
import { attachZoom, type ZoomView } from "../engine/canvasZoom";

const props = defineProps<{
  keypoints?: number[][][];
  frame?: number;
  joints?: string[];
  jointR?: Record<string, number>;
  massFraction?: number[];
  deckMm?: number;
}>();
const cv = ref<HTMLCanvasElement | null>(null);
const view = ref<ZoomView>({ scale: 1, x: 0, y: 0 });
let off: (() => void) | null = null;

const at = computed(() => {
  const k = props.keypoints;
  if (!k || !k.length) return null;
  return k[Math.max(0, Math.min(props.frame ?? 0, k.length - 1))] ?? null;
});
const com = computed(() => (at.value ? comOf(at.value, props.massFraction) : null));
const sup = computed(() =>
  at.value && com.value ? support(com.value, at.value, props.joints ?? [], props.jointR ?? {}) : null,
);
const marginText = computed(() => {
  if (!at.value) return "no keypoints in record (honest)";
  const s = sup.value;
  if (!s) return "airborne · no contact joint within its radius of the deck";
  return `base ${s.margin >= 0 ? "inside" : "outside"} ${Math.abs(s.margin).toFixed(0)} mm · COM projected to the deck`;
});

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
  const blue = cs.getPropertyValue("--color-accent").trim() || "#0f62fe";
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
  const kp = at.value;
  const c = com.value;
  if (!kp || !c) { g.fillText("no keypoints (honest)", pad + 8, H - pad - 8); return; }
  const s = sup.value;
  if (s) {
    g.strokeStyle = acc; g.lineWidth = 1.5;
    g.beginPath();
    s.hull.forEach((p, i) => { i ? g.lineTo(x(p[0]), y(p[1])) : g.moveTo(x(p[0]), y(p[1])); });
    if (s.hull.length > 2) g.closePath();
    g.stroke();
    g.fillStyle = muted;
    for (const p of s.hull) { g.beginPath(); g.arc(x(p[0]), y(p[1]), 2.5, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = blue; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x(c[0]), y(c[1])); g.lineTo(x(s.near[0]), y(s.near[1])); g.stroke();
  }
  g.fillStyle = blue;
  g.beginPath(); g.arc(x(c[0]), y(c[1]), 4, 0, Math.PI * 2); g.fill();
  g.fillStyle = muted;
  g.fillText("COM", x(c[0]) + 6, y(c[1]) - 6);
}

onMounted(() => {
  draw();
  if (cv.value) off = attachZoom(cv.value, view, draw);
});
onBeforeUnmount(() => off?.());
watch(() => [props.keypoints, props.frame, props.joints, props.jointR, props.massFraction, props.deckMm], draw, { deep: true });
</script>

<template>
  <div>
    <div class="muted" style="margin-bottom:6px">Support polygon · contacts + mass-weighted COM (derived from record keypoints)</div>
    <canvas ref="cv" width="420" height="420" style="width:min(420px,100%);height:auto;border:1px solid var(--line);background:var(--bg);display:block;cursor:grab"></canvas>
    <div class="muted tabular" style="margin-top:6px">{{ marginText }}</div>
    <div class="muted" style="margin-top:2px">wheel zooms · drag pans · double-click resets</div>
  </div>
</template>
