<script setup lang="ts">
import { computed } from "vue";
const props = defineProps<{ force?: number[][][]; label?: string; frame?: number }>();
const tiles = computed(() => {
  const out = Array(9).fill(0);
  const force = props.force;
  if (!force) return out;
  // A frame shows that frame's real tile sums; without one, the peak per tile.
  const rows = props.frame == null
    ? force
    : [force[Math.max(0, Math.min(force.length - 1, Math.floor(props.frame)))]];
  for (const fr of rows) for (let t = 0; t < Math.min(9, fr?.length ?? 0); t++) {
    const sum = (fr[t] || []).reduce((a: number, v: number) => a + (+v || 0), 0);
    if (sum > out[t]) out[t] = sum;
  }
  return out.map((v: number) => Math.round(v));
});
const has = computed(() => !!(props.force && props.force.length));
const max = computed(() => Math.max(1, ...tiles.value));
</script>

<template>
  <div>
    <div class="muted" style="margin-bottom:6px">{{ label || '3x3 peak tile load (real force grid)' }}</div>
    <div class="tiles">
      <div v-for="(v, t) in tiles" :key="t" class="tile" :style="{ background: has ? `color-mix(in srgb, var(--color-accentWarm) ${Math.round((v/max)*35)}%, var(--bg))` : 'var(--bg)' }">
        <div class="k">T0{{ t }}</div>
        <div class="v tabular">{{ has ? v + ' N' : '—' }}</div>
      </div>
    </div>
  </div>
</template>
