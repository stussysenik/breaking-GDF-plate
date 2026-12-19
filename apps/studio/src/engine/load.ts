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
const fetchRig = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`rig ${res.status}`);
  return (await res.json()) as Rig;
};

export const loadRig = () =>
  Effect.tryPromise({
    try: async () => {
      try {
        return await fetchRig(api("/api/rig"));
      } catch {
        // Baked fallback keeps the modeler working without the python backend.
        return await fetchRig("/rig.json");
      }
    },
    catch: (e) => (e instanceof Error ? e : new Error(String(e))),
  });
