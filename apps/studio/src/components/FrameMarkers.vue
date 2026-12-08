<script setup lang="ts">
import { computed } from "vue";
import { deriveMarks } from "../engine/feedback";
const props = defineProps<{ force?: number[][][]; muReq?: number[]; friction?: number }>();
const total = computed(() => Math.max(props.force?.length || 0, props.muReq?.length || 0));
const marks = computed(() => deriveMarks({ muReq: props.muReq, force: props.force, friction: props.friction }));
const muCount = computed(() => marks.value.filter(m => m.kind==="mu").length);
const zeroCount = computed(() => marks.value.filter(m => m.kind==="zero").length);
</script>

<template>
  <div>
    <div class="muted" style="margin-bottom:6px">Per-frame markers (derived, honest): red = mu_req &gt; μ ({{ muCount }}), amber = zero-support total force=0N ({{ zeroCount }})</div>
    <div style="position:relative;height:28px;border:1px solid var(--line);background:var(--bg);overflow:hidden">
      <div v-for="(m,idx) in marks" :key="idx" :style="{position:'absolute', left: total>1?((m.i/(total-1))*100)+'%':'0%', top: m.kind==='mu'?'3px':'15px', width:'2px', height:'9px', background: m.kind==='mu'?'var(--color-accentWarm)':'var(--color-warn)'}"></div>
    </div>
    <div class="muted" style="margin-top:6px">No per-frame support-failure flag stored in record; markers derived from real mu_req/force series.</div>
  </div>
</template>
