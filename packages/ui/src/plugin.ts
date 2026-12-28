import type { App } from 'vue';
import PrimeVue from 'primevue/config';
import { BreakfloorPreset } from './preset';

export type BreakfloorUiOptions = {
  darkModeSelector?: string;
  ripple?: boolean;
};

export function installBreakfloorUi(app: App, options: BreakfloorUiOptions = {}) {
  app.use(PrimeVue, {
    ripple: options.ripple ?? false,
    theme: {
      preset: BreakfloorPreset,
      options: {
        prefix: 'bf',
        darkModeSelector: options.darkModeSelector ?? '[data-theme="dark"]',
        cssLayer: false,
      },
    },
  });
}
