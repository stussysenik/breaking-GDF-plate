<script setup lang="ts">
import { computed, onScopeDispose, ref } from "vue";
import { jobs } from "../engine/jobStatus";
const version = ref(0);
const off = jobs.subscribe(() => version.value++);
onScopeDispose(off);
const rows = computed(() => {
  version.value;
  return jobs.list().filter((j) => j.state !== "idle");
});
const mark = (s: string) => (s === "loading" ? "…" : s === "done" ? "✓" : "!");
</script>

<template>
  <span v-if="rows.length" class="jobstrip" role="status" aria-live="polite" aria-label="Background jobs">
    <span v-for="j in rows" :key="j.id" class="job" :data-state="j.state" :title="j.note || j.label">
      {{ j.label }} {{ mark(j.state) }}<template v-if="j.note"> · {{ j.note }}</template>
    </span>
  </span>
</template>
