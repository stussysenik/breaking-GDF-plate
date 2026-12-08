import type { Meta, StoryObj } from "@storybook/vue3-vite";
import CopCanvas from "../components/CopCanvas.vue";

const dcop = Array.from({ length: 120 }, (_, i) => [Math.cos(i / 12) * 120, Math.sin(i / 10) * 80] as [number, number]);

const meta: Meta<typeof CopCanvas> = {
  title: "Workbench/CopCanvas",
  component: CopCanvas,
  args: { dcop, deckMm: 904 },
};
export default meta;

export const Default: StoryObj<typeof CopCanvas> = {};
