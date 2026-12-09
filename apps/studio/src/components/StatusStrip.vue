<script setup lang="ts">
import { computed } from "vue";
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
    <span class="v"><i class="dot" :class="(gate || '').toLowerCase()"></i>{{ gate || 'not recorded' }}</span>
  </div>
</template>

<style scoped>
.strip { display: flex; flex-wrap: wrap; gap: 4px 14px; align-items: baseline; font-size: 12px }
.k { color: var(--muted); font-size: 10px; letter-spacing: .06em; text-transform: uppercase }
.v { color: var(--ink) }
.v.hot { color: var(--acc) }
.sub { color: var(--muted) }
.dot { display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: var(--muted); margin-right: 5px }
.dot.pass { background: var(--run) }
.dot.fail { background: var(--acc) }
</style>
