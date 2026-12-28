<script setup lang="ts">
import { computed } from "vue";
import Tag from "primevue/tag";
import MeterGroup from "primevue/metergroup";
import { frameIndicators } from "../engine/feedback";
const props = defineProps<{
  force?: number[][][];
  muReq?: number[];
  dcop?: [number, number][];
  frame: number;
  massKg?: number;
  friction?: number;
  gate?: string;
  // The current pose's contact gate: a plate with nothing touching it has no
  // load and no CoP, so those read `no contact` instead of the record's numbers.
  contact?: boolean;
}>();
const loaded = computed(() => props.contact !== false);
const s = computed(() =>
  frameIndicators({ force: props.force, muReq: props.muReq, dcop: props.dcop, frame: props.frame, massKg: props.massKg, friction: props.friction }),
);
const gateSeverity = computed(() => {
  const g = (props.gate || "").toLowerCase();
  if (g === "pass") return "success";
  if (g === "fail") return "danger";
  return "secondary";
});
const frictionMeter = computed(() => {
  if (!s.value || s.value.muReq == null) return [];
  const used = Math.max(0, Math.min(100, (s.value.muReq / s.value.mu) * 100));
  return [
    { label: "μ used", value: Number(used.toFixed(1)), color: s.value.overMu ? "var(--danger)" : "var(--color-accent)" },
    { label: "margin", value: Number(Math.max(0, 100 - used).toFixed(1)), color: "var(--surface3)" },
  ];
});
</script>

<template>
  <div v-if="s" class="strip tabular">
    <span class="k">Load</span>
    <span class="v">{{ loaded ? s.loadN + ' N' : 'no contact' }}<span v-if="loaded && s.bw != null" class="sub"> · {{ s.bw.toFixed(2) }} BW</span></span>
    <span class="k">μ</span>
    <span class="v" :class="{ hot: s.overMu }">{{ s.muReq == null ? '—' : s.muReq.toFixed(2) }} / {{ s.mu.toFixed(2) }}</span>
    <span class="k">CoP</span>
    <span class="v">{{ !loaded ? 'no contact' : s.copMm == null ? '—' : s.copMm.toFixed(1) + ' mm' }}</span>
    <span class="k">Gate 1</span>
    <span class="v"><Tag :value="gate || 'not recorded'" :severity="gateSeverity" class="gate-tag" /></span>
    <div v-if="frictionMeter.length" class="mu-meter" aria-label="Friction usage">
      <MeterGroup :value="frictionMeter" :max="100" />
    </div>
  </div>
</template>

<style scoped>
.strip { display: flex; flex-wrap: wrap; gap: 4px 14px; align-items: baseline; font-size: 12px }
.k { color: var(--muted); font-size: 10px; letter-spacing: .06em; text-transform: uppercase }
.v { color: var(--ink); display: inline-flex; align-items: center; gap: 6px; }
.v.hot { color: var(--acc) }
.sub { color: var(--muted) }
.gate-tag { font-size: 10px; }
.mu-meter { min-width: 180px; flex: 1 1 180px; max-width: 320px; }
.mu-meter :deep(.p-metergroup-meters) { height: 8px; }
.mu-meter :deep(.p-metergroup-labels) { display: none; }
</style>
