/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        surface: "#0f172a",
        panel:   "#111827",
        soft:    "#1f2937",
        primary: "#3b82f6",
        subtle:  "#9ca3af",
      },
    },
  },
  plugins: [],
};
