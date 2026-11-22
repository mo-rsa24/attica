const colour = (name) => `rgb(var(--color-${name}) / <alpha-value>)`;

const colourGroup = (group, names) =>
  Object.fromEntries(names.map((name) => [name, colour(`${group}-${name}`)]));

const typeRole = (name) => [
  `var(--type-${name}-size)`,
  { lineHeight: `var(--type-${name}-line)`, fontWeight: `var(--type-${name}-weight)` },
];

const statusNames = ["neutral", "waiting", "progress", "success", "danger"].flatMap((status) =>
  ["surface", "content", "mark"].map((part) => `${status}-${part}`),
);

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      // Every value below is defined in src/styles/tokens.css.
      colors: {
        surface: colourGroup("surface", ["page", "card", "muted", "inverse"]),
        line: colourGroup("line", ["subtle", "control", "focus"]),
        content: colourGroup("content", ["primary", "body", "muted", "disabled", "inverse"]),
        action: colourGroup("action", ["primary", "primary-hover", "primary-subtle", "danger", "danger-hover"]),
        status: colourGroup("status", statusNames),
      },
      spacing: {
        label: "var(--space-label)",
        inline: "var(--space-inline)",
        "control-y": "var(--space-control-y)",
        "control-x": "var(--space-control-x)",
        field: "var(--space-field)",
        card: "var(--space-card)",
        grid: "var(--space-grid)",
        section: "var(--space-section)",
        page: "var(--space-page)",
        control: "var(--size-control)",
        popover: "var(--size-popover)",
      },
      borderRadius: {
        control: "var(--radius-control)",
        card: "var(--radius-card)",
        overlay: "var(--radius-overlay)",
        pill: "var(--radius-pill)",
      },
      boxShadow: {
        raised: "var(--shadow-raised)",
        floating: "var(--shadow-floating)",
        overlay: "var(--shadow-overlay)",
      },
      fontSize: {
        "page-title": typeRole("page-title"),
        "section-title": typeRole("section-title"),
        "card-title": typeRole("card-title"),
        body: typeRole("body"),
        label: typeRole("label"),
        caption: typeRole("caption"),
        metric: typeRole("metric"),
      },
      transitionDuration: {
        state: "var(--motion-state)",
        transition: "var(--motion-transition)",
        entrance: "var(--motion-entrance)",
      },
      transitionTimingFunction: {
        standard: "var(--ease-standard)",
      },
      opacity: {
        disabled: "var(--opacity-disabled)",
        scrim: "var(--opacity-scrim)",
      },
    },
  },
  plugins: [],
};
