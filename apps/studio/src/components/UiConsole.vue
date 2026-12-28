<script setup lang="ts">
// The Windows console: the visibility board. Every registered element,
// grouped by the page it lives on, with a checkbox that takes effect in the
// same tick. It answers "what is on screen?" and runs nothing; the command
// palette is the action side of the same registry.
import { computed, nextTick, onMounted, onUnmounted, ref } from "vue";
import Select from "primevue/select";
import { ui } from "../engine/ui";
import type { UiLogEntry, UiRegion } from "../engine/uiRegistry";
import { FONT_PRESETS, fontPreset, loadFont, saveFont, TYPE_EVENT, type FontPreset } from "../engine/typography";

const q = ref("");
const version = ref(0);
const announced = ref("");
const searchEl = ref<HTMLInputElement | null>(null);
const fontId = ref(loadFont());
const fontOptions = FONT_PRESETS;

function setFont(id: string) {
  fontId.value = fontPreset(id).id;
  saveFont(fontId.value);
  announced.value = `Typography ${fontPreset(fontId.value).label}`;
}

const REGION_ORDER: UiRegion[] = ["stage", "timeline", "sidebar", "rail", "hud", "modeler", "overlay", "console"];
const REGION_LABEL: Record<UiRegion, string> = {
  stage: "Stage",
  rail: "Rail",
  sidebar: "Sidebar",
  hud: "HUD",
  timeline: "Timeline",
  console: "Console",
  overlay: "Overlay",
  modeler: "Modeler",
};

const off = ui.subscribe(() => {
  version.value++;
});
function onType() { fontId.value = loadFont(); }
window.addEventListener(TYPE_EVENT, onType);

onMounted(async () => {
  await nextTick();
  searchEl.value?.focus();
});

onUnmounted(() => { off(); window.removeEventListener(TYPE_EVENT, onType); });

const entries = computed(() => {
  version.value; // re-read the registry on every change
  const text = q.value.trim().toLowerCase();
  return ui.list().filter((e) => !text || e.id.toLowerCase().includes(text) || e.label.toLowerCase().includes(text));
});

const groups = computed(() =>
  REGION_ORDER.map((region) => ({
    region,
    label: REGION_LABEL[region],
    items: entries.value.filter((e) => e.region === region),
  })).filter((g) => g.items.length),
);

const counts = computed(() => {
  version.value;
  const all = ui.list();
  return { shown: all.filter((e) => e.visible).length, total: all.length };
});

const recent = computed<UiLogEntry[]>(() => {
  version.value;
  return ui.log().slice(-4).reverse();
});

function toggle(id: string, label: string, on: boolean) {
  ui.setVisible(id, on, "console");
  announced.value = `${label} ${on ? "shown" : "hidden"}`;
}

function clearLog() {
  ui.reset();
  announced.value = "Layout reset to defaults";
}
</script>

<template>
  <section class="uiwin" role="dialog" aria-modal="false" aria-label="Windows console">
    <header class="uiwin-head">
      <h2>Windows</h2>
      <span class="muted tabular">{{ counts.shown }} / {{ counts.total }}</span>
      <input
        ref="searchEl"
        v-model="q"
        class="uiwin-search"
        type="search"
        placeholder="Search elements…"
        aria-label="Search registered elements"
        @keydown.esc.stop="ui.setVisible('overlay.console', false, 'escape')"
      />
      <Button text rounded size="small" class="uiwin-x" aria-label="Close the Windows console" title="Close (Esc)" @click="ui.setVisible('overlay.console', false, 'close')">×</Button>
    </header>

    <div class="uiwin-body">
      <section v-for="g in groups" :key="g.region" class="uiwin-group" :aria-label="g.label">
        <h3>
          {{ g.label }}
          <span class="muted tabular">{{ g.items.filter((e) => e.visible).length }}/{{ g.items.length }}</span>
        </h3>
        <label v-for="e in g.items" :key="e.id" class="uiwin-row" :data-on="e.visible">
          <input type="checkbox" :checked="e.visible" @change="toggle(e.id, e.label, ($event.target as HTMLInputElement).checked)" />
          <span class="uiwin-label">{{ e.label }}</span>
          <span class="uiwin-id">{{ e.id }}</span>
        </label>
      </section>
      <p v-if="!groups.length" class="muted uiwin-empty">No element matches “{{ q }}”.</p>

      <section class="uiwin-group uiwin-typo" aria-label="Typography">
        <h3>Typography <span class="muted">{{ fontPreset(fontId).label }}</span></h3>
        <div class="uiwin-typo-row">
          <Select
            :model-value="fontId"
            :options="fontOptions"
            option-label="label"
            option-value="id"
            aria-label="Typography"
            class="uiwin-font"
            @update:model-value="(v: string) => setFont(v)"
          >
            <template #value="{ value }">
              <span class="font-opt" :style="{ fontFamily: fontPreset(value).family }">
                {{ fontPreset(value).label }}
              </span>
            </template>
            <template #option="{ option }">
              <div class="font-opt" :style="{ fontFamily: (option as FontPreset).family }">
                <span class="font-opt-label">{{ (option as FontPreset).label }}</span>
                <span class="font-opt-note">{{ (option as FontPreset).note }}</span>
              </div>
            </template>
          </Select>
          <p class="muted uiwin-typo-note">Applies to the whole studio.</p>
        </div>
      </section>
    </div>

    <footer class="uiwin-foot">
      <div class="uiwin-log" aria-label="Recent settings">
        <div v-for="(l, i) in recent" :key="`${l.at}-${i}`" class="uiwin-logrow">
          <span class="tabular muted">{{ new Date(l.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) }}</span>
          <span>{{ l.id }}</span>
          <span class="muted">{{ l.to ? "shown" : "hidden" }} · {{ l.why || "change" }}</span>
        </div>
        <div v-if="!recent.length" class="muted">No changes yet.</div>
      </div>
      <Button size="small" severity="secondary" class="cmd" title="Every element back to its default visibility" @click="clearLog">Reset layout</Button>
    </footer>

    <p class="sr-only" aria-live="polite">{{ announced }}</p>
  </section>
</template>

<style scoped>
.uiwin {
  position: fixed;
  top: 56px;
  right: 12px;
  width: min(340px, calc(100vw - 24px));
  max-height: calc(100vh - 80px);
  display: flex;
  flex-direction: column;
  background: var(--surface);
  color: var(--ink);
  border: 1px solid var(--line);
  border-radius: 6px;
  box-shadow: 0 12px 32px rgb(0 0 0 / 0.25);
  z-index: 40;
  font-size: 12px;
}
.uiwin-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px;
  border-bottom: 1px solid var(--hair);
}
.uiwin-head h2 {
  margin: 0;
  font-size: 12px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.uiwin-search {
  flex: 1;
  min-width: 0;
  background: var(--bg);
  color: var(--ink);
  border: 1px solid var(--line);
  border-radius: 4px;
  padding: 4px 8px;
  font: inherit;
}
.uiwin-search:focus-visible,
.uiwin-x:focus-visible,
.uiwin-row input:focus-visible {
  outline: 2px solid var(--blue);
  outline-offset: 1px;
}
.uiwin-x {
  background: none;
  border: 0;
  color: var(--muted);
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 4px;
}
.uiwin-x:hover {
  color: var(--ink);
}
.uiwin-body {
  overflow: auto;
  padding: 6px 0;
}
.uiwin-group h3 {
  display: flex;
  justify-content: space-between;
  margin: 10px 12px 4px;
  font-size: 10px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--muted);
  font-weight: 600;
}
.uiwin-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 12px;
  cursor: pointer;
}
.uiwin-row:hover {
  background: var(--surface2);
}
.uiwin-row[data-on="false"] .uiwin-label {
  color: var(--muted);
}
.uiwin-label {
  flex: 1;
}
.uiwin-id {
  font-family: var(--mono);
  font-size: 10px;
  color: var(--muted);
}
.uiwin-empty {
  padding: 8px 12px;
}
.uiwin-typo {
  border-top: 1px solid var(--hair);
  padding-bottom: 8px;
}
.uiwin-typo-row {
  padding: 4px 12px 0;
  display: grid;
  gap: 6px;
}
.uiwin-font {
  width: 100%;
}
.font-opt {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
}
.font-opt-label {
  font-size: 13px;
}
.font-opt-note {
  font-size: 10px;
  color: var(--muted);
  font-family: var(--mono);
}
.uiwin-typo-note {
  margin: 0;
  font-size: 11px;
}
.uiwin-foot {
  border-top: 1px solid var(--hair);
  padding: 8px 12px;
  display: grid;
  gap: 6px;
}
.uiwin-log {
  display: grid;
  gap: 2px;
  max-height: 72px;
  overflow: auto;
}
.uiwin-logrow {
  display: flex;
  gap: 6px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}
@media (prefers-reduced-motion: no-preference) {
  .uiwin {
    animation: uiw-in 120ms ease-out;
  }
  @keyframes uiw-in {
    from {
      opacity: 0;
      transform: translateY(-4px);
    }
  }
}
</style>
