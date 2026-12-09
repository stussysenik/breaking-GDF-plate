<script setup lang="ts">
// A titled block: the heading names the panel for sight and for AT, and the
// actions slot holds its controls without inventing a second heading.
import { computed, useId } from "vue";

const props = defineProps<{ title: string; id?: string }>();
const auto = useId();
const headingId = computed(() => `${props.id ?? auto}-title`);
</script>

<template>
  <section class="panel" :aria-labelledby="headingId">
    <header class="panel-head">
      <h2 :id="headingId">{{ title }}</h2>
      <slot name="actions" />
    </header>
    <slot />
  </section>
</template>

<style scoped>
.panel {
  border: 1px solid var(--line);
  background: var(--surface);
  padding: var(--s-3);
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--s-2);
  margin-bottom: var(--s-2);
}
.panel-head h2 {
  margin: 0;
  font-size: var(--t-xs);
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--muted);
}
</style>
