import { Effect } from "effect";
import type { Bundle, Rig } from "../../../../packages/contracts/src/index";
import { api } from "./api";

export const loadBundle = (url = "/records.json") =>
  Effect.tryPromise({
    try: async () => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`records.json ${res.status}`);
      return (await res.json()) as Bundle;
    },
    catch: (e) => (e instanceof Error ? e : new Error(String(e))),
  });

// Joint names, bone edges and mass fractions come from the solver's own rig, never a local copy.
export const loadRig = () =>
  Effect.tryPromise({
    try: async () => {
      const res = await fetch(api("/api/rig"));
      if (!res.ok) throw new Error(`rig ${res.status}`);
      return (await res.json()) as Rig;
    },
    catch: (e) => (e instanceof Error ? e : new Error(String(e))),
  });
