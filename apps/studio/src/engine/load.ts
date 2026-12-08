import { Effect } from "effect";
import type { Bundle } from "../../../../packages/contracts/src/index";

export const loadBundle = (url = "/records.json") =>
  Effect.tryPromise({
    try: async () => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`records.json ${res.status}`);
      return (await res.json()) as Bundle;
    },
    catch: (e) => (e instanceof Error ? e : new Error(String(e))),
  });
