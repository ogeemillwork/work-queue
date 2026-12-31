import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "var(--font-inter)",
          "-apple-system",
          "BlinkMacSystemFont",
          '"SF Pro Display"',
          '"SF Pro Text"',
          "Inter",
          "system-ui",
          "sans-serif",
        ],
      },
      colors: {
        canvas: "#F3F3F6",
        panel: "#FFFFFF",
        panel2: "#F2F2F7",
        fill: "#E8E8ED",
        card: "#FFFFFF",
        ink: "#1C1C1E",
        muted: "#6C6C70",
        faint: "#8E8E93",
        line: "rgba(28,28,30,0.08)",
        accent: "#0071E3",
        accentSoft: "#E8F2FC",
        danger: "#FF3B30",
        dangerSoft: "#FDECEA",
        warn: "#FF9F0A",
        warnSoft: "#FFF4E0",
        ok: "#34C759",
        okSoft: "#E5F6EB",
        info: "#0071E3",
        blocked: "#FF3B30",
        done: "#34C759",
      },
      borderRadius: {
        xs: "8px",
        sm: "10px",
        md: "12px",
        lg: "16px",
        xl: "20px",
        "2xl": "24px",
      },
      boxShadow: {
        card: "0 0 0 1px rgba(28,28,30,0.04), 0 1px 2px rgba(28,28,30,0.04), 0 8px 24px rgba(28,28,30,0.05)",
        lift: "0 0 0 1px rgba(28,28,30,0.05), 0 8px 28px rgba(28,28,30,0.08)",
        dialog: "0 0 0 1px rgba(28,28,30,0.06), 0 24px 80px rgba(28,28,30,0.18)",
        sheet: "0 -8px 40px rgba(28,28,30,0.12)",
        fab: "0 8px 24px rgba(0,113,227,0.28), 0 2px 6px rgba(0,113,227,0.18)",
      },
      spacing: {
        4.5: "18px",
        13: "52px",
        15: "60px",
        18: "72px",
      },
      transitionTimingFunction: {
        apple: "cubic-bezier(0.25, 0.1, 0.25, 1)",
      },
    },
  },
  plugins: [],
};
export default config;
