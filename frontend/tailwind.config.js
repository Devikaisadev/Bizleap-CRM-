/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        biz: {
          charcoal: '#292929',
          'charcoal-soft': '#383838',
          'charcoal-muted': '#525252',
          bg: '#F8F7F5',
          card: '#FFFFFF',
          border: '#E4E1DE',
          yellow: '#F5D66B',
          'yellow-hover': '#ECC84C',
          'yellow-soft': '#FDF6DC',
          blue: '#DCE8F2',
          'blue-ink': '#2C5170',
          lavender: '#E6E1F3',
          'lavender-ink': '#4B3E73',
          beige: '#EFE8DC',
          'beige-ink': '#63533C',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
      },
      boxShadow: {
        card: '0 1px 2px rgba(41, 41, 41, 0.04)',
        elevated: '0 8px 24px rgba(41, 41, 41, 0.08)',
      },
    },
  },
  plugins: [],
};
