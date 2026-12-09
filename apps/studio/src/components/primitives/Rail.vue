<script setup lang="ts">
// A set of destinations: nav is the landmark, and the children are commands
// that mark themselves with aria-current.
defineProps<{ label: string; orientation?: "row" | "column" }>();
</script>

<template>
  <nav class="rail" :class="orientation ?? 'row'" :aria-label="label">
    <slot />
  </nav>
</template>

<style scoped>
.rail {
  display: flex;
  gap: var(--s-1);
  flex-wrap: wrap;
}
.rail.column {
  flex-direction: column;
  flex-wrap: nowrap;
}
</style>
