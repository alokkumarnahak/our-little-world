/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        serif: ['Cinzel', 'Playfair Display', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        earth: {
          50: '#f8f7f4',
          100: '#efede6',
          200: '#ddd9cc',
          300: '#c5bfa9',
          400: '#aba183',
          500: '#958a69',
          600: '#796e51',
          700: '#605740',
          800: '#4e4735',
          900: '#413b2d',
        },
        forest: {
          900: '#0b1911',
          800: '#13281d',
          700: '#1b3b2b',
        }
      }
    },
  },
  plugins: [],
};
