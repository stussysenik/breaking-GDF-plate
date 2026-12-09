<script setup lang="ts">
// The one button: a name for AT even when the face is an icon, pressed and
// current states passed through as ARIA, and no click when disabled.
defineProps<{ label?: string; pressed?: boolean; current?: boolean; disabled?: boolean }>();
defineEmits<{ (e: "run"): void }>();
</script>

<template>
  <button
    type="button"
    class="cmd"
    :aria-label="label"
    :aria-pressed="pressed"
    :aria-current="current ? 'true' : undefined"
    :disabled="disabled"
    @click="$emit('run')"
  >
    <slot>{{ label }}</slot>
  </button>
</template>

<style scoped>
.cmd {
  font: inherit;
  font-size: var(--t-sm);
  color: inherit;
  background: transparent;
  border: 1px solid var(--line);
  border-radius: var(--r-0);
  padding: 4px 8px;
  cursor: pointer;
}
.cmd:hover:not(:disabled) {
  border-color: var(--ink);
  background: var(--surface2);
}
.cmd[aria-pressed="true"],
.cmd[aria-current="true"] {
  border-color: var(--blue);
  color: var(--blue);
}
.cmd:disabled {
  color: var(--muted);
  cursor: not-allowed;
  opacity: 0.6;
}
.cmd:focus-visible {
  outline: 2px solid var(--color-focus);
  outline-offset: 1px;
}
@media (prefers-reduced-motion: no-preference) {
  .cmd:active:not(:disabled) {
    transform: scale(0.98);
  }
}
</style>
