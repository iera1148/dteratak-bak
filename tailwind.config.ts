import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        emerald: {
          DEFAULT: "#145C43",
          dark: "#123D32",
          sage: "#87A98C",
          mint: "#E8F4EC",
        },
        ivory: "#FAF8F2",
        gold: "#C5A46D",
        charcoal: "#26332D",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        serif: ["Georgia", "Cambria", "serif"],
      },
    },
  },
  plugins: [],
} satisfies Config;
