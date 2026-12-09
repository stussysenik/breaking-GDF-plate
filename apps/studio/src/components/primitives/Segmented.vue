<script setup lang="ts">
// Exclusive choice rendered as native radios: arrow keys, checked state and
// the group name come from the platform, never from a hand-rolled key handler.
defineProps<{ label: string; name: string; modelValue: string; options: { value: string; label: string }[] }>();
defineEmits<{ (e: "update:modelValue", value: string): void }>();
</script>

<template>
  <div class="segmented" role="radiogroup" :aria-label="label">
    <label v-for="o in options" :key="o.value" class="seg">
      <input
        type="radio"
        :name="name"
        :value="o.value"
        :checked="modelValue === o.value"
        @change="$emit('update:modelValue', o.value)"
      />
      <span class="seg-label">{{ o.label }}</span>
    </label>
  </div>
</template>

<style scoped>
.segmented {
  display: inline-flex;
  border: 1px solid var(--line);
}
.seg input {
  position: absolute;
  opacity: 0;
  width: 1px;
  height: 1px;
}
.seg-label {
  display: inline-block;
  padding: 3px 10px;
  font-size: var(--t-sm);
  color: var(--muted);
  cursor: pointer;
  border-right: 1px solid var(--line);
}
.seg:last-child .seg-label {
  border-right: 0;
}
.seg input:checked + .seg-label {
  color: var(--ink);
  background: var(--surface2);
}
.seg input:focus-visible + .seg-label {
  outline: 2px solid var(--color-focus);
  outline-offset: -2px;
}
</style>
