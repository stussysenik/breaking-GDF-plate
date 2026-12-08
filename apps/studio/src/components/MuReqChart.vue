<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
const props = defineProps<{ muReq?: number[]; dcop?: [number, number][]; friction?: number }>();
const cv = ref<HTMLCanvasElement | null>(null);

function draw() {
  const el = cv.value; if (!el) return;
  const g = el.getContext("2d"); if (!g) return;
  const W = el.width, H = el.height, pad = 24;
  g.clearRect(0, 0, W, H);
  const cs = getComputedStyle(document.documentElement);
  const line = cs.getPropertyValue("--color-line").trim() || "#ccc";
  const acc = cs.getPropertyValue("--color-accentWarm").trim() || "#da1e28";
  const run = cs.getPropertyValue("--color-success").trim() || "#24a148";
  const muted = cs.getPropertyValue("--color-muted").trim() || "#666";
  g.strokeStyle = line; g.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
  const mu = props.muReq || [];
  const dc = props.dcop || [];
  const n = Math.max(mu.length, dc.length, 1) - 1;
  const x = (i: number) => pad + (i / Math.max(1, n)) * (W - pad * 2);
  if (dc.length) {
    const max = Math.max(1, ...dc.map(p => Math.hypot(p[0] || 0, p[1] || 0)));
    g.strokeStyle = acc; g.beginPath();
    dc.forEach((p, i) => { const y = pad + (H - pad * 2) - (Math.hypot(p[0]||0,p[1]||0) / max) * (H - pad * 2); i ? g.lineTo(x(i), y) : g.moveTo(x(i), y); });
    g.stroke(); g.fillStyle = acc; g.font = "10px IBM Plex Mono, monospace"; g.fillText("dcop mag (mm)", pad + 4, pad + 10);
  }
  if (mu.length) {
    const max = Math.max(1, ...mu.map(v => +v || 0), Number(props.friction || 0));
    g.strokeStyle = run; g.beginPath();
    mu.forEach((v, i) => { const y = pad + (H - pad * 2) - ((+v || 0) / max) * (H - pad * 2); i ? g.lineTo(x(i), y) : g.moveTo(x(i), y); });
    g.stroke(); g.fillStyle = run; g.font = "10px IBM Plex Mono, monospace"; g.fillText("mu_req", pad + 120, pad + 10);
  }
  if (!mu.length && !dc.length) { g.fillStyle = muted; g.font = "10px IBM Plex Mono, monospace"; g.fillText("no frame series (honest)", pad + 8, pad + 16); }
}
onMounted(draw);
watch(() => [props.muReq, props.dcop, props.friction], draw, { deep: true });
</script>

<template>
  <div>
    <div class="muted" style="margin-bottom:6px">Real frame series (dcop/mu_req)</div>
    <canvas ref="cv" width="900" height="120" style="width:min(900px,100%);height:auto;border:1px solid var(--line);background:var(--bg);display:block"></canvas>
  </div>
</template>
