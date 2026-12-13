// Deep Slate + Emerald FinTech palette for AuditFlow.

export interface PageTheme {
  /** Tailwind gradient stops for buttons, icon badges and bars */
  gradient: string;
  /** CSS gradient for gradient text and gradient borders, on the dark page */
  css: string;
  /** the same gradient in deeper steps, legible on the light page */
  cssLight: string;
  /** three aurora blob colours */
  aurora: [string, string, string];
  /** single-series chart colour */
  accent: string;
  /** small uppercase label above the page title */
  eyebrow: string;
  /** soft glow behind icon badges */
  glow: string;
}

const EMERALD_THEME: PageTheme = {
  gradient: "from-emerald-600 to-teal-600",
  css: "linear-gradient(0deg, #34d399, #10b981)",
  cssLight: "linear-gradient(0deg, #059669, #0d9488)",
  aurora: ["#059669", "#0d9488", "#10b981"],
  accent: "#059669",
  eyebrow: "text-emerald-700 dark:text-emerald-400",
  glow: "shadow-sm",
};

export const THEMES = {
  aurora: EMERALD_THEME,
  orchid: EMERALD_THEME,
  ocean: EMERALD_THEME,
  sunset: EMERALD_THEME,
  lagoon: EMERALD_THEME,
  nebula: EMERALD_THEME,
} satisfies Record<string, PageTheme>;

export type ThemeKey = keyof typeof THEMES;

/** Which colour story belongs to which route. */
export function themeForPath(pathname: string): ThemeKey {
  if (pathname.startsWith("/upload")) return "orchid";
  if (pathname.startsWith("/batches")) return "ocean";
  if (pathname.startsWith("/review")) return "sunset";
  if (pathname.startsWith("/export")) return "lagoon";
  if (pathname.startsWith("/monitoring")) return "nebula";
  return "aurora";
}
