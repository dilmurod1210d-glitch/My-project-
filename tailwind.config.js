/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#effaf8', 100: '#d7f2ee', 200: '#b0e4dc', 500: '#14a090',
          600: '#0f8577', 700: '#0f766e', 800: '#115e58', 900: '#134e4a',
        },
      },
    },
  },
  plugins: [],
};
