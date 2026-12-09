// The one job store the Studio reports through, scriptable in dev like `ui`:
// `jobs.log()` shows every transition of the session.
import { createJobs } from "./jobs";

export const jobs = createJobs();

if (import.meta.env.DEV) {
  (window as unknown as { jobs: typeof jobs }).jobs = jobs;
}
