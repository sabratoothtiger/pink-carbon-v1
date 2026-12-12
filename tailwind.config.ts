import type { Config } from "tailwindcss";

const config = {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./app/**/*.{ts,tsx}",
    "./src/**/*.{ts,tsx}",
  ],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        // PrimeReact's dark theme (app/globals.css imports
        // primereact/resources/themes/lara-dark-pink) defines these as
        // plain CSS custom properties, but nothing wired them into
        // Tailwind - so bg-surface-a, border-surface-border, and
        // text-text-secondary (already used throughout the app) were
        // compiling to nothing. Map them to the real values so those
        // classes actually work, and stay in sync if the theme changes.
        // Design tokens defined in app/globals.css (dark default, html.light override).
        app: {
          bg: "var(--app-bg)",
          panel: "var(--app-panel)",
          inset: "var(--app-inset)",
          border: "var(--app-border)",
          text: "var(--app-text)",
          muted: "var(--app-muted)",
          accent: "var(--app-accent)",
          "accent-strong": "var(--app-accent-strong)",
          "accent-soft": "var(--app-accent-soft)",
          good: "var(--app-good)",
          bad: "var(--app-bad)",
          warn: "var(--app-warn)",
          info: "var(--app-info)",
        },
        surface: {
          a: "var(--surface-a)",
          b: "var(--surface-b)",
          c: "var(--surface-c)",
          d: "var(--surface-d)",
          border: "var(--surface-border)",
          hover: "var(--surface-hover)",
        },
        text: {
          secondary: "var(--text-color-secondary)",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
      clipPath: {
        'custom-hero': 'polygon(10% 0, 100% 0, 100% 100%, 0 100%)',
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;

export default config;
