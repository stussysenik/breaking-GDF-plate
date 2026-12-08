<script setup lang="ts">
import type { Mark } from "../engine/feedback";
const props = defineProps<{ frame: number; total: number; keys: number[]; marks?: Mark[]; beats?: number[] }>();
const emit = defineEmits<{ (e: "seek", frame: number): void; (e: "movekey", from: number, to: number): void }>();
let dragging = false;
// Legacy key drag on the marks strip: the tick under the pointer moves, the
// rest of the strip still scrubs. One emit on release keeps it one undo step.
let keyDrag: { from: number; to: number } | null = null;
function frameAt(ev: PointerEvent): number {
  const r = (ev.currentTarget as HTMLElement).getBoundingClientRect();
  const t = Math.max(0, Math.min(1, (ev.clientX - r.left) / Math.max(1, r.width)));
  return Math.round(t * Math.max(0, props.total - 1));
}
function onDown(ev: PointerEvent) {
  const tick = (ev.target as HTMLElement).closest(".timeline-key") as HTMLElement | null;
  const f = tick ? Number(tick.dataset.f) : NaN;
  if (Number.isInteger(f) && props.keys.includes(f)) keyDrag = { from: f, to: f };
  else { dragging = true; emit("seek", frameAt(ev)); }
  (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
}
function onMove(ev: PointerEvent) {
  if (keyDrag) keyDrag.to = frameAt(ev);
  else if (dragging) emit("seek", frameAt(ev));
}
function onUp() {
  if (keyDrag && keyDrag.to !== keyDrag.from) emit("movekey", keyDrag.from, keyDrag.to);
  keyDrag = null;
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
    <div v-for="k in keys" :key="k" class="timeline-key" :data-f="k" title="drag to move this key" :style="{ left: total > 1 ? ((k/(total-1))*100)+'%' : '0%' }"></div>
    <div v-for="b in (beats || [])" :key="'b'+b" :title="`frame ${b} · beat`" :style="{ position: 'absolute', left: total > 1 ? ((b/(total-1))*100)+'%' : '0%', bottom: '0', width: '1px', height: '100%', background: 'var(--line)', opacity: 0.7 }"></div>
    <div v-for="(m, idx) in (marks || [])" :key="'m'+idx" :title="`frame ${m.i} · ${m.kind === 'mu' ? 'mu_req > μ' : 'zero support (total force 0 N)'}`" :style="{ position: 'absolute', left: total > 1 ? ((m.i/(total-1))*100)+'%' : '0%', bottom: '0', width: '2px', height: m.kind === 'mu' ? '6px' : '4px', background: m.kind === 'mu' ? 'var(--color-accentWarm)' : 'var(--color-warn)', opacity: 0.9 }"></div>
    <div class="timeline-playhead" :style="{ left: total > 1 ? ((frame/(total-1))*100)+'%' : '0%' }"></div>
  </div>
</template>
