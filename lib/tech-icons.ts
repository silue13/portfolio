// Icônes des technologies : partagées entre l'accueil, les cartes projets, les pages projets et l'admin.

export type TechIconInfo =
  | { kind: "img"; src: string; fallback: { text: string; bg: string; fg: string } }
  | { kind: "badge"; text: string; bg: string; fg: string };

const devicon = (slug: string, variant = "original") =>
  `https://cdn.jsdelivr.net/gh/devicons/devicon@v2.16.0/icons/${slug}/${slug}-${variant}.svg`;

const img = (slug: string, text: string, variant?: string): TechIconInfo => ({
  kind: "img",
  src: devicon(slug, variant),
  fallback: { text, bg: "#EEF2F8", fg: "#11273F" },
});
const badge = (text: string, bg: string, fg = "#ffffff"): TechIconInfo => ({ kind: "badge", text, bg, fg });

const ICONS: Record<string, TechIconInfo> = {
  python: img("python", "Py"),
  html: img("html5", "H"),
  html5: img("html5", "H"),
  css: img("css3", "C"),
  css3: img("css3", "C"),
  javascript: img("javascript", "JS"),
  js: img("javascript", "JS"),
  typescript: img("typescript", "TS"),
  ts: img("typescript", "TS"),
  react: img("react", "R"),
  reactjs: img("react", "R"),
  nextjs: img("nextjs", "N"),
  next: img("nextjs", "N"),
  nodejs: img("nodejs", "N"),
  node: img("nodejs", "N"),
  vuejs: img("vuejs", "V"),
  vue: img("vuejs", "V"),
  nuxt: img("nuxtjs", "Nu"),
  nuxtjs: img("nuxtjs", "Nu"),
  angular: img("angularjs", "A"),
  angularjs: img("angularjs", "A"),
  svelte: img("svelte", "S"),
  sveltekit: img("svelte", "S"),
  astro: img("astro", "As"),
  gatsby: img("gatsby", "G"),
  vite: img("vitejs", "Vi"),
  vitejs: img("vitejs", "Vi"),
  postgresql: img("postgresql", "PG"),
  postgres: img("postgresql", "PG"),
  mysql: img("mysql", "My"),
  mongodb: img("mongodb", "M"),
  sqlite: img("sqlite", "SL"),
  git: img("git", "G"),
  github: img("github", "GH"),
  docker: img("docker", "D"),
  r: img("r", "R"),
  tailwind: img("tailwindcss", "TW"),
  tailwindcss: img("tailwindcss", "TW"),
  bootstrap: img("bootstrap", "B"),
  sass: img("sass", "S"),
  jquery: img("jquery", "jQ"),
  figma: img("figma", "F"),
  php: img("php", "PHP"),
  laravel: img("laravel", "L"),
  django: img("django", "Dj", "plain"),
  flask: img("flask", "Fl"),
  fastapi: img("fastapi", "FA"),
  wordpress: img("wordpress", "WP"),
  firebase: img("firebase", "Fb", "plain"),
  supabase: img("supabase", "Sb"),
  jupyter: img("jupyter", "Ju"),
  pandas: img("pandas", "Pd"),
  numpy: img("numpy", "Np"),
  matplotlib: img("matplotlib", "Mp"),
  plotly: img("plotly", "Pl"),
  d3js: img("d3js", "D3"),
  streamlit: img("streamlit", "St"),
  vscode: img("vscode", "VS"),
  vercel: img("vercel", "▲"),
  netlify: img("netlify", "N"),
  java: img("java", "J"),
  csharp: img("csharp", "C#"),
  cplusplus: img("cplusplus", "C++"),
  c: img("c", "C"),
  go: img("go", "Go"),
  kotlin: img("kotlin", "K"),
  swift: img("swift", "Sw"),
  dart: img("dart", "Da"),
  flutter: img("flutter", "Fl"),

  excel: badge("X", "#217346"),
  powerquery: badge("PQ", "#0E7A6B"),
  powerbi: badge("BI", "#F2C811", "#1f2937"),
  sql: badge("SQL", "#475569"),
  word: badge("W", "#2B579A"),
  powerpoint: badge("P", "#D24726"),
  googlesheets: badge("GS", "#0F9D58"),
  appsscript: badge("AS", "#4285F4"),
  googleappsscript: badge("AS", "#4285F4"),
  lookerstudio: badge("LS", "#4285F4"),
  tableau: badge("T", "#E97627"),
  spss: badge("SPSS", "#1F4E79"),
  stata: badge("St", "#1A5F8A"),
  eviews: badge("EV", "#7C3AED"),
  dash: badge("Da", "#119DFF"),
  gradio: badge("Gr", "#F97316"),
  chartjs: badge("Ch", "#FF6384"),
  shopify: badge("Sh", "#95BF47"),
  wix: badge("Wix", "#0C6EFC"),
  webflow: badge("Wf", "#4353FF"),
  githubpages: badge("GP", "#24292F"),
  render: badge("Re", "#46E3B7", "#0a1628"),
};

export function normalizeTech(name: string) {
  return (name || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\+/g, "plus")
    .replace(/#/g, "sharp")
    .replace(/[^a-z0-9]/g, "");
}

export function getTechIcon(name: string): TechIconInfo {
  const known = ICONS[normalizeTech(name)];
  if (known) return known;
  const words = (name || "").trim().split(/\s+/).filter(Boolean);
  const initials =
    words.length > 1 ? (words[0][0] + words[1][0]).toUpperCase() : (name || "").trim().slice(0, 2).toUpperCase();
  return { kind: "badge", text: initials || "?", bg: "#EEF2F8", fg: "#11273F" };
}
