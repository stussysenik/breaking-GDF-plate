import type { Meta, StoryObj } from "@storybook/vue3-vite";
import SupportPolygon from "../components/SupportPolygon.vue";

const joints = ["pelvis","spine","chest","neck","head","l_clavicle","l_shoulder","l_elbow","l_wrist","l_hand","r_clavicle","r_shoulder","r_elbow","r_wrist","r_hand","l_hip","l_knee","l_ankle","l_heel","l_toe","r_hip","r_knee","r_ankle","r_heel","r_toe"];
const jointR = { l_ankle: 14, l_heel: 10, l_toe: 10, r_ankle: 14, r_heel: 10, r_toe: 10, l_hand: 12, r_hand: 12 };
const keypoints = Array.from({ length: 30 }, (_, f) => joints.map((n, i) => {
  const side = n[0] === "l" ? 1 : n[0] === "r" ? -1 : 0;
  const foot = /ankle|heel|toe/.test(n);
  const z = foot ? 8 : /hand|wrist/.test(n) ? 650 : 900 + Math.sin((f + i) / 8) * 60;
  return [side * 130, (i % 5) * 45 - 90, z];
}));

const meta: Meta<typeof SupportPolygon> = {
  title: "Workbench/SupportPolygon",
  component: SupportPolygon,
  args: { keypoints, frame: 0, joints, jointR, deckMm: 904 },
};
export default meta;

export const Default: StoryObj<typeof SupportPolygon> = {};
