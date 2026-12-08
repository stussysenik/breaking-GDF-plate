import { Hono } from "hono";

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
const BF = env.BF_ORIGIN ?? "http://127.0.0.1:8765";
const PORT = Number(env.PORT ?? 8788);
const app = new Hono();

app.get("/health", (c) => c.json({ ok: true, service: "breakfloor-api-gateway", bf: BF }));

app.get("/api/records/:id/gate1", async (c) => {
  const id = c.req.param("id");
  const res = await fetch(`${BF}/records.json`);
  if (!res.ok) return c.json({ ok: false, error: `records.json ${res.status}` }, 502);
  const b = (await res.json()) as { records?: Array<{ id: string; gates?: { gate1?: unknown } }> };
  const r = (b.records || []).find((x) => x.id === id);
  if (!r) return c.json({ ok: false, error: "record not found" }, 404);
  return c.json({ ok: true, id, gate1: r.gates?.gate1 ?? null, note: "record gate (no live solve)" });
});

app.post("/api/solve", async (c) => {
  // Honest: no live MuJoCo solve job wired in this slice.
  return c.json({ ok: false, status: "not_wired", note: "live solve not wired; use record gates" }, 501);
});

app.all("/api/*", async (c) => {
  const url = new URL(c.req.url);
  const target = BF + url.pathname.replace(/^\/api/, "") + url.search;
  const res = await fetch(target, {
    method: c.req.method,
    headers: c.req.raw.headers,
    body: ["GET", "HEAD"].includes(c.req.method) ? undefined : c.req.raw.body,
  });
  return new Response(res.body, { status: res.status, headers: res.headers });
});

app.get("/records.json", async (c) => {
  const res = await fetch(`${BF}/records.json`);
  return new Response(res.body, { status: res.status, headers: { "content-type": res.headers.get("content-type") ?? "application/json" } });
});

declare const Bun: { serve: (o: { port: number; fetch: typeof app.fetch }) => { url: URL } };
const server = Bun.serve({ port: PORT, fetch: app.fetch });
console.log(`api-gateway ${server.url}`);
