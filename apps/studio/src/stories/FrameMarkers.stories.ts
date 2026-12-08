import type { Meta, StoryObj } from "@storybook/vue3-vite";
import FrameMarkers from "../components/FrameMarkers.vue";

const force = Array.from({ length: 120 }, (_, i) => Array.from({ length: 9 }, () => [i % 30 === 0 ? 0 : 40, 0, 0, 0]));
const muReq = Array.from({ length: 120 }, (_, i) => (i > 70 && i < 90 ? 1.6 : 0.2));

const meta: Meta<typeof FrameMarkers> = {
  title: "Workbench/FrameMarkers",
  component: FrameMarkers,
  args: { force: force as any, muReq, friction: 1.2 },
};
export default meta;

export const Default: StoryObj<typeof FrameMarkers> = {};
