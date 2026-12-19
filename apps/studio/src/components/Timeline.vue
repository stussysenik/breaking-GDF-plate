<script setup lang="ts">
import { computed, ref } from "vue";
import type { Mark } from "../engine/feedback";
import type { Clip } from "../engine/edits";
import { useShown } from "../engine/useShown";
const props = defineProps<{ frame: number; total: number; keys: number[]; marks?: Mark[]; beats?: number[]; regionA?: number | null; regionB?: number | null; clips?: Clip[]; zoom?: number }>();
const emit = defineEmits<{
  (e: "seek", frame: number): void;
  (e: "movekey", from: number, to: number): void;
  (e: "region", which: "a" | "b", frame: number): void;
}>();
const shown = useShown();
const track = ref<HTMLElement | null>(null);
let dragging = false;
// Legacy key drag on the marks strip: the tick under the pointer moves, the
// rest of the strip still scrubs. One emit on release keeps it one undo step.
let keyDrag: { from: number; to: number } | null = null;
let handleDrag: "a" | "b" | null = null;
const pct = (f: number) => (props.total > 1 ? (f / (props.total - 1)) * 100 : 0);
// One frame-from-event for every drag: always measured against the track,
// never the handle, so a captured pointer still reads the full width.
function frameAt(ev: PointerEvent): number {
  const r = track.value?.getBoundingClientRect();
  if (!r) return 0;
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
function onHandleDown(ev: PointerEvent, which: "a" | "b") {
  ev.stopPropagation();
  handleDrag = which;
  (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
}
function onHandleMove(ev: PointerEvent) {
  if (handleDrag) emit("region", handleDrag, frameAt(ev));
}
function onHandleUp() {
  handleDrag = null;
}
const lo = () => (props.regionA == null || props.regionB == null ? null : Math.min(props.regionA, props.regionB));
const hi = () => (props.regionA == null || props.regionB == null ? null : Math.max(props.regionA, props.regionB));
// A clip runs to the next clip's start or the last frame: spans never overlap.
const sortedClips = computed(() => [...(props.clips ?? [])].sort((a, b) => a.start - b.start));
function clipSpan(i: number): { left: number; width: number } {
  const c = sortedClips.value[i];
  const end = i + 1 < sortedClips.value.length ? sortedClips.value[i + 1].start : Math.max(0, props.total - 1);
  return { left: pct(c.start), width: Math.max(0, pct(end) - pct(c.start)) };
}
// Arrow keys move a focused handle one frame; Home/End jump to the ends.
function onHandleKey(ev: KeyboardEvent, which: "a" | "b") {
  const cur = (which === "a" ? props.regionA : props.regionB) ?? 0;
  const last = Math.max(0, props.total - 1);
  const next: Record<string, number> = {
    ArrowLeft: Math.max(0, cur - 1), ArrowRight: Math.min(last, cur + 1), Home: 0, End: last,
  };
  const to = next[ev.key];
  if (to === undefined) return;
  ev.preventDefault();
  emit("region", which, to);
}
</script>

<template>
  <div class="timeline-zoom" :style="{ overflowX: (zoom ?? 1) > 1 ? 'auto' : 'hidden', paddingBottom: (zoom ?? 1) > 1 ? '4px' : '0' }">
  <div
    ref="track"
    class="timeline"
    aria-label="Timeline"
    :style="{ width: ((zoom ?? 1) * 100) + '%', minWidth: '100%' }"
    @pointerdown="onDown"
    @pointermove="onMove"
    @pointerup="onUp"
    @pointercancel="onUp"
  >
    <div class="timeline-fill" :style="{ width: total > 1 ? ((frame/(total-1))*100)+'%' : '0%' }"></div>
    <div v-if="shown('timeline.region') && lo() !== null" class="timeline-region" :style="{ left: pct(lo()!) + '%', width: (pct(hi()!) - pct(lo()!)) + '%' }"></div>
    <template v-if="shown('timeline.keys')">
      <div v-for="k in keys" :key="k" class="timeline-key" :data-f="k" :title="`frame ${k} · drag to move`" :style="{ left: pct(k) + '%' }">
        <span class="timeline-key-label">{{ k }}</span>
      </div>
    </template>
    <template v-if="shown('timeline.beats')">
      <div v-for="b in (beats || [])" :key="'b'+b" :title="`frame ${b} · beat`" :style="{ position: 'absolute', left: pct(b) + '%', bottom: '0', width: '1px', height: '100%', background: 'var(--line)', opacity: 0.7 }"></div>
    </template>
    <template v-if="shown('timeline.markers')">
      <div v-for="(m, idx) in (marks || [])" :key="'m'+idx" :title="`frame ${m.i} · ${m.kind === 'mu' ? 'mu_req > μ' : 'zero support (total force 0 N)'}`" :style="{ position: 'absolute', left: pct(m.i) + '%', bottom: '0', width: '3px', height: m.kind === 'mu' ? '12px' : '8px', background: m.kind === 'mu' ? 'var(--color-accentWarm)' : 'var(--color-warn)', opacity: 0.9 }"></div>
    </template>
    <template v-if="shown('timeline.clips')">
      <div
        v-for="(c, i) in sortedClips" :key="'c'+c.start"
        class="timeline-clip" :title="`${c.name} · frame ${c.start}`"
        :style="{ left: clipSpan(i).left + '%', width: clipSpan(i).width + '%' }"
      >
        <span class="timeline-clip-name">{{ c.name }}</span>
      </div>
    </template>
    <div v-if="shown('timeline.playhead')" class="timeline-playhead" :style="{ left: total > 1 ? ((frame/(total-1))*100)+'%' : '0%' }"></div>
    <template v-if="shown('timeline.region')">
      <div
        v-if="regionA != null" class="timeline-handle" role="slider" aria-label="Region A" tabindex="0"
        :aria-valuemin="0" :aria-valuemax="Math.max(0, total - 1)" :aria-valuenow="regionA"
        :style="{ left: pct(regionA) + '%' }"
        @pointerdown="onHandleDown($event, 'a')" @pointermove="onHandleMove" @pointerup="onHandleUp" @pointercancel="onHandleUp"
        @keydown="onHandleKey($event, 'a')"
      ></div>
      <div
        v-if="regionB != null" class="timeline-handle" role="slider" aria-label="Region B" tabindex="0"
        :aria-valuemin="0" :aria-valuemax="Math.max(0, total - 1)" :aria-valuenow="regionB"
        :style="{ left: pct(regionB) + '%' }"
        @pointerdown="onHandleDown($event, 'b')" @pointermove="onHandleMove" @pointerup="onHandleUp" @pointercancel="onHandleUp"
        @keydown="onHandleKey($event, 'b')"
      ></div>
    </template>
  </div>
  </div>
</template>

<style scoped>
.timeline-zoom { width: 100%; }
.timeline-key-label {
  position: absolute;
  top: -14px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 9px;
  line-height: 1;
  color: var(--muted);
  font-family: var(--mono);
  pointer-events: none;
  white-space: nowrap;
}
.timeline-key { overflow: visible; }
</style>