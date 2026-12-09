<script setup lang="ts">
// The base plane a view sits on: one bordered surface, optionally named so it
// reads as a landmark. Everything else composes on top of it.
defineProps<{ label?: string; tone?: "base" | "raised" }>();
</script>

<template>
  <section class="surface" :class="tone ?? 'base'" :aria-label="label">
    <slot />
  </section>
</template>

<style scoped>
.surface {
  border: 1px solid var(--line);
  background: var(--surface);
  padding: var(--s-3);
}
.surface.raised {
  background: var(--bg);
}
</style>
