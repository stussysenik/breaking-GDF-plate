<script setup lang="ts">
import { computed, onScopeDispose, ref } from "vue";
import ProgressSpinner from "primevue/progressspinner";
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
      <ProgressSpinner v-if="j.state === 'loading'" class="job-spin" stroke-width="6" />
      <span v-else class="job-mark">{{ mark(j.state) }}</span>
      <span class="job-label">{{ j.label }}</span>
      <span v-if="j.note" class="job-note">· {{ j.note }}</span>
    </span>
  </span>
</template>

<style scoped>
.jobstrip { display: inline-flex; gap: 10px; align-items: center; flex-wrap: wrap; }
.job { display: inline-flex; gap: 6px; align-items: center; font-size: 11px; color: var(--muted); }
.job[data-state="loading"] { color: var(--ink); }
.job[data-state="error"] { color: var(--danger); }
.job[data-state="done"] { color: var(--muted); }
.job-spin { width: 14px; height: 14px; }
.job-mark { width: 14px; display: inline-grid; place-items: center; }
.job-note { color: var(--muted); }
</style>
