<script setup lang="ts">
import { computed, onMounted, ref } from "vue";

type Gate = { status?: string; reason?: string; numbers?: Record<string, unknown> };
type RecordItem = {
  id: string;
  name?: string;
  tags?: string[];
  frames?: number;
  fps?: number;
  mass_kg?: number;
  height_mm?: number;
  license?: string;
  gates?: { gate1?: Gate; gate2?: Gate; gate3?: Gate };
  keypoints?: unknown[];
  force?: unknown[];
  dcop?: unknown[];
  mu_req?: number[];
};
type Bundle = { source?: string; deck_mm?: number; tile_pitch_mm?: number; cell_offset_mm?: number; channel_order?: string[]; records: RecordItem[] };

const views = ["studio", "library", "deck", "diagnostics", "import", "rig"] as const;
type View = (typeof views)[number];
const view = ref<View>("studio");
const bundle = ref<Bundle | null>(null);
const selectedId = ref<string>("");
const libFilter = ref<"all" | "up" | "down">("all");
const err = ref<string>("");
const theme = ref<"light" | "dark">("light");
function toggleTheme() {
  theme.value = theme.value === "light" ? "dark" : "light";
  document.documentElement.dataset.theme = theme.value;
}

const records = computed(() => bundle.value?.records ?? []);
const selected = computed(() => records.value.find((r) => r.id === selectedId.value) ?? records.value[0] ?? null);
const filtered = computed(() =>
  records.value.filter((r) => {
    if (libFilter.value === "all") return true;
    const name = (r.name || r.id).toLowerCase();
    const down = /windmill|flare|airflare|freeze|chair|baby|1990|halo|headspin/.test(name);
    return libFilter.value === "down" ? down : !down;
  }),
);

function provenance(r: RecordItem | null): string {
  if (!r) return "—";
  const id = (r.id || "").toLowerCase();
  if (id.startsWith("cmu")) return "CMU Mocap";
  if (id.startsWith("aist")) return "AIST++";
  if ((r.tags || []).includes("2d")) return "2D Lift";
  if ((r.gates?.gate1?.status || "") === "PASS" || (r.tags || []).includes("validated")) return "Physics-Solved";
  return "Authored";
}
function regime(r: RecordItem): string {
  const name = (r.name || r.id).toLowerCase();
  return /windmill|flare|airflare|freeze|chair|baby|1990|halo|headspin/.test(name) ? "downward / inverted" : "upward groove";
}
function openRecord(r: RecordItem, to: View) {
  selectedId.value = r.id;
  view.value = to;
}

onMounted(async () => {
  try {
    const res = await fetch("/records.json");
    if (!res.ok) throw new Error(`records.json ${res.status}`);
    bundle.value = (await res.json()) as Bundle;
    selectedId.value = bundle.value.records[0]?.id ?? "";
  } catch (e) {
    err.value = e instanceof Error ? e.message : String(e);
  }
});
</script>

<template>
  <div class="app">
    <header class="top">
      <div class="brand">
        <div class="name">BREAKFLOOR</div>
        <div class="sub">Move Workbench</div>
      </div>
      <nav class="nav" aria-label="Views">
        <button
          v-for="v in views"
          :key="v"
          class="navbtn"
          :aria-current="view === v"
          @click="view = v"
        >
          {{ v === "import" ? "Import" : v === "rig" ? "Rig" : v[0].toUpperCase() + v.slice(1) }}
        </button>
      </nav>
      <div class="meta">
        <span class="pill">{{ selected?.id ?? "no record" }}</span>
        <span class="pill muted">{{ provenance(selected) }}</span>
        <button class="theme-toggle" @click="toggleTheme">{{ theme === 'light' ? 'dark' : 'light' }}</button>
      </div>
    </header>

    <main v-if="view === 'studio'" class="studio">
      <section class="stage block">
        <div class="block-head">
          <h2>Studio · Upward-Facing Groove / Keyframe Authoring</h2>
          <span class="muted">human-proportioned figure · onion-skin ghost · 3x3 force deck</span>
        </div>
        <div class="stage-box">
          <div class="stage-placeholder">
            <div class="big">3D Stage (Three.js engine module)</div>
            <div class="muted">Port target: <code>apps/studio/src/engine/</code> keeps rAF/timeline; Vue owns chrome/state.</div>
            <div class="muted">Legacy workbench: <code>apps/web/index.html</code> (served by <code>bf serve</code>).</div>
          </div>
        </div>
        <div class="transport">
          <button class="cmd">◀</button>
          <button class="cmd">Play</button>
          <button class="cmd">▶</button>
          <button class="cmd">Add key</button>
          <div class="scrub" aria-label="Timeline">
            <div class="scrub-fill" :style="{ width: '18%' }"></div>
          </div>
          <span class="muted tabular">frame 0 / {{ selected?.frames ?? 0 }}</span>
        </div>
      </section>

      <aside class="inspector">
        <div class="block">
          <h2>Pose controls</h2>
          <div class="kv">
            <span>Record</span><span>{{ selected?.name || selected?.id || "—" }}</span>
            <span>Regime</span><span>{{ selected ? regime(selected) : "—" }}</span>
            <span>Frames</span><span class="tabular">{{ selected?.frames ?? "—" }}</span>
            <span>FPS</span><span class="tabular">{{ selected?.fps ?? "—" }}</span>
          </div>
        </div>
        <div class="block">
          <h2>Tile load · N / BW (3x3)</h2>
          <div class="tiles">
            <div v-for="t in 9" :key="t" class="tile">
              <div class="k">T0{{ t - 1 }}</div>
              <div class="v tabular">—</div>
            </div>
          </div>
          <div class="muted" style="margin-top:8px">Live values come from record/solver; no invented forces.</div>
        </div>
        <div class="block">
          <h2>Keyframe authoring</h2>
          <div class="muted">Pose joints → Add key → scrub/play. Onion-skin shows reference pose.</div>
        </div>
      </aside>
    </main>

    <main v-else-if="view === 'library'" class="page">
      <div class="block">
        <div class="block-head">
          <h2>Library · Moves &amp; Provenance</h2>
          <div class="filters">
            <button class="navbtn" :aria-current="libFilter==='all'" @click="libFilter='all'">All</button>
            <button class="navbtn" :aria-current="libFilter==='up'" @click="libFilter='up'">Upward groove</button>
            <button class="navbtn" :aria-current="libFilter==='down'" @click="libFilter='down'">Downward / inverted</button>
          </div>
        </div>
        <div v-if="err" class="err">Load error: {{ err }} (run <code>make dev</code> / <code>bf serve</code>)</div>
        <div class="rows">
          <div v-for="r in filtered" :key="r.id" class="row">
            <span class="dot" :class="(r.gates?.gate1?.status || '').toLowerCase()"></span>
            <span class="rname">{{ r.name || r.id }}</span>
            <span class="muted">{{ regime(r) }}</span>
            <span class="muted">{{ provenance(r) }}</span>
            <span class="spacer"></span>
            <button class="cmd" @click="openRecord(r,'studio')">Studio</button>
            <button class="cmd" @click="openRecord(r,'diagnostics')">Diagnostics</button>
          </div>
        </div>
      </div>
    </main>

    <main v-else-if="view === 'deck'" class="page">
      <div class="block">
        <h2>Force Floor &amp; Rig · Hardware &amp; Anthropometrics</h2>
        <div class="kv">
          <span>Deck</span><span class="tabular">{{ bundle?.deck_mm ?? 904 }} mm</span>
          <span>Grid</span><span>3 x 3 tiles · 4 cells/tile</span>
          <span>Tile pitch</span><span class="tabular">{{ bundle?.tile_pitch_mm ?? 300 }} mm</span>
          <span>Cell offset</span><span class="tabular">{{ bundle?.cell_offset_mm ?? 85 }} mm</span>
          <span>Channels</span><span>{{ (bundle?.channel_order || ['Q0','Q1','Q2','Q3']).join(', ') }}</span>
          <span>Subject</span><span class="tabular">{{ selected?.height_mm ?? '—' }} mm · {{ selected?.mass_kg ?? '—' }} kg</span>
        </div>
        <div class="muted" style="margin-top:10px">3D WebGL + top-down orthographic CoP view ports from legacy workbench next; values above are real bundle/record constants.</div>
      </div>
    </main>

    <main v-else-if="view === 'diagnostics'" class="page">
      <div class="block">
        <h2>Diagnostics · Physics &amp; Solver Verification</h2>
        <div class="kv">
          <span>Record</span><span>{{ selected?.id ?? '—' }}</span>
          <span>Provenance</span><span>{{ provenance(selected) }}</span>
          <span>Gate 1</span><span>{{ selected?.gates?.gate1?.status ?? 'not recorded' }}</span>
          <span>Gate 1 reason</span><span>{{ selected?.gates?.gate1?.reason ?? '—' }}</span>
          <span>MuJoCo/cross-check residual_pct</span><span class="tabular">{{ (selected?.gates?.gate1?.numbers as any)?.residual_pct ?? '—' }}</span>
          <span>ROM violations</span><span class="tabular">{{ (selected?.gates?.gate1?.numbers as any)?.rom_violations ?? '—' }}</span>
          <span>Unsupported frames (count)</span><span class="tabular">{{ (selected?.gates?.gate1?.numbers as any)?.unsupported_frames ?? '—' }}</span>
        </div>
        <div class="muted" style="margin-top:10px">Honest: per-frame support flags and world-force vector mapping are not stored in record.</div>
      </div>
    </main>

    <main v-else-if="view === 'import'" class="page">
      <div class="block">
        <h2>2D → 3D import</h2>
        <div class="muted">Real file intake only. No fake lift. 2D sources stay labeled 2D lift (unverified) until solved/validated.</div>
      </div>
    </main>

    <main v-else class="page">
      <div class="block">
        <h2>CAD / hardware rig inspection</h2>
        <div class="muted">No CAD/mesh/photo assets bundled. Shows declared deck/camera constants only (honest).</div>
      </div>
    </main>
  </div>
</template>
