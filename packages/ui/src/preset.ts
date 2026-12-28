import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

// Maps PrimeVue semantic tokens to Breakfloor design tokens.
// Source of truth for values: packages/ui-tokens/src/tokens/*
export const BreakfloorPreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: '{blue.50}',
      100: '{blue.100}',
      200: '{blue.200}',
      300: '{blue.300}',
      400: '{blue.400}',
      500: '{blue.500}',
      600: '{blue.600}',
      700: '{blue.700}',
      800: '{blue.800}',
      900: '{blue.900}',
      950: '{blue.950}',
    },
    colorScheme: {
      light: {
        primary: {
          color: '#0F62FE',
          contrastColor: '#FFFFFF',
          hoverColor: '#0353E9',
          activeColor: '#0043CE',
        },
        surface: {
          0: '#FFFFFF',
          50: '#F4F4F4',
          100: '#E8E8E8',
          200: '#D1D1D1',
          300: '#A8A8A8',
          400: '#8D8D8D',
          500: '#6F6F6F',
          600: '#525252',
          700: '#3A3A3A',
          800: '#262626',
          900: '#161616',
          950: '#000000',
        },
        formField: {
          background: '#FFFFFF',
          borderColor: '#D1D1D1',
          hoverBorderColor: '#161616',
          focusBorderColor: '#0F62FE',
          color: '#161616',
          placeholderColor: '#525252',
        },
        text: {
          color: '#161616',
          hoverColor: '#161616',
          mutedColor: '#525252',
        },
        content: {
          background: '#FFFFFF',
          hoverBackground: '#F4F4F4',
          borderColor: '#D1D1D1',
          color: '#161616',
        },
      },
      dark: {
        primary: {
          color: '#4589FF',
          contrastColor: '#000000',
          hoverColor: '#78A9FF',
          activeColor: '#A6C8FF',
        },
        surface: {
          0: '#000000',
          50: '#161616',
          100: '#262626',
          200: '#3A3A3A',
          300: '#525252',
          400: '#6F6F6F',
          500: '#8D8D8D',
          600: '#A8A8A8',
          700: '#C6C6C6',
          800: '#E0E0E0',
          900: '#F4F4F4',
          950: '#FFFFFF',
        },
        formField: {
          background: '#161616',
          borderColor: '#3A3A3A',
          hoverBorderColor: '#F4F4F4',
          focusBorderColor: '#4589FF',
          color: '#F4F4F4',
          placeholderColor: '#A8A8A8',
        },
        text: {
          color: '#F4F4F4',
          hoverColor: '#F4F4F4',
          mutedColor: '#A8A8A8',
        },
        content: {
          background: '#161616',
          hoverBackground: '#262626',
          borderColor: '#3A3A3A',
          color: '#F4F4F4',
        },
      },
    },
  },
});
