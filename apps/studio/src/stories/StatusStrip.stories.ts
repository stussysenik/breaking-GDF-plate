import type { Meta, StoryObj } from "@storybook/vue3-vite";
import StatusStrip from "../components/StatusStrip.vue";

const meta: Meta<typeof StatusStrip> = {
  title: "Workbench/StatusStrip",
  component: StatusStrip,
  args: {
    force: Array.from({ length: 4 }, () => Array.from({ length: 9 }, (_, t) => [t === 4 ? 160 : 20, 0, 0, 0])),
    muReq: [0.3, 0.42, 0.9, 1.4],
    dcop: [[12, 4], [18, 6], [30, 8], [44, 10]],
    frame: 3,
    massKg: 62,
    friction: 1.2,
    gate: "FAIL",
  },
};
export default meta;

export const Default: StoryObj<typeof StatusStrip> = {};
