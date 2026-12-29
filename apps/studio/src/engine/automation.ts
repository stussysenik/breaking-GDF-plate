// UI automation: a recipe is a chain of named commands run against the app's
// bindings. The same runner serves the browser handle (window.bfUi), the
// Modeler's Run button and headless tests. Pure: no DOM, no network. Every
// step lands in an ordered trace with the state snapshot after it, so a test
// checks the chain, not a click.

export const UI_RECIPE_FORMAT = "breakfloor.ui-recipe";
export const UI_RECIPE_VERSION = 1;
const MAX_STEPS = 500;

// The app's command surface. App.vue binds every name in a Record keyed by
// UiCommandName, so a missing binding is a type error, not a runtime surprise.
export const UI_COMMANDS = [
  "goView",
  "openRecord",
  "newBlank",
  "play",
  "pause",
  "playPause",
  "seek",
  "step",
  "setLoop",
  "setTween",
  "setView",
  "setSpeed",
  "addKey",
  "undo",
  "redo",
  "setPhysics",
  "setHaptics",
  "copyMotionToKeys",
  "setExportFormat",
  "setExportAspect",
  "setExportStyle",
  "openMotionAsKeys",
  "appendClip",
  "selectKeys",
  "clearKeySelection",
  "copyKeys",
  "cutKeys",
  "deleteKeys",
  "pasteKeys",
  "newMoveFromKeys",
  "setSnapSubdivision",
  "snapKeysToBeat",
  "fitToBeats",
  "setBones",
  "setBboyCategory",
  "setBboyChar",
  "selectClip",
  "selectGap",
  "resizeGap",
  "closeGap",
  "insertGap",
  "deleteClip",
  "loadPowermove",
  "loadRecipe",
  "openPalette",
  "closePalette",
  "toggleConsole",
] as const;
export type UiCommandName = (typeof UI_COMMANDS)[number];

// Built in by every automation instance unless a binding overrides it.
export const BUILTIN_COMMAND = "wait";

export type UiBinding = (args: Record<string, unknown>) => unknown | Promise<unknown>;
export type UiBindings = Record<UiCommandName, UiBinding>;

export type UiStep = {
  cmd: string;
  args?: Record<string, unknown>;
  expect?: Record<string, unknown>;
};

export type UiRecipe = {
  format: typeof UI_RECIPE_FORMAT;
  version: number;
  name: string;
  notes?: string;
  steps: UiStep[];
};

export type UiRecipeParse = { ok: true; recipe: UiRecipe } | { ok: false; error: string };

export type UiStepTrace = {
  index: number;
  cmd: string;
  args: Record<string, unknown>;
  ok: boolean;
  result?: unknown;
  error?: string;
  state?: Record<string, unknown>;
  at: number;
};

export type UiEvent = {
  at: number;
  type: "start" | "step" | "end";
  index?: number;
  cmd?: string;
  ok?: boolean;
  detail?: string;
};

export type UiRun = {
  recipe: string;
  ok: boolean;
  error?: string;
  steps: UiStepTrace[];
  events: UiEvent[];
};

const isObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

export function parseUiRecipe(raw: unknown): UiRecipeParse {
  if (!isObject(raw)) return { ok: false, error: "recipe must be a JSON object" };
  if (raw.format !== UI_RECIPE_FORMAT) {
    return { ok: false, error: `format must be "${UI_RECIPE_FORMAT}"` };
  }
  if (raw.version !== UI_RECIPE_VERSION) {
    return { ok: false, error: `unsupported version ${JSON.stringify(raw.version)} (reads ${UI_RECIPE_VERSION})` };
  }
  if (typeof raw.name !== "string" || !raw.name.trim()) return { ok: false, error: "recipe needs a name" };
  if (!Array.isArray(raw.steps) || !raw.steps.length) return { ok: false, error: "recipe needs at least one step" };
  if (raw.steps.length > MAX_STEPS) return { ok: false, error: `recipe has too many steps (max ${MAX_STEPS})` };
  const steps: UiStep[] = [];
  for (let i = 0; i < raw.steps.length; i++) {
    const s = raw.steps[i];
    if (!isObject(s)) return { ok: false, error: `steps[${i}] must be an object` };
    if (typeof s.cmd !== "string" || !s.cmd.trim()) return { ok: false, error: `steps[${i}].cmd must be a non-empty string` };
    if (s.args !== undefined && !isObject(s.args)) return { ok: false, error: `steps[${i}].args must be an object` };
    if (s.expect !== undefined && !isObject(s.expect)) return { ok: false, error: `steps[${i}].expect must be an object` };
    steps.push({
      cmd: s.cmd,
      ...(s.args ? { args: s.args } : {}),
      ...(s.expect ? { expect: s.expect } : {}),
    });
  }
  return {
    ok: true,
    recipe: {
      format: UI_RECIPE_FORMAT,
      version: UI_RECIPE_VERSION,
      name: raw.name,
      ...(typeof raw.notes === "string" ? { notes: raw.notes } : {}),
      steps,
    },
  };
}

export function parseUiRecipeText(text: string): UiRecipeParse {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "recipe is not valid JSON" };
  }
  return parseUiRecipe(raw);
}

type AutomationOpts = {
  snapshot?: () => Record<string, unknown>;
  now?: () => number;
};

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function createAutomation(bindings: UiBindings, opts: AutomationOpts = {}) {
  const now = opts.now ?? (() => Date.now());
  const table: Record<string, UiBinding> = {
    [BUILTIN_COMMAND]: async (args) => {
      const ms = Number(args.ms ?? 0);
      if (!Number.isFinite(ms) || ms < 0 || ms > 60000) throw new Error("wait needs ms in 0..60000");
      await new Promise((r) => setTimeout(r, ms));
      return { waitedMs: ms };
    },
    ...bindings,
  };
  const snapshot = opts.snapshot ?? (() => ({}));

  async function run(raw: unknown): Promise<UiRun> {
    const parsed = parseUiRecipe(raw);
    const events: UiEvent[] = [];
    const trace: UiStepTrace[] = [];
    if (!parsed.ok) {
      events.push({ at: now(), type: "end", ok: false, detail: parsed.error });
      return { recipe: "", ok: false, error: parsed.error, steps: trace, events };
    }
    const recipe = parsed.recipe;
    events.push({ at: now(), type: "start", detail: `${recipe.steps.length} steps` });
    let failure: string | undefined;
    for (let i = 0; i < recipe.steps.length; i++) {
      const step = recipe.steps[i];
      const args = step.args ?? {};
      const at = now();
      const fn = table[step.cmd];
      let ok = false;
      let result: unknown;
      let error: string | undefined;
      if (!fn) {
        error = `unknown command "${step.cmd}"`;
      } else {
        try {
          result = await fn(args);
          ok = true;
        } catch (e) {
          error = e instanceof Error ? e.message : String(e);
        }
      }
      let state: Record<string, unknown> | undefined;
      if (ok && step.expect) {
        state = snapshot();
        for (const [key, want] of Object.entries(step.expect)) {
          const got = state[key];
          if (!same(got, want)) {
            ok = false;
            error = `expected ${key}=${JSON.stringify(want)}, got ${JSON.stringify(got)}`;
            break;
          }
        }
      }
      trace.push({
        index: i,
        cmd: step.cmd,
        args,
        ok,
        ...(result !== undefined ? { result } : {}),
        ...(error ? { error } : {}),
        ...(state ? { state } : {}),
        at,
      });
      events.push({ at: now(), type: "step", index: i, cmd: step.cmd, ok, ...(error ? { detail: error } : {}) });
      if (!ok) {
        failure = `step ${i + 1} ${step.cmd}: ${error}`;
        break;
      }
    }
    events.push({ at: now(), type: "end", ok: !failure, ...(failure ? { detail: failure } : { detail: `${trace.length}/${recipe.steps.length} steps` }) });
    return {
      recipe: recipe.name,
      ok: !failure,
      ...(failure ? { error: failure } : {}),
      steps: trace,
      events,
    };
  }

  return {
    commands: () => Object.keys(table).sort(),
    run,
    runText: async (text: string): Promise<UiRun> => {
      const parsed = parseUiRecipeText(text);
      if (!parsed.ok) {
        return {
          recipe: "",
          ok: false,
          error: parsed.error,
          steps: [],
          events: [{ at: now(), type: "end", ok: false, detail: parsed.error }],
        };
      }
      return run(parsed.recipe);
    },
  };
}

export type Automation = ReturnType<typeof createAutomation>;
