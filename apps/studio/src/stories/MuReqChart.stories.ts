import type { Meta, StoryObj } from "@storybook/vue3-vite";
import MuReqChart from "../components/MuReqChart.vue";

const muReq = Array.from({ length: 120 }, (_, i) => 0.2 + (i > 60 && i < 90 ? 1.2 : 0.1));
const dcop = Array.from({ length: 120 }, (_, i) => [Math.cos(i / 12) * 80, Math.sin(i / 10) * 40] as [number, number]);

const meta: Meta<typeof MuReqChart> = {
  title: "Workbench/MuReqChart",
  component: MuReqChart,
  args: { muReq, dcop, friction: 1.2 },
};
export default meta;

export const Default: StoryObj<typeof MuReqChart> = {};
