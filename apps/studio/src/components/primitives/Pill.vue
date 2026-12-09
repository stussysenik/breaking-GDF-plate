<script setup lang="ts">
// A short status chip: the text is the whole message, the tone only reinforces
// it, so colour is never the only carrier.
defineProps<{ tone?: "base" | "muted" | "ok" | "warn" }>();
</script>

<template>
  <span class="pill" :class="tone ?? 'base'"><slot /></span>
</template>

<style scoped>
.pill {
  display: inline-block;
  border: 1px solid var(--line);
  border-radius: 999px;
  padding: 2px 8px;
  font-size: var(--t-xs);
  color: var(--muted);
  background: var(--bg);
  font-family: var(--mono);
}
.pill.ok {
  color: var(--run);
  border-color: var(--run);
}
.pill.warn {
  color: var(--acc);
  border-color: var(--acc);
}
</style>
