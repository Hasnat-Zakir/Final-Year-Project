// Brand colors are CSS variables so the CMS can change them at runtime (see SettingsContext).
const c = (v) => `rgb(var(${v}) / <alpha-value>)`
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        primary: c('--color-primary'),
        secondary: c('--color-secondary'),
        cream: c('--color-cream'),
        sand: c('--color-sand'),
        earth: c('--color-earth'),
        ink: c('--color-ink'),
        accent: c('--color-accent'),
        mist: c('--color-mist'),
        navy: c('--color-navy'),
      },
      fontFamily: { serif: ['"Playfair Display"', 'Georgia', 'serif'], sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'] },
      borderRadius: { xl: '12px' },
    },
  },
  plugins: [],
}
