import type { Meta, StoryObj } from "@storybook/vue3-vite";
import PoseShelf from "../components/PoseShelf.vue";

const meta: Meta<typeof PoseShelf> = {
  title: "Workbench/PoseShelf",
  component: PoseShelf,
  args: {
    poses: [
      { name: "freeze arms wide", joints: ["pelvis", "spine", "l_hand"], pose: [[0, 0, 900], [0, 0, 1100], [300, 0, 1400]] },
      { name: "headstand tuck", joints: ["pelvis", "spine", "l_hand"], pose: [[0, 0, 1400], [0, 0, 1200], [-200, 0, 900]] },
    ],
  },
};
export default meta;

export const Default: StoryObj<typeof PoseShelf> = {};
export const Empty: StoryObj<typeof PoseShelf> = { args: { poses: [] } };
