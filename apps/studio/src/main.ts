import { createApp } from "vue";
import App from "./App.vue";
import "./style.css";
import { installBreakfloorUi } from "@breakfloor/ui";

const app = createApp(App);
app.use(installBreakfloorUi);
app.mount("#app");
