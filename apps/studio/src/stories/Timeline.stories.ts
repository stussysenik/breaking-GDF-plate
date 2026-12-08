import type { Meta, StoryObj } from "@storybook/vue3-vite";
import Timeline from "../components/Timeline.vue";

const meta: Meta<typeof Timeline> = {
  title: "Workbench/Timeline",
  component: Timeline,
  args: { frame: 24, total: 120, keys: [0, 24, 60, 96] },
};
export default meta;

export const Default: StoryObj<typeof Timeline> = {};
