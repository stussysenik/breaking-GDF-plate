<script setup lang="ts">
// A range input with its name and live value: the label names it, the value
// text repeats what the thumb holds, and the native input keeps keys.
import { useId } from "vue";

defineProps<{ label: string; modelValue: number; min?: number; max?: number; step?: number; unit?: string }>();
defineEmits<{ (e: "update:modelValue", value: number): void }>();
const id = useId();
</script>

<template>
  <div class="slider">
    <label class="slider-k" :for="id">{{ label }}</label>
    <input
      :id="id"
      type="range"
      :value="modelValue"
      :min="min ?? 0"
      :max="max ?? 100"
      :step="step ?? 1"
      @input="$emit('update:modelValue', Number(($event.target as HTMLInputElement).value))"
    />
    <span class="slider-v tabular" aria-hidden="true">{{ modelValue }}{{ unit ? ` ${unit}` : "" }}</span>
  </div>
</template>

<style scoped>
.slider {
  display: flex;
  align-items: center;
  gap: var(--s-2);
}
.slider-k {
  color: var(--muted);
  font-size: var(--t-sm);
  min-width: 14px;
}
.slider input {
  flex: 1;
  min-width: 0;
  accent-color: var(--blue);
}
.slider input:focus-visible {
  outline: 2px solid var(--color-focus);
  outline-offset: 1px;
}
.slider-v {
  min-width: 56px;
  text-align: right;
  font-size: var(--t-sm);
}
</style>
