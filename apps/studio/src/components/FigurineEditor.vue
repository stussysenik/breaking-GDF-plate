<script setup lang="ts">
// Mold the figurine: a front-view point skeleton you can drag, with depth on a
// slider and the tree editable (add child, connect, delete). Every commit is
// validated first; a skeleton that would not walk from one root is never saved.
import { computed, ref } from "vue";
import { addPoint, loadFigurine, moldTo, removePoint, reparent, resetFigurine, saveFigurine, validate, type Figurine, type Vec3 } from "../engine/figurine";

const fig = ref<Figurine>(loadFigurine());
const selected = ref<string>(fig.value.points[0]?.name ?? "spine");
const connectTo = ref<string>("");
const mirror = ref(true);
const note = ref<string>("");
const report = computed(() => validate(fig.value));
const byName = computed(() => new Map(fig.value.points.map((p) => [p.name, p])));
const point = computed(() => byName.value.get(selected.value) ?? null);
const bones = computed(() =>
  fig.value.points.flatMap((p) => {
    const a = p.parent ? byName.value.get(p.parent) : undefined;
    return a ? [{ name: p.name, a, b: p }] : [];
  }),
);

// Front view: X across, Z up (SVG y is flipped), units are meters.
const VB = { x: -0.95, y: -2.15, w: 1.9, h: 2.25 };
const svg = ref<SVGSVGElement | null>(null);
let drag: string | null = null;

function toSvg(ev: PointerEvent): { x: number; z: number } | null {
  const m = svg.value?.getScreenCTM();
  if (!m) return null;
  const pt = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(m.inverse());
  return { x: pt.x, z: -pt.y };
}

function commit(next: Figurine, what: string) {
  const r = validate(next);
  if (r.ok) {
    note.value = saveFigurine(next) ? `${what} · saved` : `${what} · not saved: storage unavailable or full`;
  } else {
    note.value = `${what} · not saved: ${r.errors[0]}`;
  }
}

function down(ev: PointerEvent, name: string) {
  selected.value = name;
  drag = name;
  try { (ev.currentTarget as Element).setPointerCapture(ev.pointerId); } catch { /* synthetic pointer: capture is unavailable, drag still works */ }
  ev.preventDefault();
}
function move(ev: PointerEvent) {
  if (!drag) return;
  const at = toSvg(ev);
  const p = byName.value.get(drag);
  if (!at || !p) return;
  const next = moldTo(fig.value, drag, [at.x, p.pos[1], at.z], mirror.value);
  if (next) fig.value = next;
}
function up() {
  if (!drag) return;
  drag = null;
  commit(fig.value, "moved");
}

const mm = (v: number) => Math.round(v * 1000);
function setAxis(axis: 0 | 1 | 2, valueMm: number) {
  const p = point.value;
  if (!p || !Number.isFinite(valueMm)) return;
  const pos = [...p.pos] as Vec3;
  pos[axis] = valueMm / 1000;
  const next = moldTo(fig.value, p.name, pos, mirror.value);
  if (next) {
    fig.value = next;
    commit(next, "point moved");
  }
}

function addChild() {
  const p = point.value;
  if (!p) return;
  const parent = byName.value.get(p.parent ?? "");
  const pos: Vec3 = parent
    ? [(p.pos[0] + parent.pos[0]) / 2, (p.pos[1] + parent.pos[1]) / 2, (p.pos[2] + parent.pos[2]) / 2]
    : [p.pos[0] + 0.05, p.pos[1], p.pos[2]];
  let name = `${p.name}.tip`;
  for (let i = 2; byName.value.has(name); i++) name = `${p.name}.tip${i}`;
  const next = addPoint(fig.value, name, p.name, pos);
  if (next) {
    fig.value = next;
    selected.value = name;
    commit(next, `added ${name}`);
  }
}

function connect() {
  const next = reparent(fig.value, selected.value, connectTo.value || null);
  if (next) {
    fig.value = next;
    commit(next, "reparented");
  } else {
    note.value = "connect refused (would close a cycle, or unknown point)";
  }
}

function remove() {
  const next = removePoint(fig.value, selected.value);
  if (next) {
    fig.value = next;
    selected.value = next.points[0]?.name ?? "";
    commit(next, "point removed");
  } else {
    note.value = "the root cannot be removed";
  }
}

function reset() {
  fig.value = resetFigurine();
  selected.value = fig.value.points[0]?.name ?? "";
  note.value = "reset to the bundled Rigify skeleton";
}
</script>

<template>
  <div class="fig">
    <div class="muted">Front view · X across, Z up · drag a point to mold · <span class="tabular">{{ fig.points.length }}</span> points · <label><input id="fig-mirror" name="fig-mirror" type="checkbox" v-model="mirror" /> mirror L/R</label></div>
    <svg
      ref="svg"
      :viewBox="`${VB.x} ${VB.y} ${VB.w} ${VB.h}`"
      role="img"
      aria-label="Figurine front view; drag points to mold the skeleton"
      class="plate"
      @pointermove="move"
      @pointerup="up"
      @pointercancel="up"
    >
      <line x1="0" :x2="0" y1="-2.15" y2="0.1" stroke="var(--hair)" stroke-width="1" stroke-dasharray="2 4" vector-effect="non-scaling-stroke" />
      <g>
        <line
          v-for="b in bones"
          :key="b.name"
          :x1="b.a.pos[0]" :y1="-b.a.pos[2]" :x2="b.b.pos[0]" :y2="-b.b.pos[2]"
          stroke="var(--line)" stroke-width="1" vector-effect="non-scaling-stroke"
        />
      </g>
      <g>
        <circle
          v-for="p in fig.points"
          :key="p.name"
          :cx="p.pos[0]" :cy="-p.pos[2]"
          :r="p.name === selected ? 0.022 : 0.015"
          :fill="p.name === selected ? 'var(--blue)' : 'var(--ink)'"
          fill-opacity="0.85"
          stroke="var(--surface)" stroke-width="0.5"
          vector-effect="non-scaling-stroke"
          class="pt"
          :aria-label="p.name"
          @pointerdown="down($event, p.name)"
        >
          <title>{{ p.name }}</title>
        </circle>
      </g>
    </svg>

    <label class="muted">Point
      <select id="fig-point" name="fig-point" v-model="selected" class="field">
        <option v-for="p in fig.points" :key="p.name" :value="p.name">{{ p.name }}</option>
      </select>
    </label>

    <template v-if="point">
      <div class="axes">
        <label v-for="(ax, ai) in ['X', 'Y', 'Z']" :key="ax" class="muted axis">
          <span class="tabular">{{ ax }}</span>
          <input
            :id="`fig-axis-${ax}`" :name="`fig-axis-${ax}`"
            type="number" step="1" :value="mm(point.pos[ai])"
            class="field"
            @change="setAxis(ai as 0 | 1 | 2, Number(($event.target as HTMLInputElement).value))"
          />
          <span class="muted">mm</span>
        </label>
      </div>
      <label class="muted">Depth (Y) <span class="tabular">{{ mm(point.pos[1]) }} mm</span>
        <input id="fig-depth" name="fig-depth" type="range" min="-800" max="800" step="1" :value="mm(point.pos[1])" @input="setAxis(1, Number(($event.target as HTMLInputElement).value))" />
      </label>
      <div class="row">
        <Button size="small" severity="secondary" class="cmd" @click="addChild">Add child</Button>
        <Button size="small" severity="secondary" class="cmd" @click="remove">Delete</Button>
      </div>
      <div class="row">
        <select id="fig-parent" name="fig-parent" v-model="connectTo" class="field" aria-label="New parent">
          <option value="">(make root)</option>
          <option v-for="p in fig.points" :key="p.name" :value="p.name">{{ p.name }}</option>
        </select>
        <Button size="small" severity="secondary" class="cmd" @click="connect">Connect</Button>
      </div>
    </template>

    <div class="row">
      <Button size="small" severity="secondary" class="cmd" @click="reset">Reset to Rigify</Button>
      <span class="muted tabular">{{ report.facts.points }} pts · {{ report.facts.height.toFixed(2) }} m · {{ report.facts.pairs }} pairs · mirror {{ (report.facts.worstMirror * 1000).toFixed(1) }} mm</span>
    </div>
    <div v-if="!report.ok" class="muted err">{{ report.errors.slice(0, 3).join(" · ") }}</div>
    <div v-if="note" class="muted">{{ note }}</div>
  </div>
</template>

<style scoped>
.fig { display: grid; gap: 8px; }
.plate { width: 100%; aspect-ratio: 1.9 / 2.25; background: var(--surface); border: 1px solid var(--hair); touch-action: none; user-select: none; }
.pt { cursor: grab; }
.pt:active { cursor: grabbing; }
.field { background: var(--bg); color: var(--ink); border: 1px solid var(--line); padding: 4px; margin-left: 6px; }
.axes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
.axis { display: flex; align-items: center; gap: 4px; font-size: 11px; }
.axis .field { width: 100%; margin-left: 0; }
.row { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
.err { color: var(--danger); }
input[type="range"] { width: 100%; }
</style>
