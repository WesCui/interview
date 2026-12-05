/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: {
          primary: 'rgb(var(--c-bg-primary) / <alpha-value>)',
          secondary: 'rgb(var(--c-bg-secondary) / <alpha-value>)',
          tertiary: 'rgb(var(--c-bg-tertiary) / <alpha-value>)',
          hover: 'rgb(var(--c-bg-hover) / <alpha-value>)',
        },
        accent: {
          blue: 'rgb(var(--c-accent-blue) / <alpha-value>)',
          green: 'rgb(var(--c-accent-green) / <alpha-value>)',
          red: 'rgb(var(--c-accent-red) / <alpha-value>)',
          amber: 'rgb(var(--c-accent-amber) / <alpha-value>)',
        },
        text: {
          primary: 'rgb(var(--c-text-primary) / <alpha-value>)',
          secondary: 'rgb(var(--c-text-secondary) / <alpha-value>)',
          muted: 'rgb(var(--c-text-muted) / <alpha-value>)',
        },
        apple: {
          canvas: 'var(--apple-canvas, rgb(var(--c-bg-primary)))',
          surface: 'var(--apple-surface, rgb(var(--c-bg-secondary)))',
          elevated: 'var(--apple-elevated, rgb(var(--c-surface-elevated)))',
          fill: 'var(--apple-fill, rgb(var(--c-bg-tertiary) / 0.6))',
          'fill-hover': 'var(--apple-fill-hover, rgb(var(--c-bg-hover) / 0.8))',
          separator: 'var(--apple-separator, rgb(var(--c-border-subtle) / 0.5))',
          accent: 'var(--apple-accent, rgb(var(--c-accent-blue)))',
        },
      },
      transitionTimingFunction: {
        apple: 'cubic-bezier(0.25, 0.1, 0.25, 1)',
        'apple-spring': 'cubic-bezier(0.32, 0.72, 0, 1)',
      },
    },
  },
  plugins: [],
}
