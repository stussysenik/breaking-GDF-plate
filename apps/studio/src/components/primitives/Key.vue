<script setup lang="ts">
// A keyframe tick on a timeline strip: decorative to the eye, named for AT,
// and the active one is emphasized without relying on colour alone.
defineProps<{ frame: number; active?: boolean }>();
</script>

<template>
  <span class="key" :class="{ active }" role="img" :aria-label="`keyframe at frame ${frame}`" />
</template>

<style scoped>
.key {
  display: inline-block;
  width: 2px;
  height: 10px;
  background: var(--muted);
  vertical-align: middle;
}
.key.active {
  width: 3px;
  height: 14px;
  background: var(--blue);
}
@media (prefers-reduced-motion: no-preference) {
  .key {
    transition: height 80ms ease-out;
  }
}
</style>
