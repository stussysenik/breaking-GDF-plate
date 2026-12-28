import { createApp } from "vue";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import App from "./App.vue";
import "./style.css";
import { installBreakfloorUi } from "@breakfloor/ui";
import { initFont } from "./engine/typography";

initFont();
const app = createApp(App);
app.use(installBreakfloorUi);
app.mount("#app");

new Lenis({ autoRaf: true });
