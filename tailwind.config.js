/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "sans-serif"],
      },
      colors: {
        board: {
          light: "#f0d9b5",
          dark:  "#b58863",
          selected: "#f6f669",
          validLight: "#cdd26a",
          validDark:  "#aaa23a",
          lastLight: "#cdd26a",
          lastDark:  "#aaa23a",
        },
      },
      boxShadow: {
        piece: "0 2px 8px rgba(0,0,0,0.45)",
      },
    },
  },
  plugins: [],
};
