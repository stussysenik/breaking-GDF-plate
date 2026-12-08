<script setup lang="ts">
import { computed } from "vue";
const props = defineProps<{ force?: number[][][]; muReq?: number[]; friction?: number }>();
const total = computed(() => Math.max(props.force?.length || 0, props.muReq?.length || 0));
const marks = computed(() => {
  const out: { i: number; kind: "mu" | "zero" }[] = [];
  const mu = props.friction ?? 1.2;
  (props.muReq || []).forEach((v, i) => { if ((+v || 0) > mu) out.push({ i, kind: "mu" }); });
  (props.force || []).forEach((fr, i) => { let sum = 0; for (const tile of fr) for (const cell of (tile||[])) sum += (+cell || 0); if (sum === 0) out.push({ i, kind: "zero" }); });
  return out;
});
const muCount = computed(() => marks.value.filter(m => m.kind==="mu").length);
const zeroCount = computed(() => marks.value.filter(m => m.kind==="zero").length);
</script>

<template>
  <div>
    <div class="muted" style="margin-bottom:6px">Per-frame markers (derived, honest): red = mu_req &gt; μ ({{ muCount }}), amber = zero-support total force=0N ({{ zeroCount }})</div>
    <div style="position:relative;height:28px;border:1px solid var(--line);background:var(--bg);overflow:hidden">
      <div v-for="(m,idx) in marks" :key="idx" :style="{position:'absolute', left: total>1?((m.i/(total-1))*100)+'%':'0%', top: m.kind==='mu'?'3px':'15px', width:'2px', height:'9px', background: m.kind==='mu'?'var(--color-accentWarm)':'#f1c21b'}"></div>
    </div>
    <div class="muted" style="margin-top:6px">No per-frame support-failure flag stored in record; markers derived from real mu_req/force series.</div>
  </div>
</template>
