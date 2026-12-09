<script setup lang="ts">
// One cell of a readout: the group carries the spoken name, the number is the
// visible value, and a missing number stays an em dash.
defineProps<{ label: string; value?: number | null; unit?: string }>();
</script>

<template>
  <div class="tile" role="group" :aria-label="`${label}: ${value == null ? 'no data' : value}${unit ? ' ' + unit : ''}`">
    <span class="tile-k">{{ label }}</span>
    <span class="tile-v tabular">{{ value == null ? "—" : value }}<span v-if="unit && value != null" class="tile-u">{{ unit }}</span></span>
  </div>
</template>

<style scoped>
.tile {
  display: grid;
  gap: 2px;
  padding: var(--s-1) var(--s-2);
  border: 1px solid var(--hair);
  background: var(--bg);
  min-width: 64px;
}
.tile-k {
  font-size: var(--t-xs);
  color: var(--muted);
}
.tile-v {
  font-size: var(--t-sm);
}
.tile-u {
  margin-left: 2px;
  color: var(--muted);
  font-size: var(--t-xs);
}
</style>
