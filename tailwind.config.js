/** @type {import('tailwindcss').Config}
 *
 * Les classes Tailwind pointent vers les variables CSS écrites par <ReveProvider>.
 * Aucune valeur en dur : la palette suit le papier de l'écran.
 */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--reve-bg)',
        ink: 'var(--reve-ink)',
        'ink-soft': 'var(--reve-ink-soft)',
        'ink-faint': 'var(--reve-ink-faint)',
        accent: 'var(--reve-accent)',
        'accent-hover': 'var(--reve-accent-hover)',
        rule: 'var(--reve-rule)',
      },
      // Les polices réellement chargées (src/polices.css) — trois, jamais plus.
      fontFamily: {
        bodoni: ['"Bodoni Moda"', 'serif'],
        texte: ['"Bodoni Texte"', 'serif'],
        gothique: ['"League Gothic"', 'sans-serif'],
      },
      fontSize: {
        'micro': ['0.875rem', { lineHeight: '1.4' }],
        'sm-plus': ['0.95rem', { lineHeight: '1.5' }],
      },
      lineHeight: {
        relax: '1.6',
        vers: '1.6',
      },
    },
  },
  plugins: [],
}
