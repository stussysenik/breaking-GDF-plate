<script setup lang="ts">
// The Body (Pose controls) panel rebuilt from primitives with fixture values:
// the owner compares it against the legacy sidebar before anything moves.
import { ref } from "vue";
import { Command, Panel, Pill, Row, Segmented, Slider, Value } from "../components/primitives";

const joint = ref(4);
const locked = ref(false);
const ease = ref("smooth");
const x = ref(-120);
const y = ref(0);
const z = ref(410);
const curves = ["linear", "smooth", "ease", "hold"].map((c) => ({ value: c, label: c }));
</script>

<template>
  <Panel title="Pose controls" style="max-width: 360px">
    <Row label="Record"><Value>CMU 85_05</Value></Row>
    <Row label="Licence"><Value tone="muted">research only</Value></Row>
    <Row label="Regime"><Value>downward / inverted</Value></Row>
    <Row label="Frames"><Value>1634</Value></Row>
    <Row label="FPS"><Value>120</Value></Row>

    <div class="stack">
      <Slider v-model="x" label="X" :min="-1200" :max="1200" unit="mm" />
      <Slider v-model="y" label="Y" :min="-1200" :max="1200" unit="mm" />
      <Slider v-model="z" label="Z" :min="-1200" :max="1200" unit="mm" />
    </div>

    <div class="line">
      <span class="muted">Ease</span>
      <Segmented v-model="ease" label="Ease curve" name="ease" :options="curves" />
      <Pill tone="ok">{{ ease }}</Pill>
    </div>

    <div class="line">
      <Command label="X-">X-</Command>
      <Command label="X+">X+</Command>
      <Command label="Y-">Y-</Command>
      <Command label="Y+">Y+</Command>
      <Command label="Z-">Z-</Command>
      <Command label="Z+">Z+</Command>
    </div>

    <div class="line">
      <Command :pressed="locked" @run="locked = !locked">{{ locked ? "Unlock" : "Lock" }}</Command>
      <Pill :tone="locked ? 'warn' : 'base'">{{ locked ? `locked: ${joint}` : "no locks" }}</Pill>
    </div>
  </Panel>
</template>

<style scoped>
.stack {
  display: grid;
  gap: var(--s-2);
  margin: var(--s-3) 0;
}
.line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--s-1);
  margin-top: var(--s-2);
}
.muted {
  color: var(--muted);
  font-size: var(--t-sm);
}
</style>
