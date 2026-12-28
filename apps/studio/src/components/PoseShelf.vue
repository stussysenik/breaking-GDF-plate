<script setup lang="ts">
import { ref } from "vue";
import type { SavedPose } from "../engine/poses";
const props = defineProps<{ poses: SavedPose[] }>();
const emit = defineEmits<{ save: [name: string]; insert: [index: number]; remove: [index: number] }>();
const name = ref("");
function save() {
  emit("save", name.value.trim());
  name.value = "";
}
</script>

<template>
  <div class="shelf">
    <div class="row">
      <input v-model="name" class="name" placeholder="Pose name" aria-label="Pose name" @keydown.enter="save" />
      <Button size="small" severity="secondary" class="cmd" @click="save">Save pose</Button>
    </div>
    <div v-if="!props.poses.length" class="empty muted">no saved poses</div>
    <div v-for="(p, i) in props.poses" :key="i" class="row">
      <span class="n" :title="p.name">{{ p.name }}</span>
      <Button size="small" severity="secondary" class="cmd" @click="emit('insert', i)">Insert</Button>
      <Button size="small" severity="secondary" class="cmd del" :aria-label="`Delete pose ${p.name}`" @click="emit('remove', i)">×</Button>
    </div>
  </div>
</template>

<style scoped>
.shelf { display: flex; flex-direction: column; gap: 4px }
.row { display: flex; gap: 4px; align-items: center }
.name { flex: 1; min-width: 90px; padding: 5px 7px; font-size: 12px; background: var(--bg); color: var(--ink); border: 1px solid var(--line); border-radius: 4px }
.n { flex: 1; min-width: 0; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
.del { padding: 5px 7px; color: var(--muted) }
.empty { font-size: 12px }
</style>
