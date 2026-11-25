/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'Segoe UI', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        brand: {
          50: '#eff4fa',
          100: '#dce6f2',
          200: '#bfcee0',
          500: '#2b5282',
          600: '#1e3a5f',
          700: '#162c49',
        },
        canvas: '#f1f3f5',
        surface: '#ffffff',
        mutedSurface: '#e9edf2',
      },
    },
  },
  plugins: [],
};
