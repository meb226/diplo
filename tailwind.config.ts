import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Sampled from the 1984+ OFM diplomatic plate.
        plate: {
          navy: "#12233f",
          panel: "#f2f0e9",
          stripe: "#b3242c",
        },
      },
      fontFamily: {
        plate: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
