<script setup lang="ts">
// A number with its unit, tabular so digits do not jump. The unit is part of
// the accessible text, not a pseudo-element.
defineProps<{ unit?: string; tone?: "base" | "muted" | "hot" }>();
</script>

<template>
  <span class="value tabular" :class="tone ?? 'base'"><slot />{{ unit ? ` ${unit}` : "" }}</span>
</template>

<style scoped>
.value {
  font-size: var(--t-sm);
}
.value.muted {
  color: var(--muted);
}
.value.hot {
  color: var(--acc);
}
</style>
