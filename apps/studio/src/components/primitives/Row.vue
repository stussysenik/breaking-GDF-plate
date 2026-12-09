<script setup lang="ts">
// One key/value line: the label is the name, the slot is the value, and both
// are real text so the row reads correctly with no ARIA.
defineProps<{ label: string }>();
</script>

<template>
  <div class="row">
    <span class="row-k">{{ label }}</span>
    <span class="row-v"><slot /></span>
  </div>
</template>

<style scoped>
.row {
  display: flex;
  justify-content: space-between;
  gap: var(--s-2);
  padding: 1px 0;
  font-size: var(--t-sm);
}
.row-k {
  color: var(--muted);
}
.row-v {
  color: var(--ink);
  text-align: right;
}
</style>
