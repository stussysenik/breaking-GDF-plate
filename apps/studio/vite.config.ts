import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import vueDevTools from "vite-plugin-vue-devtools";
import Components from "unplugin-vue-components/vite";
import { PrimeVueResolver } from "@primevue/auto-import-resolver";
// @ts-ignore - node builtins available at vite config runtime
import { createReadStream, existsSync, statSync } from "fs";
// @ts-ignore - node builtins available at vite config runtime
import { join } from "path";

const r = (p: string) => new URL(p, import.meta.url).pathname;
const vscode = "/Users/s3nik/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code";
const webDir = r("../web");

// Serve baked web assets when backends are down (records/rig/motion captures).
const bakedWeb = {
  name: "baked-web",
  configureServer(server: { middlewares: { use: (fn: (req: any, res: any, next: () => void) => void) => void } }) {
    server.middlewares.use((req, res, next) => {
      const url = (req.url || "").split("?")[0];
      const baked = url === "/records.json" || url === "/rig.json" || /^\/cmu-[^/]+\.json$/.test(url) || /^(\/aist\/|\/lafan1\/|\/brace\/|\/bboy\/)/.test(url);
      if (!baked) return next();
      const file = join(webDir, decodeURIComponent(url));
      if (!file.startsWith(webDir) || !existsSync(file) || !statSync(file).isFile()) return next();
      const type = file.endsWith(".json") ? "application/json" : "application/octet-stream";
      res.setHeader("Content-Type", type);
      res.setHeader("Cache-Control", "no-store");
      createReadStream(file).pipe(res);
    });
  },
};

export default defineConfig({
  plugins: [
    vue(),
    vueDevTools({
      launchEditor: vscode,
    }),
    Components({
      resolvers: [PrimeVueResolver()],
      dts: "src/components.d.ts",
    }),
    bakedWeb,
  ],
  resolve: {
    alias: {
      "@ui-tokens": r("../../packages/ui-tokens/src"),
      "@contracts": r("../../packages/contracts/src"),
    },
  },
  server: {
    port: 5173,
    strictPort: false,
    open: true,
    fs: { allow: [r("../..")] },
    proxy: {
      "/records.json": "http://127.0.0.1:8788",
      "/cmu-": "http://127.0.0.1:8765",
      "/aist/": "http://127.0.0.1:8765",
      "/lafan1/": "http://127.0.0.1:8765",
      "/brace/": "http://127.0.0.1:8765",
      "/bboy/": "http://127.0.0.1:8765",
      "/api": "http://127.0.0.1:8788",
    },
  },
});
