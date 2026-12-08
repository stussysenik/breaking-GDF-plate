import { assign, setup } from "xstate";

export type TransportContext = {
  frame: number;
  total: number;
  playing: boolean;
};

export type TransportEvent =
  | { type: "PLAY" }
  | { type: "PAUSE" }
  | { type: "SCRUB"; frame: number }
  | { type: "SCRUB_END" }
  | { type: "EDIT_KEYFRAME" }
  | { type: "COMMIT_KEYFRAME" }
  | { type: "EVALUATE_PHYSICS" }
  | { type: "PHYSICS_DONE" }
  | { type: "TICK" };

export const transportMachine = setup({
  types: {
    context: {} as TransportContext,
    events: {} as TransportEvent,
  },
  actions: {
    setFrame: assign({
      frame: ({ context, event }) => (event.type === "SCRUB" ? event.frame : context.frame),
    }),
    step: assign({
      frame: ({ context }) => (context.total <= 1 ? 0 : (context.frame + 1) % context.total),
    }),
  },
}).createMachine({
  id: "transport",
  initial: "idle",
  context: { frame: 0, total: 120, playing: false },
  states: {
    idle: {
      on: {
        PLAY: "playing",
        SCRUB: { target: "scrubbing", actions: "setFrame" },
        EDIT_KEYFRAME: "editingKeyframe",
        EVALUATE_PHYSICS: "evaluatingPhysics",
      },
    },
    playing: {
      entry: assign({ playing: () => true }),
      exit: assign({ playing: () => false }),
      on: {
        PAUSE: "idle",
        TICK: { actions: "step" },
        SCRUB: { target: "scrubbing", actions: "setFrame" },
        EVALUATE_PHYSICS: "evaluatingPhysics",
      },
    },
    scrubbing: {
      on: {
        SCRUB: { actions: "setFrame" },
        SCRUB_END: "idle",
        PAUSE: "idle",
      },
    },
    editingKeyframe: {
      on: {
        COMMIT_KEYFRAME: "idle",
        SCRUB: { target: "scrubbing", actions: "setFrame" },
      },
    },
    evaluatingPhysics: {
      on: {
        PHYSICS_DONE: "idle",
        PAUSE: "idle",
      },
    },
  },
});
