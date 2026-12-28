// Tailwind v4 runs as a PostCSS plugin, and without this file it never runs at all.
//
// globals.css opens with `@import "tailwindcss"`, so every component is written in utilities
// (`flex`, `hidden`, `px-2.5`, `text-[length:var(--text-sm)]`) that nothing was generating: the
// class attributes were inert strings and the app laid out as raw HTML. Next.js only runs PostCSS
// when a config exists, so its absence was silent - no warning, no error, just an unstyled page.
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
