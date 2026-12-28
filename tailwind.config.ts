import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        buttercream: "#FBF3DF",
        cream: "#FFF9EB",
        "cream-nav": "#FFF8E6",
        champagne: "#F4C844",
        "champagne-hover": "#E5B832",
        emerald: {
          action: "#07A843",
          hover: "#059139",
        },
        forest: "#0A2916",
        ink: "#111712",
      },
      fontFamily: {
        display: ["var(--font-lilita-one)", "cursive"],
        fredoka: ["var(--font-fredoka)", "sans-serif"],
        nunito: ["var(--font-nunito)", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "monospace"],
      },
      boxShadow: {
        "neo-sm": "0 4px 0 #111712",
        "neo-md": "0 6px 0 #111712",
        "neo-card": "6px 6px 0 #111712",
        "neo-lg": "7px 7px 0 #111712",
      },
    },
  },
  plugins: [],
};

export default config;
