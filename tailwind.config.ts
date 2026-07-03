import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: ["./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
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
      fontFamily: {
        serif: ["'Lora'", "Georgia", "serif"],
        sans:  ["'Geist'", "system-ui", "sans-serif"],
      },
      fontSize: {
        micro:     ["11px", { lineHeight: "1.4",  letterSpacing: "0.08em" }],
        label:     ["12px", { lineHeight: "1.4",  letterSpacing: "0.10em" }],
        "body-sm": ["13px", { lineHeight: "1.55" }],
        body:      ["15px", { lineHeight: "1.6"  }],
        "body-lg": ["18px", { lineHeight: "1.7"  }],
        title:   ["clamp(20px,2.5vw,28px)", { lineHeight: "1.25", letterSpacing: "-0.02em"  }],
        heading: ["clamp(28px,4vw,48px)",   { lineHeight: "1.1",  letterSpacing: "-0.025em" }],
        display: ["clamp(40px,6vw,72px)",   { lineHeight: "1.0",  letterSpacing: "-0.03em"  }],
        hero:    ["clamp(52px,8vw,108px)",  { lineHeight: "0.95", letterSpacing: "-0.04em"  }],
      },
      colors: {
        border: "hsl(var(--border))",
        input:  "hsl(var(--input))",
        ring:   "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground:  "hsl(var(--foreground))",
        primary: {
          DEFAULT:    "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT:    "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT:    "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT:    "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT:    "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT:    "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT:    "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        sidebar: {
          DEFAULT:              "hsl(var(--sidebar-background))",
          foreground:           "hsl(var(--sidebar-foreground))",
          primary:              "hsl(var(--sidebar-primary))",
          "primary-foreground": "hsl(var(--sidebar-primary-foreground))",
          accent:               "hsl(var(--sidebar-accent))",
          "accent-foreground":  "hsl(var(--sidebar-accent-foreground))",
          border:               "hsl(var(--sidebar-border))",
          ring:                 "hsl(var(--sidebar-ring))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      boxShadow: {
        editorial:      "4px 4px 0 0 hsl(var(--foreground))",
        "editorial-sm": "2px 2px 0 0 hsl(var(--foreground))",
        "editorial-lg": "6px 6px 0 0 hsl(var(--foreground))",
        soft:           "0 2px 20px -4px rgba(0,0,0,0.08)",
        "soft-md":      "0 4px 40px -8px rgba(0,0,0,0.10)",
        "soft-lg":      "0 8px 60px -12px rgba(0,0,0,0.12)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to:   { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to:   { height: "0" },
        },
        marquee: {
          from: { transform: "translateX(0)" },
          to:   { transform: "translateX(-50%)" },
        },
        "marquee-reverse": {
          from: { transform: "translateX(-50%)" },
          to:   { transform: "translateX(0)" },
        },
        "fade-up": {
          from: { opacity: "0", transform: "translateY(24px)" },
          to:   { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": {
          from: { opacity: "0" },
          to:   { opacity: "1" },
        },
        shimmer: {
          "0%":   { backgroundPosition: "-200% center" },
          "100%": { backgroundPosition: "200% center" },
        },
        grain: {
          "0%,100%": { transform: "translate(0,0)" },
          "10%": { transform: "translate(-2%,-3%)" },
          "20%": { transform: "translate(3%,1%)" },
          "30%": { transform: "translate(-1%,4%)" },
          "40%": { transform: "translate(4%,-2%)" },
          "50%": { transform: "translate(-3%,0%)" },
          "60%": { transform: "translate(1%,3%)" },
          "70%": { transform: "translate(-4%,-1%)" },
          "80%": { transform: "translate(2%,-4%)" },
          "90%": { transform: "translate(-1%,2%)" },
        },
        "float-y": {
          "0%,100%": { transform: "translateY(0)" },
          "50%":     { transform: "translateY(-6px)" },
        },
        "line-grow": {
          from: { transform: "scaleX(0)" },
          to:   { transform: "scaleX(1)" },
        },
      },
      animation: {
        "accordion-down":  "accordion-down 0.2s ease-out",
        "accordion-up":    "accordion-up 0.2s ease-out",
        marquee:           "marquee 28s linear infinite",
        "marquee-slow":    "marquee 50s linear infinite",
        "marquee-reverse": "marquee-reverse 34s linear infinite",
        "fade-up":         "fade-up 0.6s ease-out forwards",
        "fade-in":         "fade-in 0.4s ease-out forwards",
        shimmer:           "shimmer 3s ease infinite",
        grain:             "grain 8s steps(10) infinite",
        "float-y":         "float-y 4s ease-in-out infinite",
        "line-grow":       "line-grow 0.8s ease-out forwards",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;
