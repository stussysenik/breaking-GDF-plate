import type { Meta, StoryObj } from "@storybook/vue3-vite";

const meta: Meta = {
  title: "Design/Tokens",
};
export default meta;

export const Palette: StoryObj = {
  render: () => ({
    template: `
      <div style="display:grid;gap:16px;font-family:var(--sans);color:var(--ink);background:var(--bg);padding:16px">
        <div style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)">Carbon / Vercel high-contrast tokens</div>
        <div style="display:grid;grid-template-columns:repeat(5, minmax(0,1fr));gap:8px">
          <div v-for="c in colors" :key="c" style="border:1px solid var(--line);background:var(--surface)">
            <div :style="{height:'56px', background:'var(--color-'+c)}"></div>
            <div style="padding:8px;font-size:11px;font-family:var(--mono);color:var(--muted)">{{c}}</div>
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button style="padding:8px 12px;border:1px solid var(--line);background:var(--surface)">Default</button>
          <button style="padding:8px 12px;border:1px solid var(--color-accent);background:var(--color-accent);color:white">Accent</button>
          <button style="padding:8px 12px;border:1px solid var(--color-danger);color:var(--color-danger);background:transparent">Danger</button>
        </div>
      </div>
    `,
    data: () => ({ colors: ["bg","surface","surface2","ink","muted","line","accent","accentWarm","success","danger"] }),
  }),
};

export const Spacing: StoryObj = {
  render: () => ({
    template: `
      <div style="display:grid;gap:10px;font-family:var(--sans);color:var(--ink)">
        <div v-for="s in spaces" :key="s.name" style="display:flex;align-items:center;gap:12px">
          <div style="width:48px;font-size:11px;font-family:var(--mono);color:var(--muted)">{{s.name}}</div>
          <div :style="{width:s.value,height:'16px',background:'var(--color-accent)'}"></div>
          <div style="font-size:11px;color:var(--muted)">{{s.value}}</div>
        </div>
      </div>
    `,
    data: () => ({ spaces: [{name:"s-1",value:"4px"},{name:"s-2",value:"8px"},{name:"s-3",value:"12px"},{name:"s-4",value:"16px"},{name:"s-5",value:"24px"},{name:"s-6",value:"32px"},{name:"s-7",value:"48px"}] }),
  }),
};
