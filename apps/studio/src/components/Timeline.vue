<script setup lang="ts">
import type { Mark } from "../engine/feedback";
const props = defineProps<{ frame: number; total: number; keys: number[]; marks?: Mark[] }>();
const emit = defineEmits<{ (e: "seek", frame: number): void }>();
let dragging = false;
function seekAt(ev: PointerEvent) {
  const el = ev.currentTarget as HTMLElement;
  const r = el.getBoundingClientRect();
  const t = Math.max(0, Math.min(1, (ev.clientX - r.left) / Math.max(1, r.width)));
  emit("seek", Math.round(t * Math.max(0, props.total - 1)));
}
function onDown(ev: PointerEvent) {
  dragging = true;
  (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
  seekAt(ev);
}
function onMove(ev: PointerEvent) {
  if (dragging) seekAt(ev);
}
function onUp() {
  dragging = false;
}
</script>

<template>
  <div
    class="timeline"
    aria-label="Timeline"
    @pointerdown="onDown"
    @pointermove="onMove"
    @pointerup="onUp"
    @pointercancel="onUp"
  >
    <div class="timeline-fill" :style="{ width: total > 1 ? ((frame/(total-1))*100)+'%' : '0%' }"></div>
    <div v-for="k in keys" :key="k" class="timeline-key" :style="{ left: total > 1 ? ((k/(total-1))*100)+'%' : '0%' }"></div>
    <div v-for="(m, idx) in (marks || [])" :key="'m'+idx" :title="`frame ${m.i} · ${m.kind === 'mu' ? 'mu_req > μ' : 'zero support (total force 0 N)'}`" :style="{ position: 'absolute', left: total > 1 ? ((m.i/(total-1))*100)+'%' : '0%', bottom: '0', width: '2px', height: m.kind === 'mu' ? '6px' : '4px', background: m.kind === 'mu' ? 'var(--color-accentWarm)' : 'var(--color-warn)', opacity: 0.9 }"></div>
    <div class="timeline-playhead" :style="{ left: total > 1 ? ((frame/(total-1))*100)+'%' : '0%' }"></div>
  </div>
</template>
