import { Hono } from "hono";

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
const BF = env.BF_ORIGIN ?? "http://127.0.0.1:8765";
const PORT = Number(env.PORT ?? 8787);
const app = new Hono();

app.get("/health", (c) => c.json({ ok: true, service: "breakfloor-api-gateway", bf: BF }));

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

export default { port: PORT, fetch: app.fetch };
