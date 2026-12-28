import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#0A0B0E",
        surface: "#12151C",
        "surface-elevated": "#181C26",
        venus: {
          light: "#F5B041",
          DEFAULT: "#E5AF3C",
          gold: "#D4AF37",
        },
        emerald: {
          DEFAULT: "#10B981",
          glow: "#34D399",
        },
        danger: "#EF4444",
        muted: "#94A3B8",
      },
      fontFamily: {
        sans: ["var(--font-jakarta)", "var(--font-inter)", "system-ui", "sans-serif"],
      },
      borderRadius: {
        card: "16px",
        btn: "12px",
      },
      backgroundImage: {
        "venus-gradient": "linear-gradient(135deg, #F5B041 0%, #D4AF37 100%)",
        "obsidian-radial":
          "radial-gradient(ellipse 80% 50% at 50% -20%, rgba(245,176,65,0.14), transparent)",
        "orb-gold":
          "radial-gradient(circle, rgba(245,176,65,0.38) 0%, rgba(212,175,55,0.12) 45%, transparent 72%)",
      },
      boxShadow: {
        gold: "0 0 28px rgba(245, 176, 65, 0.22)",
        "gold-lg": "0 0 42px rgba(245, 176, 65, 0.32)",
        emerald: "0 0 24px rgba(16, 185, 129, 0.20)",
        card: "0 10px 34px rgba(0, 0, 0, 0.48)",
      },
    },
  },
  plugins: [],
};

export default config;
