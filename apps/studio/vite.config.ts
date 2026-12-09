import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import vueDevTools from "vite-plugin-vue-devtools";

const r = (p: string) => new URL(p, import.meta.url).pathname;

export default defineConfig({
  plugins: [
    vue(),
    vueDevTools({
      launchEditor: "code",
    }),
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
      "/api": "http://127.0.0.1:8788",
    },
  },
});
