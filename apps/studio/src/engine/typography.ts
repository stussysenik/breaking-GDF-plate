// Typography preference: one choice drives the whole information architecture.
// The value is a CSS font-family string applied to --sans; the choice persists
// on this machine. Presets are curated for legibility (WCAG-friendly shapes).
import { readPref, writePref } from "./storage";

export type FontPreset = {
  id: string;
  label: string;
  family: string;
  note: string;
  web?: string; // Google Fonts css2 href, loaded on demand
};

const GF = "https://fonts.googleapis.com/css2?family=";

export const FONT_PRESETS: FontPreset[] = [
  {
    id: "plex-sans",
    label: "IBM Plex Sans",
    family: "'IBM Plex Sans', 'Helvetica Neue', Arial, sans-serif",
    note: "Default",
    web: GF + "IBM+Plex+Sans:wght@400;500;600;700&display=swap",
  },
  {
    id: "system",
    label: "System UI",
    family: "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    note: "Native",
  },
  {
    id: "inter",
    label: "Inter",
    family: "'Inter', system-ui, -apple-system, sans-serif",
    note: "UI",
    web: GF + "Inter:wght@400;500;600;700&display=swap",
  },
  {
    id: "atkinson",
    label: "Atkinson Hyperlegible",
    family: "'Atkinson Hyperlegible Next', 'Atkinson Hyperlegible', system-ui, sans-serif",
    note: "Readability",
    web: GF + "Atkinson+Hyperlegible+Next:wght@400;500;600;700&display=swap",
  },
  {
    id: "source-serif",
    label: "Source Serif 4",
    family: "'Source Serif 4', Georgia, 'Times New Roman', serif",
    note: "Reading",
    web: GF + "Source+Serif+4:opsz,wght@8..60,400;8..60,600&display=swap",
  },
  {
    id: "plex-mono",
    label: "IBM Plex Mono",
    family: "'IBM Plex Mono', ui-monospace, 'SF Mono', Menlo, monospace",
    note: "Mono",
    web: GF + "IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap",
  },
];

const KEY = "bf.typography.sans";
const LINK_ID = "bf-font-web";

export function fontPreset(id: string): FontPreset {
  return FONT_PRESETS.find((p) => p.id === id) ?? FONT_PRESETS[0];
}

export function loadFont(): string {
  const id = readPref(KEY);
  return FONT_PRESETS.some((p) => p.id === id) ? (id as string) : FONT_PRESETS[0].id;
}

function ensureWeb(preset: FontPreset) {
  const old = document.getElementById(LINK_ID) as HTMLLinkElement | null;
  if (!preset.web) {
    old?.remove();
    return;
  }
  const link = old ?? document.createElement("link");
  link.id = LINK_ID;
  link.rel = "stylesheet";
  if (link.href !== preset.web) link.href = preset.web;
  if (!old) document.head.appendChild(link);
}

export function applyFont(id: string) {
  const preset = fontPreset(id);
  ensureWeb(preset);
  document.documentElement.style.setProperty("--sans", preset.family);
  document.documentElement.style.setProperty("--font-sans", preset.family);
}

export const TYPE_EVENT = "bf:typography";

export function saveFont(id: string) {
  const preset = fontPreset(id);
  writePref(KEY, preset.id);
  applyFont(preset.id);
  window.dispatchEvent(new CustomEvent(TYPE_EVENT, { detail: preset.id }));
}

export function initFont() {
  applyFont(loadFont());
}
