import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { parseHtml, readmeToContent } from "@/lib/site-parse";

export type ImportedProject = {
  title: string;
  summary: string;
  category: "data" | "web";
  tech: string[];
  demo_url: string | null;
  repo_url: string | null;
  content: string;
  /** data URL de l'icône du site (logo du projet) */
  logo: string | null;
  /** data URL de l'image d'aperçu (première capture) */
  capture: string | null;
  /** remarques à afficher (ex. « image d'aperçu trop lourde ») */
  notes: string[];
};

const UA = "Mozilla/5.0 (compatible; PortfolioImport/1.0; +https://vercel.com)";
const MAX_HTML = 2 * 1024 * 1024;
export const MAX_LOGO_BYTES = 300 * 1024;
export const MAX_CAPTURE_BYTES = 800 * 1024;
const IMAGE_TYPES = /^image\/(png|jpeg|webp|gif|avif|svg\+xml|x-icon|vnd\.microsoft\.icon)$/;

/* ---------- Sécurité : on ne contacte que des adresses publiques ---------- */

function isPrivateIp(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 198 && (b === 18 || b === 19)) || a >= 224
    );
  }
  const v6 = ip.toLowerCase();
  if (v6.startsWith("::ffff:")) return isPrivateIp(v6.slice(7));
  return v6 === "::" || v6 === "::1" || /^f[cd]/.test(v6) || /^fe[89ab]/.test(v6);
}

async function assertPublicUrl(u: URL) {
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("Seuls les liens http(s) sont acceptés.");
  if (u.port && u.port !== "80" && u.port !== "443") throw new Error("Ce port n'est pas autorisé.");
  if (u.username || u.password) throw new Error("Lien non autorisé.");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (/^localhost$|\.local$|\.internal$/i.test(host)) throw new Error("Adresse non autorisée.");
  const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true, verbatim: true });
  if (addrs.length === 0 || addrs.some((a) => isPrivateIp(a.address))) throw new Error("Adresse non autorisée.");
}

/** Traduit les erreurs réseau en messages compréhensibles. */
function friendly(e: unknown): Error {
  const err = e as { code?: string; name?: string; cause?: { code?: string }; message?: string };
  const code = err?.code ?? err?.cause?.code;
  if (code === "ENOTFOUND" || code === "EAI_AGAIN") return new Error("Site introuvable : vérifie l'adresse.");
  if (err?.name === "TimeoutError" || err?.name === "AbortError") return new Error("Le site met trop de temps à répondre.");
  if (code === "ECONNREFUSED" || code === "ECONNRESET") return new Error("Le site refuse la connexion.");
  return e instanceof Error ? e : new Error("Erreur réseau.");
}

/** fetch limité : adresses publiques, 5 redirections, 8 s, taille maximale. */
async function safeFetch(url: string, maxBytes: number, accept: string) {
  try {
    return await rawSafeFetch(url, maxBytes, accept);
  } catch (e) {
    throw friendly(e);
  }
}

async function rawSafeFetch(url: string, maxBytes: number, accept: string) {
  let current = new URL(url);
  for (let hop = 0; hop < 5; hop++) {
    await assertPublicUrl(current);
    const res = await fetch(current, {
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
      headers: { "user-agent": UA, accept, "accept-language": "fr,en;q=0.8" },
    });
    const loc = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && loc) {
      current = new URL(loc, current);
      continue;
    }
    if (!res.ok || !res.body) throw new Error(`Le site a répondu ${res.status}.`);

    const declared = Number(res.headers.get("content-length") ?? 0);
    if (declared > maxBytes) {
      await res.body.cancel();
      return { res, buf: null, url: current.toString() };
    }
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return { res, buf: null, url: current.toString() };
      }
      chunks.push(value);
    }
    return { res, buf: Buffer.concat(chunks), url: current.toString() };
  }
  throw new Error("Trop de redirections.");
}

function sniffImageType(buf: Buffer, declared: string): string | null {
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf[0] === 0xff && buf[1] === 0xd8) return "image/jpeg";
  if (buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP") return "image/webp";
  if (buf.subarray(0, 3).toString() === "GIF") return "image/gif";
  if (buf[0] === 0 && buf[1] === 0 && buf[2] === 1 && buf[3] === 0) return "image/x-icon";
  if (/^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(buf.subarray(0, 2048).toString())) return "image/svg+xml";
  const t = declared.split(";")[0].trim().toLowerCase();
  return IMAGE_TYPES.test(t) && t !== "image/svg+xml" ? t : null;
}

async function fetchImage(url: string, maxBytes: number): Promise<string | null> {
  try {
    const { res, buf } = await safeFetch(url, maxBytes, "image/avif,image/webp,image/png,image/svg+xml,image/*;q=0.8");
    if (!buf || buf.length < 64) return null;
    const type = sniffImageType(buf, res.headers.get("content-type") ?? "");
    return type ? `data:${type};base64,${buf.toString("base64")}` : null;
  } catch {
    return null;
  }
}

/* ---------- GitHub ---------- */

const LANG_NAMES: Record<string, string> = { "Jupyter Notebook": "Jupyter", Vue: "Vue.js", Shell: "Bash", "C++": "C++", "C#": "C#" };
const TOPIC_NAMES: Record<string, string> = {
  nextjs: "Next.js", react: "React", reactjs: "React", vue: "Vue.js", vuejs: "Vue.js", nuxt: "Nuxt", angular: "Angular",
  svelte: "Svelte", sveltekit: "SvelteKit", tailwindcss: "Tailwind CSS", tailwind: "Tailwind CSS", bootstrap: "Bootstrap",
  nodejs: "Node.js", express: "Express", django: "Django", flask: "Flask", fastapi: "FastAPI", laravel: "Laravel",
  postgresql: "PostgreSQL", postgres: "PostgreSQL", mysql: "MySQL", mongodb: "MongoDB", sqlite: "SQLite", supabase: "Supabase",
  firebase: "Firebase", prisma: "Prisma", docker: "Docker", streamlit: "Streamlit", pandas: "Pandas", numpy: "NumPy",
  matplotlib: "Matplotlib", plotly: "Plotly", dash: "Dash", "scikit-learn": "Scikit-learn", sklearn: "Scikit-learn",
  tensorflow: "TensorFlow", pytorch: "PyTorch", jupyter: "Jupyter", "power-bi": "Power BI", powerbi: "Power BI",
  tableau: "Tableau", excel: "Excel", sql: "SQL", vite: "Vite", typescript: "TypeScript", javascript: "JavaScript", python: "Python",
};
const DATA_LANGS = new Set(["Python", "Jupyter", "R"]);
const DATA_TOPICS = /data|analys|analytics|dashboard|machine-learning|ml|deep-learning|visuali|statist|pandas|streamlit|power-bi|tableau/;

async function githubJson(path: string) {
  const res = await fetch(`https://api.github.com/${path}`, {
    signal: AbortSignal.timeout(8000),
    headers: { "user-agent": UA, accept: "application/vnd.github+json" },
  });
  if (res.status === 404) throw new Error("Dépôt GitHub introuvable (ou privé).");
  if (res.status === 403) throw new Error("GitHub limite les requêtes : réessaie dans quelques minutes.");
  if (!res.ok) throw new Error(`GitHub a répondu ${res.status}.`);
  return res.json();
}

async function importGithub(owner: string, repo: string, withSite = true): Promise<ImportedProject> {
  const info = await githubJson(`repos/${owner}/${repo}`);
  const notes: string[] = [];

  const langs: Record<string, number> = await githubJson(`repos/${owner}/${repo}/languages`).catch(() => ({}));
  const languages = Object.entries(langs)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([l]) => LANG_NAMES[l] ?? l);
  const topics: string[] = Array.isArray(info.topics) ? info.topics : [];
  const fromTopics = topics.map((t) => TOPIC_NAMES[t]).filter(Boolean);

  let content = "";
  try {
    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/readme`, {
      signal: AbortSignal.timeout(8000),
      headers: { "user-agent": UA, accept: "application/vnd.github.raw" },
    });
    if (res.ok) content = readmeToContent((await res.text()).slice(0, 200_000));
  } catch {
    // pas de README : pas grave
  }

  const repoUrl = String(info.html_url);
  const homepage = typeof info.homepage === "string" && /^https?:\/\//.test(info.homepage) ? info.homepage : null;

  // si le dépôt indique un site en ligne, on récupère aussi son icône et son aperçu
  let site: ImportedProject | null = null;
  if (homepage && withSite) {
    try {
      site = await importSite(homepage);
    } catch {
      notes.push("Le site indiqué dans le dépôt n'a pas pu être analysé.");
    }
  }

  const prettyName = String(info.name).replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const tech = [...new Set([...(site?.tech ?? []), ...fromTopics, ...languages])].slice(0, 10);
  const isData =
    site?.category === "data" || languages.some((l) => DATA_LANGS.has(l)) || topics.some((t) => DATA_TOPICS.test(t));

  return {
    title: site?.title || prettyName,
    summary: String(info.description ?? "") || site?.summary || "",
    category: isData ? "data" : "web",
    tech,
    demo_url: homepage,
    repo_url: repoUrl,
    content,
    logo: site?.logo ?? null,
    capture:
      site?.capture ?? (withSite ? await fetchImage(`https://opengraph.githubassets.com/1/${owner}/${repo}`, MAX_CAPTURE_BYTES) : null),
    notes: [...notes, ...(site?.notes ?? [])],
  };
}

/* ---------- Site web quelconque ---------- */

async function importSite(url: string): Promise<ImportedProject> {
  const { res, buf, url: finalUrl } = await safeFetch(url, MAX_HTML, "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5");
  if (!buf) throw new Error("La page est trop lourde pour être analysée.");
  const type = res.headers.get("content-type") ?? "";
  if (type && !/html|xml|text\/plain/i.test(type)) throw new Error("Ce lien ne mène pas à une page web.");

  const html = buf.toString("utf8");
  const headers = [...res.headers.entries()].map(([k, v]) => `${k}: ${v}`).join("\n");
  const parsed = parseHtml(html, finalUrl, headers);
  const notes: string[] = [];

  let logo: string | null = null;
  for (const icon of parsed.icons.slice(0, 5)) {
    logo = await fetchImage(icon.href, MAX_LOGO_BYTES);
    if (logo) break;
  }
  if (!logo) notes.push("Aucune icône trouvée sur le site : tu peux ajouter un logo à la main.");

  let capture: string | null = null;
  if (parsed.image) {
    capture = await fetchImage(parsed.image, MAX_CAPTURE_BYTES);
    if (!capture) notes.push("L'image d'aperçu du site est trop lourde ou illisible : ajoute une capture à la main.");
  }

  const host = new URL(finalUrl).hostname.replace(/^www\./, "");
  return {
    title: parsed.title || parsed.siteName || host,
    summary: parsed.description,
    category: parsed.category,
    tech: parsed.tech,
    demo_url: finalUrl,
    repo_url: parsed.repoUrl,
    content: "",
    logo,
    capture,
    notes,
  };
}

/** Point d'entrée : lien d'application ou de dépôt GitHub → champs du projet pré-remplis. */
export async function importFromUrl(input: string): Promise<ImportedProject> {
  const raw = input.trim();
  if (!raw) throw new Error("Colle le lien de ton application.");
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    throw new Error("Ce lien ne semble pas valide.");
  }

  const gh = /^(?:www\.)?github\.com$/i.test(url.hostname) ? /^\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:\/|$)/.exec(url.pathname) : null;
  if (gh) return importGithub(gh[1], gh[2]);

  const project = await importSite(url.toString());
  // le site mentionne son dépôt : on complète avec le README et les langages
  if (project.repo_url) {
    const m = /github\.com\/([\w.-]+)\/([\w.-]+)/.exec(project.repo_url);
    if (m) {
      try {
        const g = await importGithub(m[1], m[2].replace(/\.git$/, ""), false);
        project.content = g.content;
        project.tech = [...new Set([...project.tech, ...g.tech])].slice(0, 10);
        if (!project.summary) project.summary = g.summary;
        if (g.category === "data") project.category = "data";
      } catch {
        // dépôt privé ou introuvable : on garde ce qu'on a
      }
    }
  }
  return project;
}
