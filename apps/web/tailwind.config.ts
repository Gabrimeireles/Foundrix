import type { Config } from "tailwindcss";
// Tokens reais vindos do export do Claude Design — ver packages/design-tokens/tokens.js
// eslint-disable-next-line @typescript-eslint/no-var-requires
const tokens = require("../../packages/design-tokens/tokens.js");

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: tokens.colors,
      fontFamily: tokens.fontFamily,
      fontSize: tokens.fontSize,
      spacing: tokens.spacing,
      borderRadius: tokens.borderRadius,
      boxShadow: tokens.boxShadow
    }
  },
  plugins: [require("tailwindcss-animate")]
} satisfies Config;
