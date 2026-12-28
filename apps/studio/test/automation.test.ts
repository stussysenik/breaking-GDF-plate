// Automation runner tests: recipes are validated, run in order through named
// bindings, traced with state snapshots and expectations. Shipped UI recipes
// must only name declared UI commands.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  BUILTIN_COMMAND,
  UI_COMMANDS,
  createAutomation,
  parseUiRecipe,
  parseUiRecipeText,
  type UiBindings,
} from "../src/engine/automation.ts";

const recipe = (steps: unknown[], extra: Record<string, unknown> = {}) => ({
  format: "breakfloor.ui-recipe",
  version: 1,
  name: "test",
  steps,
  ...extra,
});

const bindings = (calls: string[] = []): UiBindings =>
  Object.fromEntries(
    UI_COMMANDS.map((name) => [
      name,
      (args: Record<string, unknown>) => {
        calls.push(`${name}:${JSON.stringify(args)}`);
        return { cmd: name, ...args };
      },
    ]),
  ) as UiBindings;

describe("parseUiRecipe", () => {
  it("accepts a valid recipe", () => {
    const r = parseUiRecipe(recipe([{ cmd: "play" }]));
    assert.strictEqual(r.ok, true);
  });

  it("rejects wrong format, version, name and empty steps by name", () => {
    assert.match((parseUiRecipe({ ...recipe([{ cmd: "play" }]), format: "x" }) as { error: string }).error, /format/);
    assert.match((parseUiRecipe({ ...recipe([{ cmd: "play" }]), version: 9 }) as { error: string }).error, /version/);
    assert.match((parseUiRecipe({ ...recipe([{ cmd: "play" }]), name: "" }) as { error: string }).error, /name/);
    assert.match((parseUiRecipe(recipe([])) as { error: string }).error, /step/);
  });

  it("rejects malformed steps", () => {
    assert.match((parseUiRecipe(recipe(["play"])) as { error: string }).error, /steps\[0\]/);
    assert.match((parseUiRecipe(recipe([{ cmd: "" }])) as { error: string }).error, /cmd/);
    assert.match((parseUiRecipe(recipe([{ cmd: "play", args: [] }])) as { error: string }).error, /args/);
    assert.match((parseUiRecipe(recipe([{ cmd: "play", expect: 3 }])) as { error: string }).error, /expect/);
  });

  it("parses recipe text (the raw file path) and rejects non-JSON", () => {
    assert.strictEqual(parseUiRecipeText(JSON.stringify(recipe([{ cmd: "play" }]))).ok, true);
    const bad = parseUiRecipeText("{nope");
    assert.strictEqual(bad.ok, false);
    assert.match(bad.ok ? "" : bad.error, /JSON/);
  });
});

describe("createAutomation", () => {
  it("runs steps in order through bindings and records a trace + event chain", async () => {
    const calls: string[] = [];
    let frame = 0;
    const auto = createAutomation(
      {
        ...bindings(calls),
        seek: (args) => {
          frame = Number(args.frame);
          return { frame };
        },
      },
      { snapshot: () => ({ frame, playing: false }), now: () => 1 },
    );
    const run = await auto.run(
      recipe([
        { cmd: "seek", args: { frame: 12 }, expect: { frame: 12 } },
        { cmd: "play", expect: { playing: false } },
      ]),
    );
    assert.strictEqual(run.ok, true);
    assert.strictEqual(run.recipe, "test");
    assert.deepStrictEqual(run.steps.map((s) => s.cmd), ["seek", "play"]);
    assert.deepStrictEqual(run.steps[0].state, { frame: 12, playing: false });
    assert.deepStrictEqual(run.steps[1].result, { cmd: "play" });
    assert.strictEqual(calls[0], "play:{}");
    assert.deepStrictEqual(run.events.map((e) => e.type), ["start", "step", "step", "end"]);
    assert.ok(run.events.every((e) => e.at === 1));
  });

  it("fails on a wrong expectation with the key, wanted and got values, and stops", async () => {
    const calls: string[] = [];
    const auto = createAutomation(bindings(calls), { snapshot: () => ({ frame: 3 }) });
    const run = await auto.run(
      recipe([
        { cmd: "seek", args: { frame: 12 }, expect: { frame: 12 } },
        { cmd: "play" },
      ]),
    );
    assert.strictEqual(run.ok, false);
    assert.strictEqual(run.error, "step 1 seek: expected frame=12, got 3");
    assert.strictEqual(run.steps.length, 1);
    assert.strictEqual(run.steps[0].ok, false);
    assert.ok(!calls.some((c) => c.startsWith("play")));
    assert.strictEqual(run.events.at(-1)?.ok, false);
  });

  it("refuses an unknown command by name and never runs later steps", async () => {
    const calls: string[] = [];
    const auto = createAutomation(bindings(calls));
    const run = await auto.run(recipe([{ cmd: "explode" }, { cmd: "play" }]));
    assert.strictEqual(run.ok, false);
    assert.strictEqual(run.error, 'step 1 explode: unknown command "explode"');
    assert.strictEqual(run.steps.length, 1);
    assert.strictEqual(calls.length, 0);
  });

  it("awaits async bindings and exposes the wait builtin", async () => {
    const auto = createAutomation(bindings());
    assert.ok(auto.commands().includes(BUILTIN_COMMAND));
    const run = await auto.run(recipe([{ cmd: "wait", args: { ms: 1 } }, { cmd: "play" }]));
    assert.strictEqual(run.ok, true);
    assert.deepStrictEqual(run.steps[0].result, { waitedMs: 1 });
  });

  it("refuses bad JSON text with a named error", async () => {
    const auto = createAutomation(bindings());
    const run = await auto.runText("{nope");
    assert.strictEqual(run.ok, false);
    assert.match(run.error ?? "", /JSON/);
  });
});

describe("shipped UI recipes", () => {
  const dir = new URL("../ui-recipes/", import.meta.url);
  const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
  const allowed = new Set<string>([...UI_COMMANDS, BUILTIN_COMMAND]);

  it("has at least two recipes and all parse from raw text", () => {
    assert.ok(files.length >= 2);
    for (const f of files) {
      const parsed = parseUiRecipeText(readFileSync(new URL(f, dir), "utf8"));
      assert.strictEqual(parsed.ok, true, `${f}: ${parsed.ok ? "" : parsed.error}`);
    }
  });

  it("only names declared UI commands", () => {
    for (const f of files) {
      const r = JSON.parse(readFileSync(new URL(f, dir), "utf8")) as { steps: { cmd: string }[] };
      for (const s of r.steps) assert.ok(allowed.has(s.cmd), `${f}: unknown cmd ${s.cmd}`);
    }
  });
});
