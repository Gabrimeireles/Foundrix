import type { Config } from "tailwindcss";
// Tokens virão do export do Claude Design -> packages/design-tokens
import tokens from "../../packages/design-tokens/tokens.json";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: tokens.colors,
      fontFamily: tokens.fontFamily,
      borderRadius: tokens.borderRadius
    }
  },
  plugins: [require("tailwindcss-animate")]
} satisfies Config;
