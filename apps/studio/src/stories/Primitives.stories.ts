import type { Meta, StoryObj } from "@storybook/vue3-vite";
import PosePanelProof from "./PosePanelProof.vue";
import PrimitivesGallery from "./PrimitivesGallery.vue";

// The primitive kit's contact sheet plus the first real view rebuilt from it.
// The legacy sidebar stays in the app until the owner compares the two.
const meta: Meta = {
  title: "Workbench/Primitives",
};
export default meta;

export const Gallery: StoryObj = {
  render: () => ({ components: { PrimitivesGallery }, template: "<PrimitivesGallery />" }),
};

export const PosePanel: StoryObj = {
  render: () => ({ components: { PosePanelProof }, template: "<PosePanelProof />" }),
};
