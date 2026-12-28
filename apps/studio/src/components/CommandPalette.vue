<script setup lang="ts">
// The command palette: the action runner. One fuzzy list over the same
// registry the console reads (every element becomes Show/Hide), plus view
// jumps and commands. It answers "what do you want to do?"; the Windows
// console is the full visibility board. It never owns state: running an item
// calls the registry or emits a view change, and the stage updates from there.
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { ui } from "../engine/ui";
import { NAV_VIEWS } from "../engine/views";
import { FONT_PRESETS, fontPreset, loadFont, saveFont } from "../engine/typography";

const emit = defineEmits<{ view: [v: string]; close: [] }>();

const q = ref("");
const active = ref(0);
const version = ref(0);
const listEl = ref<HTMLElement | null>(null);
const off = ui.subscribe(() => {
  version.value++;
});

type Item = { key: string; group: "Element" | "View" | "Command"; label: string; hint: string; run: () => void };

const items = computed<Item[]>(() => {
  version.value;
  const out: Item[] = [];
  for (const e of ui.list()) {
    out.push({
      key: `el:${e.id}`,
      group: "Element",
      label: `${e.visible ? "Hide" : "Show"} ${e.label}`,
      hint: e.id,
      run: () => ui.setVisible(e.id, !e.visible, "palette"),
    });
  }
  for (const v of NAV_VIEWS) out.push({ key: `view:${v.id}`, group: "View", label: `Go to ${v.label}`, hint: `${v.hash} · ${v.panel}`, run: () => emit("view", v.id) });
  out.push(
    { key: "cmd:console", group: "Command", label: "Open Windows console", hint: "⌘⇧U", run: () => ui.setVisible("overlay.console", true, "palette") },
    { key: "cmd:reset", group: "Command", label: "Reset layout", hint: "defaults", run: () => ui.reset() },
  );
  const currentFont = loadFont();
  for (const f of FONT_PRESETS) {
    out.push({
      key: `type:${f.id}`,
      group: "Command",
      label: `Typography: ${f.label}${f.id === currentFont ? " (current)" : ""}`,
      hint: f.note,
      run: () => saveFont(f.id),
    });
  }
  return out;
});

// Subsequence match: "td" finds "Trail dots", and every query char must land in
// order somewhere in the label or the id.
const matches = computed(() => {
  const query = q.value.trim().toLowerCase();
  const all = items.value;
  if (!query) return all.slice(0, 40);
  const hit = (text: string) => {
    let i = 0;
    for (const ch of text.toLowerCase()) if (ch === query[i]) i++;
    return i === query.length;
  };
  return all.filter((it) => hit(it.label) || hit(it.hint)).slice(0, 40);
});

watch(q, () => {
  active.value = 0;
});

watch(active, async (i) => {
  await nextTick();
  listEl.value?.querySelector<HTMLElement>(`[data-i="${i}"]`)?.scrollIntoView({ block: "nearest" });
});

function run(it?: Item) {
  const target = it ?? matches.value[active.value];
  if (!target) return;
  target.run();
  emit("close");
}

function move(d: number) {
  const n = matches.value.length;
  if (!n) return;
  active.value = (active.value + d + n) % n;
}

onMounted(() => {
  (document.getElementById("palette-input") as HTMLInputElement | null)?.focus();
});
onUnmounted(off);
</script>

<template>
  <div class="pal-backdrop" @click.self="emit('close')">
    <section class="pal" role="dialog" aria-modal="false" aria-label="Command palette">
      <input
        id="palette-input"
        v-model="q"
        class="pal-input"
        type="text"
        role="combobox"
        aria-label="Search commands"
        aria-controls="pal-list"
        :aria-expanded="true"
        :aria-activedescendant="matches[active] ? `pal-${matches[active].key}` : undefined"
        placeholder="Search elements, views, commands…"
        autocomplete="off"
        @keydown.down.prevent="move(1)"
        @keydown.up.prevent="move(-1)"
        @keydown.enter.prevent="run()"
        @keydown.esc.stop="emit('close')"
      />
      <ul id="pal-list" ref="listEl" class="pal-list" role="listbox" aria-label="Matches">
        <li
          v-for="(it, i) in matches"
          :id="`pal-${it.key}`"
          :key="it.key"
          class="pal-item"
          :data-i="i"
          :data-active="i === active"
          role="option"
          :aria-selected="i === active"
          @mousemove="active = i"
          @click="run(it)"
        >
          <span class="pal-label">{{ it.label }}</span>
          <span class="pal-hint">{{ it.group }} · {{ it.hint }}</span>
        </li>
        <li v-if="!matches.length" class="pal-item pal-empty">No match for “{{ q }}”.</li>
      </ul>
      <footer class="pal-foot"><span>↑↓ move</span><span>↵ run</span><span>esc close</span></footer>
    </section>
  </div>
</template>

<style scoped>
.pal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding-top: 12vh;
  background: rgb(0 0 0 / 0.18);
}
.pal {
  width: min(560px, calc(100vw - 32px));
  background: var(--surface);
  color: var(--ink);
  border: 1px solid var(--line);
  border-radius: 8px;
  box-shadow: 0 18px 48px rgb(0 0 0 / 0.3);
  overflow: hidden;
}
.pal-input {
  width: 100%;
  box-sizing: border-box;
  padding: 12px 14px;
  font: inherit;
  font-size: 14px;
  background: transparent;
  color: var(--ink);
  border: 0;
  border-bottom: 1px solid var(--hair);
  outline: none;
}
.pal-list {
  list-style: none;
  margin: 0;
  padding: 4px;
  max-height: min(420px, 50vh);
  overflow: auto;
}
.pal-item {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12px;
  padding: 7px 10px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
}
.pal-item[data-active="true"] {
  background: var(--surface2);
  outline: 1px solid var(--hair);
}
.pal-hint {
  font-family: var(--mono);
  font-size: 10px;
  color: var(--muted);
  white-space: nowrap;
}
.pal-empty {
  color: var(--muted);
  cursor: default;
}
.pal-foot {
  display: flex;
  gap: 14px;
  padding: 7px 14px;
  border-top: 1px solid var(--hair);
  font-size: 10px;
  color: var(--muted);
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
@media (prefers-reduced-motion: no-preference) {
  .pal {
    animation: pal-in 110ms ease-out;
  }
  @keyframes pal-in {
    from {
      opacity: 0;
      transform: translateY(-6px);
    }
  }
}
</style>
