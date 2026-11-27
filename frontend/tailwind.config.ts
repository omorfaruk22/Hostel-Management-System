import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#effaf9', 100: '#d7f2f0', 200: '#aee5e2', 300: '#7dd0cd',
          400: '#46b4b2', 500: '#239694', 600: '#0f766e', 700: '#115e59',
          800: '#134e4a', 900: '#0f3d3a', 950: '#062a28',
        },
        sidebar: { 950: '#0c1a1a', 900: '#122424', 800: '#1a2f2f', 700: '#24403f' },
        amber: { 400: '#f6c445', 500: '#eab308' },
      },
      fontFamily: {
        sans: ['"Noto Sans Bengali"', '"Hind Siliguri"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px 0 rgb(12 26 26 / 0.06), 0 1px 3px 0 rgb(12 26 26 / 0.08)',
        popover: '0 12px 40px -12px rgb(6 42 40 / 0.45)',
      },
    },
  },
  plugins: [],
};
export default config;
