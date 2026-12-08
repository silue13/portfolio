// Analyse d'une page web (sans dépendance) : titre, description, icônes, image d'aperçu,
// technologies détectées et catégorie probable. Fonctions pures, testables isolément.

export type ParsedSite = {
  title: string;
  description: string;
  siteName: string;
  icons: { href: string; size: number; apple: boolean; svg: boolean }[];
  image: string | null;
  tech: string[];
  category: "data" | "web";
  repoUrl: string | null;
};

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", copy: "©", hellip: "…", ndash: "–", mdash: "—",
  laquo: "«", raquo: "»", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", euro: "€",
  eacute: "é", egrave: "è", ecirc: "ê", euml: "ë", agrave: "à", acirc: "â", ccedil: "ç", icirc: "î", iuml: "ï",
  ocirc: "ô", ouml: "ö", ugrave: "ù", ucirc: "û", uuml: "ü", Eacute: "É", Egrave: "È", Agrave: "À", Ccedil: "Ç",
};

export function decodeEntities(s: string) {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n] ?? ENTITIES[n.toLowerCase()] ?? m)
    .replace(/\s+/g, " ")
    .trim();
}

function attr(tag: string, name: string): string | null {
  const m = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(tag);
  return m ? (m[1] ?? m[2] ?? m[3] ?? "") : null;
}

function metaContent(html: string, keys: string[]): string {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const key = (attr(tag, "property") ?? attr(tag, "name") ?? "").toLowerCase();
    if (keys.includes(key)) {
      const c = attr(tag, "content");
      if (c && c.trim()) return decodeEntities(c);
    }
  }
  return "";
}

function absolute(href: string, base: string): string | null {
  try {
    const u = new URL(href, base);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** « Mon app | Vercel » → « Mon app » (on garde la partie la plus parlante). */
export function cleanTitle(title: string, siteName = "") {
  let t = title.trim();
  const parts = t.split(/\s+[|·•–—-]\s+/).map((p) => p.trim()).filter(Boolean);
  if (parts.length > 1) {
    const generic = /^(home|accueil|welcome|bienvenue|index|vercel|netlify|github|streamlit)$/i;
    t = parts.find((p) => !generic.test(p) && p.length >= 3) ?? parts[0];
  }
  if (!t || /^(home|accueil|index|react app|vite \+ react(?: \+ ts)?|create next app|document)$/i.test(t)) {
    t = siteName || t;
  }
  return t.slice(0, 120);
}

/* ---------- Détection des technologies ---------- */

type Sig = { name: string; html?: RegExp; header?: RegExp; host?: RegExp; implies?: string[]; data?: boolean };

const SIGNATURES: Sig[] = [
  { name: "Next.js", html: /\/_next\/static|__NEXT_DATA__|next-route-announcer|self\.__next_f/, header: /x-powered-by:\s*next\.js|x-nextjs-/i, implies: ["React"] },
  { name: "Nuxt", html: /__NUXT__|\/_nuxt\//, implies: ["Vue.js"] },
  { name: "Gatsby", html: /___gatsby/, implies: ["React"] },
  { name: "Astro", html: /<astro-island|data-astro-cid|\/_astro\// },
  { name: "SvelteKit", html: /__sveltekit|data-sveltekit/, implies: ["Svelte"] },
  { name: "Svelte", html: /class="[^"]*\bsvelte-[a-z0-9]{5,}/ },
  { name: "Angular", html: /\bng-version="|<app-root/ },
  { name: "Vue.js", html: /\bdata-v-[0-9a-f]{8}\b|vue(?:\.runtime)?(?:\.global)?(?:\.prod)?(?:\.min)?\.js|__VUE__|<div id="app"><\/div>/ },
  { name: "React", html: /data-reactroot|react-dom(?:\.production)?(?:\.min)?\.js|<div id="root"><\/div>/ },
  { name: "Vite", html: /\/@vite\/client|<script type="module" crossorigin src="\/assets\/index-[\w-]+\.js"/ },
  { name: "Tailwind CSS", html: /(?:\b(?:bg|text|border)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|[1-9]00|950)\b[\s\S]*){3}/ },
  { name: "Bootstrap", html: /bootstrap(?:\.bundle)?(?:\.min)?\.(?:css|js)|class="[^"]*\bcol-(?:sm|md|lg|xl)-\d/ },
  { name: "jQuery", html: /jquery(?:-\d[\d.]*)?(?:\.min)?\.js/i },
  { name: "WordPress", html: /\/wp-content\/|\/wp-includes\//, implies: ["PHP"] },
  { name: "Shopify", html: /cdn\.shopify\.com|Shopify\.theme/ },
  { name: "Wix", html: /static\.wixstatic\.com|_wixCIDX|wix-bolt/ },
  { name: "Webflow", html: /data-wf-page|webflow\.(?:js|css)/ },
  { name: "Laravel", header: /set-cookie:[^\n]*laravel_session/i, implies: ["PHP"] },
  { name: "PHP", header: /x-powered-by:\s*php/i },
  { name: "Django", html: /csrfmiddlewaretoken/, header: /set-cookie:[^\n]*csrftoken=/i, implies: ["Python"] },
  { name: "Flask", header: /server:\s*werkzeug/i, implies: ["Python"] },
  { name: "Firebase", html: /firebasejs|firebaseapp\.com|\/__\/firebase\//, host: /\.(?:web\.app|firebaseapp\.com)$/ },
  { name: "Supabase", html: /\.supabase\.co\b/ },
  { name: "Streamlit", html: /streamlit/i, host: /\.streamlit\.app$/, implies: ["Python"], data: true },
  { name: "Gradio", html: /gradio_config|gradio-app|__gradio/i, implies: ["Python"], data: true },
  { name: "Dash", html: /_dash-config|dash-renderer|id="_dash-app-content"/, implies: ["Python", "Plotly"], data: true },
  { name: "Plotly", html: /plotly(?:-latest|-\d[\d.]*)?(?:\.min)?\.js|cdn\.plot\.ly/, data: true },
  { name: "Chart.js", html: /chart(?:\.umd)?(?:\.min)?\.js|chartjs/i },
  { name: "D3.js", html: /d3(?:\.v\d)?(?:\.min)?\.js|d3js\.org/ },
  { name: "Power BI", host: /(?:^|\.)powerbi\.com$/, data: true },
  { name: "Tableau", host: /(?:^|\.)tableau\.com$/, data: true },
  { name: "Looker Studio", host: /^(?:lookerstudio|datastudio)\.google\.com$/, data: true },
  { name: "Google Sheets", host: /^docs\.google\.com$/, data: true },
  { name: "Google Apps Script", host: /^script\.google(?:usercontent)?\.com$/ },
  { name: "Vercel", header: /x-vercel-id|server:\s*vercel/i, host: /\.vercel\.app$/ },
  { name: "Netlify", header: /x-nf-request-id|server:\s*netlify/i, host: /\.netlify\.app$/ },
  { name: "GitHub Pages", host: /\.github\.io$/, header: /server:\s*github\.com/i },
  { name: "Render", host: /\.onrender\.com$/, header: /x-render-origin-server/i },
];

const DATA_HINT = /\b(dashboard|tableau de bord|data|donn[ée]es|analyse|analytics|kpi|statisti|machine learning|pr[ée]diction|visuali[sz]ation)\b/i;

export function detectTech(html: string, headers: string, host: string) {
  const found = new Set<string>();
  let data = false;
  for (const s of SIGNATURES) {
    const hit = (s.html && s.html.test(html)) || (s.header && s.header.test(headers)) || (s.host && s.host.test(host));
    if (hit) {
      found.add(s.name);
      s.implies?.forEach((i) => found.add(i));
      if (s.data) data = true;
    }
  }
  // un framework précis rend inutile la mention générique
  if (found.has("SvelteKit")) found.delete("Svelte");
  // Streamlit, Gradio et Dash utilisent React en interne : ce n'est pas ton choix technique
  if (found.has("Streamlit") || found.has("Gradio") || found.has("Dash")) found.delete("React");
  // ordre : frameworks d'abord, hébergement à la fin
  const hosting = ["Vercel", "Netlify", "GitHub Pages", "Render"];
  const list = [...found].sort((a, b) => Number(hosting.includes(a)) - Number(hosting.includes(b)));
  return { tech: list, data };
}

/** « analyse-ventes.streamlit.app » → « Analyse ventes » */
export function prettyHost(host: string) {
  const label = host.replace(/^www\./, "").split(".")[0] ?? "";
  const words = label.replace(/[-_]+/g, " ").replace(/\b[0-9a-f]{6,}\b/gi, "").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : "";
}

export function parseHtml(html: string, pageUrl: string, headers = ""): ParsedSite {
  const host = new URL(pageUrl).hostname.toLowerCase();
  const head = html.slice(0, 400_000);

  const siteName = metaContent(head, ["og:site_name", "application-name"]);
  const rawTitle =
    metaContent(head, ["og:title", "twitter:title"]) || decodeEntities(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(head)?.[1] ?? "");
  let title = cleanTitle(rawTitle, siteName);
  // titre générique de la plateforme (« Streamlit », « React App »…) → nom tiré de l'adresse
  if (!title || /^(streamlit|gradio|dash|react app|vite app|vite \+ .*|create next app|document|untitled|home|accueil|index)$/i.test(title)) {
    title = prettyHost(host) || title;
  }
  const description = metaContent(head, ["og:description", "description", "twitter:description"]).slice(0, 400);

  const icons: ParsedSite["icons"] = [];
  for (const tag of head.match(/<link\b[^>]*>/gi) ?? []) {
    const rel = (attr(tag, "rel") ?? "").toLowerCase();
    if (!/\bicon\b|apple-touch-icon/.test(rel)) continue;
    const href = absolute(decodeEntities(attr(tag, "href") ?? ""), pageUrl);
    if (!href) continue;
    const sizes = attr(tag, "sizes") ?? "";
    const size = Math.max(0, ...sizes.split(/\s+/).map((s) => parseInt(s, 10) || 0));
    icons.push({
      href,
      size: rel.includes("apple-touch-icon") && !size ? 180 : size,
      apple: rel.includes("apple-touch-icon"),
      svg: /\.svg(\?|$)/i.test(href) || (attr(tag, "type") ?? "").includes("svg"),
    });
  }
  // meilleure icône d'abord : la plus grande, les SVG (nets à toute taille) juste après
  icons.sort((a, b) => b.size - a.size || Number(b.svg) - Number(a.svg));
  const fav = absolute("/favicon.ico", pageUrl);
  if (fav && !icons.some((i) => i.href === fav)) icons.push({ href: fav, size: 0, apple: false, svg: false });

  const ogImage = metaContent(head, ["og:image", "og:image:url", "og:image:secure_url", "twitter:image", "twitter:image:src"]);
  const image = ogImage ? absolute(ogImage, pageUrl) : null;

  const { tech, data } = detectTech(html, headers, host);
  const category = data || DATA_HINT.test(`${title} ${description}`) ? "data" : "web";

  // lien vers un dépôt GitHub présent dans la page
  const repo = /href="(https:\/\/github\.com\/[\w.-]+\/[\w.-]+)\/?"/i.exec(html)?.[1] ?? null;
  const repoUrl = repo && !/github\.com\/(?:sponsors|features|login|about|pricing)\//i.test(repo) ? repo : null;

  return { title, description, siteName, icons, image, tech, category, repoUrl };
}

/* ---------- README GitHub → texte de la page détaillée ---------- */

export function readmeToContent(md: string): string {
  let text = md.replace(/\r\n/g, "\n");
  text = text.replace(/```[\s\S]*?```/g, ""); // blocs de code
  text = text.replace(/<!--[\s\S]*?-->/g, "");
  text = text.replace(/<[^>]+>/g, ""); // balises HTML (badges, images centrées…)
  text = text.replace(/!\[[^\]]*\]\([^)]*\)/g, ""); // images
  text = text.replace(/\[\s*\]\([^)]*\)/g, ""); // liens vides (badges)
  text = text.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1"); // liens → texte
  text = text.replace(/\*\*([^*]+)\*\*|__([^_]+)__/g, "$1$2").replace(/`([^`]+)`/g, "$1");

  const out: string[] = [];
  let droppedTitle = false;
  for (const raw of text.split("\n")) {
    const line = raw.trimEnd();
    if (/^\s*\|/.test(line) || /^\s*[-=]{3,}\s*$/.test(line)) continue; // tableaux, séparateurs
    const h = /^\s*(#{1,6})\s+(.*)$/.exec(line);
    if (h) {
      const heading = h[2].replace(/[#*_]/g, "").trim();
      if (!droppedTitle && h[1].length === 1) {
        droppedTitle = true; // le titre principal (# …) est déjà le nom du projet
        continue;
      }
      if (heading) out.push("", `## ${heading}`, "");
      continue;
    }
    const li = /^\s*[*+-]\s+(.*)$/.exec(line) ?? /^\s*\d+[.)]\s+(.*)$/.exec(line);
    out.push(li ? `- ${li[1].trim()}` : line.trim());
  }

  let result = out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  // on enlève les sections d'installation, peu utiles pour un visiteur
  result = result.replace(/## (?:installation|getting started|setup|usage|lancer le projet|démarrage|prérequis|prerequisites|license|licence|contributing)[\s\S]*?(?=\n## |$)/gi, "").trim();
  if (result.length > 4000) {
    const cut = result.lastIndexOf("\n\n", 4000);
    result = result.slice(0, cut > 1000 ? cut : 4000).trim();
  }
  return result;
}
