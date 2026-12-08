import type { Meta, StoryObj } from "@storybook/vue3-vite";
import ForceGrid from "../components/ForceGrid.vue";

const sample = Array.from({ length: 60 }, () => Array.from({ length: 9 }, (_, t) => [t === 4 ? 120 : t * 8, 0, 0, 0]));

const meta: Meta<typeof ForceGrid> = {
  title: "Workbench/ForceGrid",
  component: ForceGrid,
  args: { force: sample as any, label: "3x3 peak tile load (sample)" },
};
export default meta;

export const Default: StoryObj<typeof ForceGrid> = {};
