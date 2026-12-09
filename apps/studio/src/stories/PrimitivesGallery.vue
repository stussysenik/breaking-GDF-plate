<script setup lang="ts">
// Every primitive in one composition: the kit's own contact sheet.
import { ref } from "vue";
import { Command, Key, Panel, Pill, Playhead, Rail, Row, Segmented, Slider, Surface, Tile, Value } from "../components/primitives";

const peels = ref(3);
const theme = ref("light");
const themes = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];
</script>

<template>
  <Surface label="Primitive gallery" style="max-width: 560px; display: grid; gap: 12px">
    <Rail label="Views">
      <Command current>Studio</Command>
      <Command>Deck</Command>
      <Command pressed>Snap</Command>
      <Command disabled>Offline</Command>
    </Rail>

    <div class="strip">
      <Key :frame="0" active />
      <Key :frame="18" />
      <Key :frame="44" />
      <Key :frame="90" />
      <Playhead :pct="30" />
    </div>

    <div class="tiles">
      <Tile label="HEEL" :value="12" unit="N" />
      <Tile label="ANKLE" :value="470" unit="N" />
      <Tile label="HAND" :value="null" unit="N" />
    </div>

    <div class="line">
      <Pill>base</Pill>
      <Pill tone="ok">pass</Pill>
      <Pill tone="warn">fail</Pill>
      <Pill tone="muted">muted</Pill>
    </div>

    <Slider v-model="peels" label="Peels" :min="0" :max="8" />
    <Segmented v-model="theme" label="Theme" name="theme" :options="themes" />

    <Panel title="Readout">
      <Row label="Load"><Value unit="N">906</Value></Row>
      <Row label="CoP"><Value unit="mm">338.5</Value></Row>
      <Row label="Gate"><Value tone="hot">FAIL</Value></Row>
    </Panel>
  </Surface>
</template>

<style scoped>
.strip {
  position: relative;
  height: 24px;
  border-bottom: 1px solid var(--line);
  display: flex;
  align-items: flex-end;
  gap: 10px;
  padding-bottom: 4px;
}
.tiles {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.line {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
</style>
