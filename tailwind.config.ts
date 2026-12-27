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
          "-apple-system",
          "BlinkMacSystemFont",
          '"SF Pro Display"',
          '"SF Pro Text"',
          "system-ui",
          "sans-serif",
        ],
      },
      colors: {
        canvas: "#F5F5F7",
        panel: "#FFFFFF",
        panel2: "#F2F2F7",
        card: "#FFFFFF",
        ink: "#1D1D1F",
        muted: "#6E6E73",
        line: "rgba(0,0,0,0.06)",
        accent: "#0071E3",
        danger: "#FF3B30",
        warn: "#FF9F0A",
        ok: "#34C759",
        info: "#0071E3",
      },
      boxShadow: {
        card: "0 1px 2px rgba(0,0,0,.04), 0 8px 24px rgba(0,0,0,.04)",
        dialog: "0 24px 80px rgba(0,0,0,.18)",
        sheet: "-16px 0 48px rgba(0,0,0,.12)",
      },
      transitionTimingFunction: {
        apple: "cubic-bezier(0.25, 0.1, 0.25, 1)",
      },
    },
  },
  plugins: [],
};
export default config;
