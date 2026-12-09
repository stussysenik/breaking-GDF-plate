<script setup lang="ts">
// Legacy drawContacts: one lane per contact limb, a cell per frame that is
// inked while the limb is planted and accented once it slides. Repaints only
// when the pose actually moves (the array identity changes on any edit).
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from "vue";
import { CONTACT_LIMBS, contactCells } from "../engine/contacts";
const props = defineProps<{ keypoints: number[][][] | null; joints: string[]; radius?: Record<string, number> }>();
const cv = useTemplateRef<HTMLCanvasElement>("cv");
let last: number[][][] | null | undefined;
let sig = "";
let ro: ResizeObserver | null = null;
function draw() {
  const c = cv.value;
  if (!c) return;
  const w = c.clientWidth;
  const h = c.clientHeight;
  if (!w || !h) return;
  const theme = document.documentElement.dataset.theme || "light";
  const key = [w, h, theme, props.joints.join(",")].join("|");
  if (props.keypoints === last && key === sig) return;
  last = props.keypoints;
  sig = key;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  c.width = Math.round(w * dpr);
  c.height = Math.round(h * dpr);
  const g = c.getContext("2d");
  if (!g) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  const kp = props.keypoints;
  if (!kp || !kp.length) return;
  const css = getComputedStyle(c);
  const ink = css.getPropertyValue("--ink") || "#111";
  const acc = css.getPropertyValue("--acc") || "#c60";
  const col = w / kp.length;
  const rowH = h / CONTACT_LIMBS.length;
  for (const cell of contactCells(kp, props.joints, { radius: props.radius })) {
    g.fillStyle = cell.skate ? acc : ink;
    g.globalAlpha = cell.alpha;
    g.fillRect(cell.f * col, cell.row * rowH + 0.5, Math.max(col, 1), Math.max(rowH - 1, 1));
  }
}
watch(() => [props.keypoints, props.joints], draw);
onMounted(() => {
  draw();
  ro = new ResizeObserver(draw);
  if (cv.value) ro.observe(cv.value);
});
onBeforeUnmount(() => ro?.disconnect());
</script>

<template>
  <canvas ref="cv" class="contacts" aria-hidden="true"></canvas>
</template>

<style scoped>
.contacts {
  width: 100%;
  height: 18px;
  display: block;
  margin-top: 2px;
}
</style>
