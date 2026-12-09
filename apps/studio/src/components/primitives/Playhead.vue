<script setup lang="ts">
// The current-frame marker: its position is driven by the frame, its value is
// announced by the slider that owns the same number, so it is presentational.
import { computed } from "vue";

const props = defineProps<{ pct: number }>();
const left = computed(() => `${Math.max(0, Math.min(100, props.pct))}%`);
</script>

<template>
  <span class="playhead" role="presentation" :style="{ left }" />
</template>

<style scoped>
.playhead {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  background: var(--acc);
  pointer-events: none;
}
</style>
