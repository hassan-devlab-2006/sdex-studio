export type FontDef = { id: string; label: string; stack: string; note: string };

export const FONTS: FontDef[] = [
  { id: "inter", label: "Inter", stack: "Inter, system-ui, sans-serif", note: "Neutral UI sans" },
  { id: "geist", label: "Geist", stack: "Geist, Inter, system-ui, sans-serif", note: "Modern product sans" },
  { id: "system", label: "System UI", stack: "system-ui, -apple-system, sans-serif", note: "Native platform" },
  { id: "segoe", label: "Segoe UI", stack: "'Segoe UI', system-ui, sans-serif", note: "Windows default" },
  { id: "roboto", label: "Roboto", stack: "Roboto, system-ui, sans-serif", note: "Android default" },
  { id: "helvetica", label: "Helvetica", stack: "Helvetica, Arial, sans-serif", note: "Classic grotesk" },
  { id: "arial", label: "Arial", stack: "Arial, Helvetica, sans-serif", note: "Universal fallback" },
  { id: "verdana", label: "Verdana", stack: "Verdana, Geneva, sans-serif", note: "Wide and legible" },
  { id: "tahoma", label: "Tahoma", stack: "Tahoma, Verdana, sans-serif", note: "Compact UI" },
  { id: "trebuchet", label: "Trebuchet", stack: "'Trebuchet MS', Tahoma, sans-serif", note: "Friendly humanist" },
  { id: "narrow", label: "Arial Narrow", stack: "'Arial Narrow', Arial, sans-serif", note: "Condensed sans" },
  { id: "impact", label: "Impact", stack: "Impact, 'Arial Black', sans-serif", note: "Poster display" },
  { id: "georgia", label: "Georgia", stack: "Georgia, Cambria, serif", note: "Editorial serif" },
  { id: "times", label: "Times", stack: "'Times New Roman', Times, serif", note: "Classic serif" },
  { id: "palatino", label: "Palatino", stack: "Palatino, 'Palatino Linotype', serif", note: "Book serif" },
  { id: "garamond", label: "Garamond", stack: "Garamond, 'Times New Roman', serif", note: "Literary serif" },
  { id: "playfair", label: "Playfair", stack: "'Playfair Display', Georgia, serif", note: "High-contrast display" },
  { id: "mono", label: "Monospace", stack: "ui-monospace, SFMono-Regular, monospace", note: "Code and data" },
  { id: "menlo", label: "Menlo", stack: "Menlo, Monaco, monospace", note: "Mac monospace" },
  { id: "consolas", label: "Consolas", stack: "Consolas, 'Courier New', monospace", note: "Windows monospace" },
  { id: "courier", label: "Courier", stack: "'Courier New', Courier, monospace", note: "Typewriter" },
  { id: "cursive", label: "Script", stack: "'Segoe Script', 'Bradley Hand', cursive", note: "Handwritten" },
];

export const FONT_STACKS = FONTS.map((font) => font.stack);
