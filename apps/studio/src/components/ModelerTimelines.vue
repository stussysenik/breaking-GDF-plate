<script setup lang="ts">
// The Modeler's three timelines, one above the other: Music (where the beat
// is), Motion (what is playing), Keyframes (what you authored). All three
// share one frame scale and one playhead, so a frame reads the same on every
// row. Big touch targets and a slider role on each row keep it usable by
// keyboard, phone and screen reader. Keyframes also show which clip or rig
// each key came from, and can be selected one by one, in ranges or all at once.
import { computed, ref } from "vue";

export type HistoryMark = { frame: number; kind: "edit" | "undo" | "redo"; label: string };
export type ClipSpan = { uid?: string; start: number; end: number; name: string; index?: number };
export type GapSpan = { id: string; from: number; to: number; frames: number };

const props = defineProps<{
  frame: number;
  total: number;
  keys: number[];
  beats?: number[];
  zoom?: number;
  musicName?: string;
  musicDetail?: string;
  motionName?: string;
  motionDetail?: string;
  historyMarks?: HistoryMark[];
  selection?: number[];
  keyLabels?: Record<number, string>;
  clips?: ClipSpan[];
  gaps?: GapSpan[];
  selectedClipUid?: string | null;
  selectedGapId?: string | null;
}>();
const emit = defineEmits<{
  (e: "seek", frame: number): void;
  (e: "movekey", from: number, to: number): void;
  (e: "select", frames: number[], mode?: "set" | "toggle"): void;
  (e: "deletekeys"): void;
  (e: "selectclip", uid: string): void;
  (e: "selectgap", id: string): void;
}>();

const last = computed(() => Math.max(0, props.total - 1));
const pct = (f: number) => (last.value > 0 ? (f / last.value) * 100 : 0);
const beats = computed(() => (props.beats ?? []).filter((b) => b >= 0 && b <= last.value));
const keys = computed(() => [...props.keys].filter((k) => k >= 0 && k <= last.value).sort((a, b) => a - b));
const marks = computed(() => (props.historyMarks ?? []).filter((m) => m.frame >= 0 && m.frame <= last.value));
const zoom = computed(() => Math.max(1, props.zoom ?? 1));
const selected = computed(() => new Set(props.selection ?? []));

const clipBlocks = computed(() => (props.clips ?? []).slice().sort((a,b)=>a.start-b.start));
const gapBlocks = computed(() => (props.gaps ?? []).slice().sort((a,b)=>a.from-b.from));
// Consecutive keys with the same source label form one named span.
const spans = computed(() => {
  if (clipBlocks.value.length) return clipBlocks.value.map((c, i) => ({ a: c.start, b: c.end, label: c.name || `clip ${i+1}`, uid: c.uid }));
  const out: { a: number; b: number; label: string; uid?: string }[] = [];
  let cur: { a: number; b: number; label: string } | null = null;
  for (const k of keys.value) {
    const label = (props.keyLabels?.[k] ?? "").trim();
    if (!label) { cur = null; continue; }
    if (cur && cur.label === label) cur.b = k;
    else { cur = { a: k, b: k, label }; out.push(cur); }
  }
  return out;
});
const selText = computed(() => {
  const s = [...selected.value].sort((a, b) => a - b);
  if (s.length <= 8) return s.join(", ");
  return `${s[0]}, ${s[1]}, … ${s[s.length - 1]} (${s.length} keys)`;
});
const frameKeyLabel = computed(() => (props.keyLabels?.[props.frame] ?? "").trim());
const keyLabel = (k: number) => (props.keyLabels?.[k] ?? "").trim();

let dragKey: { from: number; to: number; shift: boolean; toggle: boolean; anchor: number } | null = null;
let scrub: HTMLElement | null = null;
let box: { from: number; to: number } | null = null;
const boxSel = ref<{ a: number; b: number } | null>(null);
let anchor: number | null = null;

function frameAt(ev: PointerEvent, el: HTMLElement): number {
  const r = el.getBoundingClientRect();
  if (!r.width) return 0;
  const t = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
  return Math.round(t * last.value);
}
function trackEl(ev: Event): HTMLElement | null {
  return (ev.currentTarget as HTMLElement | null)?.closest(".mt-track") as HTMLElement | null;
}
function keysBetween(a: number, b: number): number[] {
  const lo = Math.min(a, b), hi = Math.max(a, b);
  return keys.value.filter((k) => k >= lo && k <= hi);
}
function onDown(ev: PointerEvent) {
  const track = trackEl(ev);
  if (!track) return;
  (ev.currentTarget as HTMLElement).focus({ preventScroll: true });
  const keyEl = (ev.target as HTMLElement).closest(".mt-key") as HTMLElement | null;
  const kf = keyEl ? Number(keyEl.dataset.f) : NaN;
  if (Number.isInteger(kf) && keys.value.includes(kf)) {
    dragKey = { from: kf, to: kf, shift: ev.shiftKey, toggle: ev.ctrlKey || ev.metaKey, anchor: anchor ?? kf };
    (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
    return;
  }
  if (ev.shiftKey) {
    // Shift-drag over the key track selects every key inside the box.
    const f = frameAt(ev, track);
    box = { from: f, to: f };
    boxSel.value = { a: f, b: f };
    (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
    return;
  }
  scrub = track;
  (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
  emit("seek", frameAt(ev, track));
}
function onMove(ev: PointerEvent) {
  if (dragKey) {
    const track = trackEl(ev);
    if (track) dragKey.to = frameAt(ev, track);
    return;
  }
  if (box) {
    const track = trackEl(ev);
    if (track) {
      box.to = frameAt(ev, track);
      boxSel.value = { a: Math.min(box.from, box.to), b: Math.max(box.from, box.to) };
    }
    return;
  }
  if (scrub) emit("seek", frameAt(ev, scrub));
}
function onUp() {
  if (dragKey) {
    const d = dragKey;
    dragKey = null;
    if (d.to !== d.from) { emit("movekey", d.from, d.to); return; }
    if (d.shift) {
      const a = anchor ?? d.from;
      anchor = a;
      emit("select", keysBetween(a, d.from), "set");
    } else if (d.toggle) {
      anchor = d.from;
      emit("select", [d.from], "toggle");
    } else {
      anchor = d.from;
      emit("select", [d.from], "set");
    }
    emit("seek", d.from);
    return;
  }
  if (box) {
    const b = box;
    box = null;
    boxSel.value = null;
    const hit = keysBetween(b.from, b.to);
    if (hit.length) {
      anchor = hit[0];
      emit("select", hit, "set");
    }
    return;
  }
  scrub = null;
}
function onKey(ev: KeyboardEvent) {
  const cur = props.frame;
  if ((ev.ctrlKey || ev.metaKey) && (ev.key === "a" || ev.key === "A")) {
    ev.preventDefault();
    emit("select", [...keys.value], "set");
    return;
  }
  if (ev.key === "Escape") {
    emit("select", [], "set");
    return;
  }
  if ((ev.key === "Delete" || ev.key === "Backspace") && keys.value.length) {
    ev.preventDefault();
    emit("deletekeys");
    return;
  }
  const step = ev.shiftKey ? 5 : 1;
  const next: Record<string, number> = {
    ArrowLeft: Math.max(0, cur - step),
    ArrowRight: Math.min(last.value, cur + step),
    PageDown: Math.max(0, cur - 10),
    PageUp: Math.min(last.value, cur + 10),
    Home: 0,
    End: last.value,
  };
  const to = next[ev.key];
  if (to === undefined) return;
  ev.preventDefault();
  emit("seek", to);
}
const markGlyph = (k: HistoryMark["kind"]) => (k === "undo" ? "↶" : k === "redo" ? "↷" : "●");
const markLabel = (m: HistoryMark) => `${m.kind === "undo" ? "Undo" : m.kind === "redo" ? "Redo" : "Edit"} at frame ${m.frame}: ${m.label}`;
</script>

<template>
  <div class="mt-wrap" aria-label="Timelines">
    <div class="mt-head">
      <span class="mt-title">Timelines</span>
      <span class="mt-frame tabular" aria-live="off">frame {{ frame }} / {{ last }}</span>
    </div>
    <div class="mt-scroll" :style="{ overflowX: zoom > 1 ? 'auto' : 'clip' }">
      <div class="mt-rows" :style="{ width: zoom > 1 ? zoom * 100 + '%' : '100%' }">
        <!-- Music: beats only; the track is rehearsal context, never exported -->
        <div class="mt-row">
          <div class="mt-label">
            <span class="mt-icon" aria-hidden="true">♪</span>
            <span class="mt-name">Music</span>
            <span class="mt-sub" :title="musicName || ''">{{ musicName || "No music" }}</span>
          </div>
          <div
            class="mt-track mt-music" role="slider" tabindex="0"
            :aria-label="`Music timeline, frame ${frame} of ${last}`"
            :aria-valuemin="0" :aria-valuemax="last" :aria-valuenow="frame"
            @pointerdown="onDown" @pointermove="onMove" @pointerup="onUp" @pointercancel="onUp"
            @keydown="onKey"
          >
            <div v-if="!beats.length" class="mt-empty">{{ musicDetail || "Load a track to see its beat" }}</div>
            <div
              v-for="b in beats" :key="'b' + b" class="mt-beat" :title="`frame ${b} · beat`"
              :style="{ left: pct(b) + '%' }"
            ></div>
            <div class="mt-playhead" :style="{ left: pct(frame) + '%' }"></div>
          </div>
        </div>

        <!-- Motion: the clip or movement that is playing now -->
        <div class="mt-row">
          <div class="mt-label">
            <span class="mt-icon" aria-hidden="true">▶</span>
            <span class="mt-name">Motion</span>
            <span class="mt-sub" :title="motionName || ''">{{ motionName || "Nothing open" }}</span>
          </div>
          <div
            class="mt-track mt-motion" role="slider" tabindex="0"
            :aria-label="`Motion timeline, frame ${frame} of ${last}`"
            :aria-valuemin="0" :aria-valuemax="last" :aria-valuenow="frame"
            @pointerdown="onDown" @pointermove="onMove" @pointerup="onUp" @pointercancel="onUp"
            @keydown="onKey"
          >
            <div class="mt-motion-bar" :style="{ width: pct(last) + '%' }"></div>
            <div
              v-for="(c,i) in clipBlocks" :key="'mc'+(c.uid||i)" class="mt-clip"
              :class="{ selected: !!c.uid && c.uid === selectedClipUid }"
              :title="`${i+1} · ${c.name} · ${c.start}–${c.end}`"
              :style="{ left: pct(c.start) + '%', width: Math.max(0, pct(c.end) - pct(c.start)) + '%' }"
              @pointerdown.stop="c.uid && emit('selectclip', c.uid)"
            ><span class="mt-span-text">{{ i+1 }} · {{ c.name }}</span></div>
            <div
              v-for="g in gapBlocks" :key="'mg'+g.id" class="mt-gap"
              :class="{ selected: g.id === selectedGapId }"
              :title="`Gap ${g.from}–${g.to} · ${g.frames} f`"
              :style="{ left: pct(g.from) + '%', width: Math.max(0.5, pct(g.to) - pct(g.from)) + '%' }"
              @pointerdown.stop="emit('selectgap', g.id)"
            ><span class="mt-span-text">gap · {{ g.frames }} f</span></div>
            <div v-if="!clipBlocks.length && motionDetail" class="mt-empty mt-motion-note">{{ motionDetail }}</div>
            <div class="mt-playhead" :style="{ left: pct(frame) + '%' }"></div>
          </div>
        </div>

        <!-- Keys: the frames you authored; drag a diamond to move its key -->
        <div class="mt-row">
          <div class="mt-label">
            <span class="mt-icon" aria-hidden="true">◆</span>
            <span class="mt-name">Keyframes</span>
            <span class="mt-sub">{{ keys.length }} {{ keys.length === 1 ? "key" : "keys" }}<template v-if="selected.size"> · {{ selected.size }} selected</template></span>
          </div>
          <div
            class="mt-track mt-keys" role="slider" tabindex="0"
            :aria-label="`Keyframe timeline, frame ${frame} of ${last}, ${keys.length} keys, ${selected.size} selected`"
            :aria-valuemin="0" :aria-valuemax="last" :aria-valuenow="frame"
            data-testid="modeler-key-track"
            @pointerdown="onDown" @pointermove="onMove" @pointerup="onUp" @pointercancel="onUp"
            @keydown="onKey"
          >
            <div v-if="!keys.length" class="mt-empty">No keys yet · press “Add key”</div>
            <div
              v-for="(s, i) in spans" :key="'s' + i + s.a" class="mt-span"
              :title="`Segment ${i + 1} · ${s.label} · frames ${s.a}–${s.b}`"
              :style="{ left: pct(s.a) + '%', width: Math.max(0, pct(s.b) - pct(s.a)) + '%' }"
            ><span class="mt-span-text">{{ i + 1 }} · {{ s.label }}</span></div>
            <div
              v-for="k in keys" :key="'k' + k" class="mt-key" :data-f="k"
              :class="{ current: k === frame, selected: selected.has(k) }"
              :aria-label="`key at frame ${k}${keyLabel(k) ? ', ' + keyLabel(k) : ''}${selected.has(k) ? ', selected' : ''}`"
              :aria-selected="selected.has(k)"
              :title="`key at frame ${k}${keyLabel(k) ? ' · ' + keyLabel(k) : ''} · drag to move · Shift-click or Shift-drag to select a range · Ctrl/Cmd-click to toggle`"
              :style="{ left: pct(k) + '%' }"
            >
              <span class="mt-key-dot" aria-hidden="true"></span>
              <span v-if="k === frame" class="mt-key-num">{{ k }}</span>
            </div>
            <div
              v-if="boxSel" class="mt-box"
              :style="{ left: pct(boxSel.a) + '%', width: Math.max(1, pct(boxSel.b) - pct(boxSel.a)) + '%' }"
            ></div>
            <div
              v-for="(m, i) in marks" :key="'m' + i + m.frame + m.kind" class="mt-mark"
              :class="m.kind" :title="markLabel(m)" :style="{ left: pct(m.frame) + '%' }"
            >{{ markGlyph(m.kind) }}</div>
            <div class="mt-playhead" :style="{ left: pct(frame) + '%' }"></div>
          </div>
        </div>
      </div>
    </div>
    <div class="mt-info" aria-live="polite">
      <span v-if="frameKeyLabel" class="mt-source" :title="frameKeyLabel">key {{ frame }} from: {{ frameKeyLabel }}</span>
      <span v-if="selected.size" class="mt-sel">selected {{ selected.size }} {{ selected.size === 1 ? "key" : "keys" }}: {{ selText }}</span>
      <span class="mt-hint">Shift-click or Shift-drag: select a range · Ctrl/Cmd-click: toggle · Ctrl/Cmd+A: all keys · Esc: clear</span>
    </div>
    <div class="mt-legend" aria-hidden="true">
      <span><i class="lg beat"></i> beat</span>
      <span><i class="lg key"></i> your key</span>
      <span><i class="lg sel"></i> selected key</span>
      <span><i class="lg src"></i> clip or rig source</span>
      <span><i class="lg undo">↶</i> undo mark</span>
      <span><i class="lg redo">↷</i> redo mark</span>
    </div>
  </div>
</template>

<style scoped>
.mt-wrap { display: grid; gap: 6px; margin-top: 8px; }
.mt-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
.mt-title { font-size: 11px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); }
.mt-frame { font-size: 12px; color: var(--ink); }
.mt-scroll { width: 100%; }
.mt-rows { display: grid; gap: 6px; min-width: 100%; }
.mt-row { display: grid; grid-template-columns: 128px minmax(0, 1fr); gap: 8px; align-items: center; }
.mt-label { display: grid; grid-template-columns: 18px minmax(0, 1fr); grid-template-areas: "icon name" "icon sub"; align-items: center; column-gap: 4px; min-width: 0; }
.mt-icon { grid-area: icon; text-align: center; font-size: 13px; color: var(--blue); }
.mt-name { grid-area: name; font-size: 12px; font-weight: 600; color: var(--ink); line-height: 1.1; }
.mt-sub { grid-area: sub; font-size: 10px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mt-track { position: relative; height: 40px; border: 1px solid var(--line); border-radius: 8px; overflow: visible; cursor: pointer; touch-action: none; background: var(--surface2); user-select: none; -webkit-user-select: none; }
.mt-track:focus-visible { outline: 2px solid var(--blue); outline-offset: 1px; }
.mt-track:active { cursor: grabbing; }
.mt-music { background: repeating-linear-gradient(90deg, var(--surface2) 0 24px, color-mix(in srgb, var(--line) 35%, var(--surface2)) 24px 25px); }
.mt-motion-bar { position: absolute; top: 0; bottom: 0; left: 0; background: color-mix(in srgb, var(--blue) 16%, transparent); border-radius: 7px 0 0 7px; pointer-events: none; }
.mt-empty { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 10px; color: var(--muted); pointer-events: none; padding: 0 6px; text-align: center; }
.mt-motion-note { justify-content: flex-start; padding-left: 8px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mt-beat { position: absolute; top: 6px; bottom: 6px; width: 2px; margin-left: -1px; background: var(--color-accentWarm, var(--acc)); opacity: 0.75; pointer-events: none; border-radius: 1px; }
.mt-span { position: absolute; top: 7px; bottom: 7px; min-width: 2px; border-radius: 4px; background: color-mix(in srgb, var(--blue) 12%, transparent); border-left: 2px solid color-mix(in srgb, var(--blue) 45%, transparent); overflow: hidden; pointer-events: none; }
.mt-span-text { position: absolute; left: 4px; top: 50%; transform: translateY(-50%); max-width: calc(100% - 6px); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 9px; color: var(--muted); }
.mt-clip { position: absolute; top: 4px; bottom: 4px; min-width: 2px; border-radius: 4px; background: color-mix(in srgb, var(--blue) 18%, transparent); border: 1px solid color-mix(in srgb, var(--blue) 35%, transparent); overflow: hidden; cursor: pointer; }
.mt-clip.selected { outline: 2px solid var(--blue); outline-offset: 1px; }
.mt-gap { position: absolute; top: 6px; bottom: 6px; min-width: 4px; border-radius: 3px; background: color-mix(in srgb, var(--acc) 16%, transparent); border: 1px dashed color-mix(in srgb, var(--acc) 55%, transparent); overflow: hidden; cursor: pointer; }
.mt-gap.selected { outline: 2px solid var(--acc); outline-offset: 1px; background: color-mix(in srgb, var(--acc) 26%, transparent); }
.mt-key { position: absolute; top: -4px; bottom: -4px; width: 26px; margin-left: -13px; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: ew-resize; touch-action: none; }
.mt-key-dot { width: 12px; height: 12px; background: var(--ink); opacity: 0.75; transform: rotate(45deg); border-radius: 2px; }
.mt-key.current .mt-key-dot { background: var(--blue); opacity: 1; width: 14px; height: 14px; }
.mt-key.selected .mt-key-dot { background: var(--blue); opacity: 1; outline: 2px solid color-mix(in srgb, var(--blue) 50%, transparent); outline-offset: 2px; }
.mt-key-num { position: absolute; top: -14px; font: 9px var(--mono); color: var(--muted); white-space: nowrap; pointer-events: none; }
.mt-key.current .mt-key-num { color: var(--blue); }
.mt-box { position: absolute; top: 0; bottom: 0; background: color-mix(in srgb, var(--blue) 18%, transparent); border: 1px dashed var(--blue); border-radius: 4px; pointer-events: none; }
.mt-playhead { position: absolute; top: -3px; bottom: -3px; width: 2px; margin-left: -1px; background: var(--blue); pointer-events: none; }
.mt-mark { position: absolute; top: -5px; margin-left: 4px; font-size: 11px; line-height: 1; color: var(--muted); pointer-events: none; }
.mt-mark.undo { color: var(--color-warn, var(--acc)); }
.mt-mark.redo { color: var(--blue); }
.mt-mark.edit { color: var(--ink); }
.mt-info { display: flex; flex-wrap: wrap; gap: 2px 12px; font-size: 10px; color: var(--muted); min-height: 14px; }
.mt-source { color: var(--ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
.mt-sel { color: var(--blue); }
.mt-legend { display: flex; gap: 10px; flex-wrap: wrap; font-size: 10px; color: var(--muted); }
.mt-legend .lg { display: inline-block; width: 10px; height: 10px; margin-right: 3px; vertical-align: middle; font-style: normal; }
.mt-legend .lg.beat { background: var(--color-accentWarm, var(--acc)); height: 10px; width: 2px; }
.mt-legend .lg.key { background: var(--ink); transform: rotate(45deg) scale(0.7); }
.mt-legend .lg.sel { background: var(--blue); transform: rotate(45deg) scale(0.7); outline: 1px solid color-mix(in srgb, var(--blue) 50%, transparent); outline-offset: 1px; }
.mt-legend .lg.src { background: color-mix(in srgb, var(--blue) 14%, transparent); border-left: 2px solid color-mix(in srgb, var(--blue) 45%, transparent); border-radius: 2px; }
.mt-legend .lg.undo, .mt-legend .lg.redo { width: auto; height: auto; font-size: 11px; }
@media (max-width: 767px) {
  .mt-row { grid-template-columns: 84px minmax(0, 1fr); gap: 6px; }
  .mt-track { height: 48px; }
  .mt-sub { display: none; }
  .mt-name { font-size: 12px; }
  .mt-key { width: 30px; margin-left: -15px; }
  .mt-key-dot { width: 9px; height: 9px; }
  .mt-key.current .mt-key-dot { width: 12px; height: 12px; }
  .mt-hint { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .mt-wrap * { transition: none !important; }
}
</style>
