/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  // Em telas touch, o estado :hover "gruda" após um toque, deixando cards e
  // botões com aparência selecionada sem motivo. Com este flag, todo utilitário
  // `hover:` é gerado dentro de `@media (hover: hover)`, então só vale em
  // dispositivos com mouse. Cobre os hover: inline e os usados via @apply nos
  // componentes .btn-* do index.css, sem precisar tocar em cada arquivo.
  future: {
    hoverOnlyWhenSupported: true,
  },
  theme: {
    extend: {
      colors: {
        monster: {
          // neon green accent
          accent: '#39FF14',
          'accent-dark': '#2bbf0f',
          'accent-soft': '#7bff5c',
          // near-black surfaces
          bg: '#050505',
          surface: '#0e0e0e',
          'surface-2': '#171717',
          border: '#262626',
          muted: '#8a8a8a',
          text: '#e8e8e8',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'Avenir', 'Helvetica', 'Arial', 'sans-serif'],
        display: ['"Green Energy"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        neon: '0 0 12px rgba(57, 255, 20, 0.35)',
        'neon-lg': '0 0 24px rgba(57, 255, 20, 0.5)',
      },
    },
  },
  plugins: [],
}
