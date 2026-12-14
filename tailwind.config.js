/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ['"Space Grotesk"', "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      colors: {
        // Deep Ocean: identidade visual do Revenue Forecast CRM (Atlantic Ocean Services).
        // ocean = navio/comando (header, botões primários, painéis de destaque);
        // tide = superfície de trabalho clara com leve matiz azul-esverdeado;
        // signal = acento único de interação (links, foco, destaque de dado principal);
        // harbor = ganho, brass = atenção/latão de instrumento, rust = perda/casco oxidado.
        ocean: {
          50: "#EEF3F6",
          100: "#DCE6EC",
          200: "#B4C8D4",
          300: "#82A2B6",
          400: "#4C7490",
          500: "#2F5872",
          600: "#1E415A",
          700: "#163349",
          800: "#0E2A3E",
          900: "#0B2033",
          950: "#061826",
        },
        tide: {
          50: "#F7FAFA",
          100: "#EEF4F4",
          200: "#E2EBEB",
        },
        signal: {
          50: "#E8F7F8",
          100: "#CDEEF0",
          200: "#9ADDE1",
          300: "#5FC6CC",
          400: "#2FB0B8",
          500: "#16959D",
          600: "#107880",
          700: "#0B5F66",
        },
        brass: {
          50: "#FBF3E6",
          100: "#F2DFB8",
          500: "#B9832F",
          600: "#966926",
          700: "#7A5420",
        },
        harbor: {
          500: "#1E8F6B",
          600: "#167256",
        },
        rust: {
          50: "#FBEEEC",
          500: "#B3473C",
          600: "#8F3931",
        },
      },
      boxShadow: {
        soft: "0 16px 48px rgba(6, 24, 38, 0.10)",
        deck: "0 1px 0 rgba(255,255,255,0.06) inset, 0 20px 40px rgba(6, 24, 38, 0.35)",
      },
    },
  },
  plugins: [],
};
