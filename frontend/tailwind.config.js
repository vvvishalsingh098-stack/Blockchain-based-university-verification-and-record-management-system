/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#0F2440",
          900: "#F4F7FB",
          800: "#FFFFFF",
          700: "#E5EAF1",
          600: "#CBD5E1",
        },
        teal: {
          400: "#0F766E",
          500: "#14b8a6",
          600: "#0d9488",
        },
        green: {
          50: "#F0FDF4",
          200: "#BBF7D0",
          600: "#16A34A",
          700: "#15803D",
          800: "#166534",
        },
        red: {
          50: "#FEF2F2",
          200: "#FECACA",
          600: "#DC2626",
          700: "#B91C1C",
          800: "#991B1B",
        },
        amber: {
          50: "#FFFBEB",
          200: "#FDE68A",
          600: "#D97706",
          700: "#B45309",
          800: "#92400E",
        },
      },
    },
  },
  plugins: [],
};
