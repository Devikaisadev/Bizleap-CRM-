/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        biz: {
          charcoal: '#122022',
          'charcoal-soft': '#1B2F32',
          'charcoal-muted': '#5F6B6D',
          bg: '#F4F6F7',
          card: '#FFFFFF',
          border: '#E5E9EC',
          yellow: '#DAF4AA',
          'yellow-hover': '#CBEB8E',
          'yellow-soft': '#F2FBE2',
          lime: '#DAF4AA',
          'lime-hover': '#CBEB8E',
          'lime-soft': '#F2FBE2',
          'lime-ink': '#213B0C',
          turquoise: '#96D8D0',
          'turquoise-soft': '#E4F6F4',
          'turquoise-ink': '#16524B',
          pink: '#F1B4B9',
          'pink-soft': '#FDF0F1',
          'pink-ink': '#742C34',
          blue: '#E4F6F4',
          'blue-ink': '#16524B',
          lavender: '#EDF2F7',
          'lavender-ink': '#122022',
          beige: '#FDF0F1',
          'beige-ink': '#742C34',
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
        card: '0 1px 3px rgba(18, 32, 34, 0.04), 0 1px 2px rgba(18, 32, 34, 0.02)',
        elevated: '0 10px 28px rgba(18, 32, 34, 0.09)',
      },
    },
  },
  plugins: [],
};
