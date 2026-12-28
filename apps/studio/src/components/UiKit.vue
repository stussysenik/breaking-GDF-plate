<script setup lang="ts">
import { ref } from "vue";
import PPanel from "primevue/panel";
import PSlider from "primevue/slider";
import PButton from "primevue/button";
import PInputText from "primevue/inputtext";
import PSelect from "primevue/select";
import PMultiSelect from "primevue/multiselect";
import PTextarea from "primevue/textarea";
import PCheckbox from "primevue/checkbox";
import PToggleSwitch from "primevue/toggleswitch";
import PRadioButton from "primevue/radiobutton";
import PSelectButton from "primevue/selectbutton";
import PTag from "primevue/tag";
import PBadge from "primevue/badge";
import PChip from "primevue/chip";
import PMessage from "primevue/message";
import PProgressBar from "primevue/progressbar";
import PMeterGroup from "primevue/metergroup";
import PBreadcrumb from "primevue/breadcrumb";
import PToolbar from "primevue/toolbar";
import PTabs from "primevue/tabs";
import PTabList from "primevue/tablist";
import PTab from "primevue/tab";
import PTabPanels from "primevue/tabpanels";
import PTabPanel from "primevue/tabpanel";
import PAccordion from "primevue/accordion";
import PAccordionPanel from "primevue/accordionpanel";
import PAccordionHeader from "primevue/accordionheader";
import PAccordionContent from "primevue/accordioncontent";
import PDataTable from "primevue/datatable";
import PColumn from "primevue/column";
import PPaginator from "primevue/paginator";
import PTree from "primevue/tree";
import PAvatar from "primevue/avatar";
import PAvatarGroup from "primevue/avatargroup";
import PKnob from "primevue/knob";
import PRating from "primevue/rating";
import PColorPicker from "primevue/colorpicker";
import PInputChips from "primevue/inputchips";
import PListbox from "primevue/listbox";
import PDatePicker from "primevue/datepicker";
import PCard from "primevue/card";
import PMenu from "primevue/menu";
import PSplitButton from "primevue/splitbutton";
import PDivider from "primevue/divider";
import PInputNumber from "primevue/inputnumber";

const text = ref("Power move");
const number = ref(42);
const select = ref("windmill");
const multi = ref(["toprock"]);
const toggle = ref(true);
const check = ref(true);
const slider = ref(30);
const knob = ref(65);
const rating = ref(3);
const radio = ref("a");
const date = ref<Date | null>(null);
const color = ref("0F62FE");
const chips = ref(["freeze", "power"]);
const selectButton = ref("2D");
const listbox = ref("flare");
const tab = ref("0");

const options = [
  { label: "Windmill", value: "windmill" },
  { label: "Flare", value: "flare" },
  { label: "Airflare", value: "airflare" },
  { label: "Headspin", value: "headspin" },
];
const tree = [
  { key: "power", label: "Power", children: [{ key: "windmill", label: "Windmill" }, { key: "flare", label: "Flare" }] },
  { key: "top", label: "Toprock", children: [{ key: "indian", label: "Indian step" }] },
];
const rows = [
  { move: "Windmill", family: "power", score: 92 },
  { move: "Flare", family: "power", score: 88 },
  { move: "Six-step", family: "footwork", score: 95 },
];
const menu = ref([
  { label: "File", items: [{ label: "New" }, { label: "Open" }] },
  { label: "Edit", items: [{ label: "Copy" }, { label: "Paste" }] },
]);
const crumbs = ref([{ label: "Studio" }, { label: "Library" }, { label: "Windmill" }]);
</script>

<template>
  <div class="page kit">
    <div class="block-head">
      <div>
        <h2 style="margin:0">Design system</h2>
        <p class="muted" style="margin:6px 0 0">PrimeVue components on Breakfloor tokens. Space tokens: <code>--spacing-01..09</code> / <code>--s-1..7</code>. Color tokens: <code>--color-*</code>.</p>
      </div>
      <PTag value="PrimeVue global" severity="info" />
    </div>

    <div class="kit-grid">
      <PPanel header="Buttons">
        <div class="kit-row">
          <PButton label="Primary" />
          <PButton label="Secondary" severity="secondary" />
          <PButton label="Success" severity="success" />
          <PButton label="Danger" severity="danger" />
          <PButton label="Text" text />
          <PButton label="Outlined" outlined />
          <PButton label="●" aria-label="Confirm" rounded />
          <PButton label="Loading" loading />
        </div>
      </PPanel>

      <PPanel header="Inputs">
        <div class="kit-col">
          <label class="kit-label">Text <PInputText v-model="text" fluid /></label>
          <label class="kit-label">Number <PInputNumber v-model="number" :min="0" :max="100" show-buttons fluid /></label>
          <label class="kit-label">Select <PSelect v-model="select" :options="options" option-label="label" option-value="value" fluid /></label>
          <label class="kit-label">Multi <PMultiSelect v-model="multi" :options="options" option-label="label" option-value="value" display="chip" fluid /></label>
          <label class="kit-label">Textarea <PTextarea model-value="Notes" rows="2" fluid /></label>
        </div>
      </PPanel>

      <PPanel header="Selection">
        <div class="kit-col">
          <div class="kit-row"><PCheckbox v-model="check" binary input-id="kit-check" /><label for="kit-check">Enabled</label></div>
          <div class="kit-row"><PToggleSwitch v-model="toggle" input-id="kit-toggle" /><label for="kit-toggle">Physics {{ toggle ? "on" : "off" }}</label></div>
          <div class="kit-row">
            <PRadioButton v-model="radio" input-id="r-a" value="a" /><label for="r-a">A</label>
            <PRadioButton v-model="radio" input-id="r-b" value="b" /><label for="r-b">B</label>
          </div>
          <PSelectButton v-model="selectButton" :options="['2D', '3D', 'Force']" aria-label="View" />
          <PSlider v-model="slider" class="w-full" />
          <div class="muted tabular">slider {{ slider }}</div>
        </div>
      </PPanel>

      <PPanel header="Data and status">
        <div class="kit-col">
          <div class="kit-row">
            <PTag value="Pass" severity="success" />
            <PTag value="Warn" severity="warn" />
            <PTag value="Fail" severity="danger" />
            <PBadge value="3" />
            <PChip label="freeze" removable />
          </div>
          <PMessage severity="info" :closable="false">Design tokens drive PrimeVue and studio CSS.</PMessage>
          <PProgressBar :value="slider" />
          <PMeterGroup :value="[{ label: 'Power', value: 40, color: '#0F62FE' }, { label: 'Footwork', value: 35, color: '#24A148' }, { label: 'Freeze', value: 25, color: '#8D8D8D' }]" />
        </div>
      </PPanel>

      <PPanel header="Navigation and layout">
        <div class="kit-col">
          <PBreadcrumb :model="crumbs" />
          <PToolbar>
            <template #start><span class="muted">Toolbar</span></template>
            <template #end><PButton label="Action" size="small" /></template>
          </PToolbar>
          <PTabs v-model:value="tab">
            <PTabList>
              <PTab value="0">Tokens</PTab>
              <PTab value="1">Components</PTab>
              <PTab value="2">Motion</PTab>
            </PTabList>
            <PTabPanels>
              <PTabPanel value="0"><p class="muted">Spacing and color come from Style Dictionary.</p></PTabPanel>
              <PTabPanel value="1"><p class="muted">PrimeVue components are global in studio templates.</p></PTabPanel>
              <PTabPanel value="2"><p class="muted">Motion tokens stay in app code until promoted.</p></PTabPanel>
            </PTabPanels>
          </PTabs>
          <PAccordion value="0">
            <PAccordionPanel value="0">
              <PAccordionHeader>Spacing</PAccordionHeader>
              <PAccordionContent><p class="muted">Use <code>--spacing-01</code> to <code>--spacing-09</code> for layout rhythm.</p></PAccordionContent>
            </PAccordionPanel>
            <PAccordionPanel value="1">
              <PAccordionHeader>Color</PAccordionHeader>
              <PAccordionContent><p class="muted">Use <code>--color-*</code> roles; PrimeVue maps to the same palette.</p></PAccordionContent>
            </PAccordionPanel>
          </PAccordion>
        </div>
      </PPanel>

      <PPanel header="Data views">
        <div class="kit-col">
          <PDataTable :value="rows" size="small" striped-rows>
            <PColumn field="move" header="Move" />
            <PColumn field="family" header="Family" />
            <PColumn field="score" header="Score" />
          </PDataTable>
          <PPaginator :rows="10" :total-records="120" />
          <PTree :value="tree" class="w-full" />
        </div>
      </PPanel>

      <PPanel header="Misc">
        <div class="kit-col">
          <div class="kit-row">
            <PAvatar label="BF" />
            <PAvatar label="U" />
            <PAvatarGroup>
              <PAvatar label="A" />
              <PAvatar label="B" />
              <PAvatar label="C" />
            </PAvatarGroup>
          </div>
          <div class="kit-row">
            <PKnob v-model="knob" :size="80" />
            <PRating v-model="rating" />
          </div>
          <div class="kit-row">
            <PColorPicker v-model="color" />
            <span class="muted tabular">#{{ color }}</span>
          </div>
          <PInputChips v-model="chips" />
          <PListbox v-model="listbox" :options="options" option-label="label" option-value="value" />
          <PDatePicker v-model="date" show-icon fluid />
        </div>
      </PPanel>

      <PPanel header="Overlays">
        <div class="kit-col">
          <PCard>
            <template #title>Card</template>
            <template #content><p class="muted">Cards group related controls.</p></template>
          </PCard>
          <div class="kit-row">
            <PButton label="Menu" severity="secondary" @click="($refs.menu as any).toggle($event)" />
            <PMenu ref="menu" :model="menu" popup />
            <PSplitButton label="Run" :model="[{ label: 'Simulate' }, { label: 'Export' }]" />
          </div>
          <PDivider />
          <p class="muted">Drawers/dialogs are available globally; this panel proves tokens on surfaces.</p>
        </div>
      </PPanel>
    </div>
  </div>
</template>

<style scoped>
.kit { max-width: none; }
.kit-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: var(--spacing-05); margin-top: var(--spacing-05); align-items: start; }
.kit-row { display: flex; flex-wrap: wrap; gap: var(--spacing-03); align-items: center; }
.kit-col { display: flex; flex-direction: column; gap: var(--spacing-04); }
.kit-label { display: flex; flex-direction: column; gap: var(--spacing-02); font-size: var(--t-xs); color: var(--muted); }
.w-full { width: 100%; }
</style>
