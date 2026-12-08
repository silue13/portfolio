import { cache, Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { sql } from "@/lib/db";
import { getProfile } from "@/lib/profile";
import { displayUrl, parseTech, safeUrl } from "@/lib/utils";
import RichText from "@/components/rich-text";

type Detail = {
  id: string;
  slug: string;
  title: string;
  category: "data" | "web";
  summary: string;
  content: string;
  tech: string[];
  demo_url: string | null;
  repo_url: string | null;
  logo_src: string | null;
  captures: string[];
  prev: { slug: string; title: string } | null;
  next: { slug: string; title: string } | null;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

async function findRow(slug: string): Promise<Row | undefined> {
  try {
    const rows = await sql`
      select id, slug, title, category, summary, tech, demo_url, content, repo_url,
             (logo_url is not null) as has_logo, coalesce(length(logo_url), 0) as logo_v
      from projects
      where slug = ${slug} and published = true
      limit 1
    `;
    return rows[0];
  } catch {
    // colonnes « content » / « repo_url » pas encore créées (db/a_propos_et_projets.sql)
    const rows = await sql`
      select id, slug, title, category, summary, tech, demo_url,
             (logo_url is not null) as has_logo, coalesce(length(logo_url), 0) as logo_v
      from projects
      where slug = ${slug} and published = true
      limit 1
    `;
    return rows[0];
  }
}

/** Partagé entre generateMetadata et la page : une seule requête par visite. */
const getProject = cache(async (slug: string): Promise<Detail | null> => {
  let r: Row | undefined;
  try {
    r = await findRow(slug);
  } catch (error) {
    console.error("Erreur chargement projet:", error);
    return null;
  }
  if (!r) return null;

  let captures: string[] = [];
  try {
    const imgs = await sql`select id from project_images where project_id = ${String(r.id)} order by position asc, created_at asc`;
    captures = imgs.map((i) => `/api/capture/${i.id}`);
  } catch {
    // table project_images pas encore créée
  }

  let prev: Detail["prev"] = null;
  let next: Detail["next"] = null;
  try {
    const list = await sql`select slug, title from projects where published = true order by position asc nulls last, created_at desc`;
    const i = list.findIndex((p) => p.slug === r.slug);
    if (i > 0) prev = { slug: String(list[i - 1].slug), title: String(list[i - 1].title) };
    if (i >= 0 && i < list.length - 1) next = { slug: String(list[i + 1].slug), title: String(list[i + 1].title) };
  } catch {
    // navigation entre projets facultative
  }

  return {
    id: String(r.id),
    slug: String(r.slug),
    title: String(r.title),
    category: r.category === "data" ? "data" : "web",
    summary: String(r.summary ?? ""),
    content: String(r.content ?? ""),
    tech: parseTech(r.tech),
    demo_url: safeUrl(r.demo_url),
    repo_url: safeUrl(r.repo_url),
    logo_src: r.has_logo ? `/api/logo/${r.id}?v=${r.logo_v}` : null,
    captures,
    prev,
    next,
  };
});

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = await getProject(slug);
  if (!p) return { title: "Projet introuvable" };
  return {
    title: p.title,
    description: p.summary,
    openGraph: {
      title: p.title,
      description: p.summary,
      ...(p.captures[0] ? { images: [p.captures[0]] } : {}),
    },
  };
}

function ExternalIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 4h6v6M20 4L10 14M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5" />
    </svg>
  );
}

function CodeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 18l6-6-6-6M8 6l-6 6 6 6" />
    </svg>
  );
}

async function ProjectContent({ params }: Props) {
  await connection();
  const { slug } = await params;
  const [p, profile] = await Promise.all([getProject(slug), getProfile()]);
  if (!p) notFound();

  const isData = p.category === "data";
  const [cover, ...gallery] = p.captures;

  return (
    <div className="min-h-screen bg-white text-navy-950">
      <header className="sticky top-0 z-50 border-b border-gold-400/15 bg-navy-950/95 backdrop-blur-md">
        <nav aria-label="Navigation" className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6 sm:py-3.5">
          <Link href="/" className="flex min-w-0 items-center gap-2.5 text-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.svg" alt="" width={36} height={36} className="h-9 w-9 shrink-0" />
            <span className="truncate text-xs font-bold tracking-wide sm:text-sm">{profile.name}</span>
          </Link>
          <Link href="/#projets" className="shrink-0 rounded-lg border border-gold-400/40 px-3 py-1.5 text-xs font-medium text-gold-200 transition hover:bg-gold-400/10 sm:text-sm">
            ← Tous les projets
          </Link>
        </nav>
      </header>

      <main>
        {/* En-tête du projet */}
        <section className="bg-grid relative overflow-hidden bg-navy-950 text-white">
          <div className="pointer-events-none absolute -top-32 left-1/4 h-80 w-80 rounded-full bg-navy-700/60 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-40 right-1/4 h-80 w-80 rounded-full bg-gold-500/15 blur-3xl" />

          <div className="animate-fade-up relative mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16 lg:py-20">
            <div className="flex items-start justify-between gap-6">
              <div className="min-w-0">
                <span className={`inline-block rounded-full px-3 py-1 text-[11px] font-semibold sm:text-xs ${isData ? "bg-gold-400/15 text-gold-200" : "bg-white/10 text-slate-200"}`}>
                  {isData ? "Projet Data" : "Projet Web"}
                </span>
                <h1 className="mt-4 font-display text-3xl font-bold tracking-tight sm:text-5xl">{p.title}</h1>
                <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-lg">{p.summary}</p>
              </div>
              {p.logo_src && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={p.logo_src}
                  alt={`Logo ${p.title}`}
                  width={96}
                  height={96}
                  className="hidden h-20 w-20 shrink-0 rounded-2xl border border-gold-400/30 bg-white object-contain p-2 shadow-lg sm:block sm:h-24 sm:w-24"
                />
              )}
            </div>

            {(p.demo_url || p.repo_url) && (
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                {p.demo_url && (
                  <a href={p.demo_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl bg-gold-gradient px-6 py-3.5 text-sm font-semibold text-navy-950 shadow-lg shadow-gold-500/20 transition hover:brightness-110">
                    Tester l&apos;application <ExternalIcon />
                  </a>
                )}
                {p.repo_url && (
                  <a href={p.repo_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl border border-gold-400/40 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10">
                    <CodeIcon /> Voir le code
                  </a>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Capture principale */}
        {cover && (
          <div className="mx-auto -mb-4 max-w-5xl px-4 pt-10 sm:px-6 sm:pt-14">
            <a href={cover} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-xl shadow-navy-900/10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={cover} alt={`Aperçu de ${p.title}`} className="h-auto w-full" />
            </a>
          </div>
        )}

        {/* Contenu */}
        <section className="mx-auto grid max-w-5xl gap-10 px-4 py-14 sm:px-6 sm:py-16 lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-14">
          <article>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-700 sm:text-sm">Le projet</p>
            <h2 className="mt-1.5 font-display text-2xl font-bold sm:text-3xl">En détail</h2>
            <div className="mt-3 mb-6 h-1 w-14 rounded-full bg-gold-gradient" />
            <RichText text={p.content || p.summary} className="text-sm leading-relaxed text-slate-600 sm:text-base" />
          </article>

          <aside className="space-y-6 lg:pt-2">
            {p.tech.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-gold-50/50 p-5">
                <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-700">Technologies</h2>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {p.tech.map((t) => (
                    <li key={t} className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-navy-800">
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {(p.demo_url || p.repo_url) && (
              <div className="rounded-2xl border border-slate-200 p-5">
                <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-700">Liens</h2>
                <ul className="mt-3 space-y-2 text-sm">
                  {p.demo_url && (
                    <li>
                      <a href={p.demo_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 break-all font-medium text-navy-900 hover:text-gold-700">
                        <ExternalIcon /> {displayUrl(p.demo_url)}
                      </a>
                    </li>
                  )}
                  {p.repo_url && (
                    <li>
                      <a href={p.repo_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 break-all font-medium text-navy-900 hover:text-gold-700">
                        <CodeIcon /> {displayUrl(p.repo_url)}
                      </a>
                    </li>
                  )}
                </ul>
              </div>
            )}
          </aside>
        </section>

        {/* Galerie */}
        {gallery.length > 0 && (
          <section className="bg-gold-50/50 py-14 sm:py-16">
            <div className="mx-auto max-w-5xl px-4 sm:px-6">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-700 sm:text-sm">Galerie</p>
              <h2 className="mt-1.5 font-display text-2xl font-bold sm:text-3xl">Captures d&apos;écran</h2>
              <div className="mt-3 mb-8 h-1 w-14 rounded-full bg-gold-gradient" />
              <ul className="grid gap-4 sm:grid-cols-2 sm:gap-6">
                {gallery.map((src, i) => (
                  <li key={src}>
                    <a href={src} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src} alt={`Capture ${i + 2} de ${p.title}`} loading="lazy" className="aspect-video w-full object-cover object-top" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* Projet précédent / suivant */}
        {(p.prev || p.next) && (
          <nav aria-label="Autres projets" className="border-t border-slate-200">
            <div className="mx-auto grid max-w-5xl gap-3 px-4 py-8 sm:grid-cols-2 sm:px-6">
              {p.prev ? (
                <Link href={`/projets/${encodeURIComponent(p.prev.slug)}`} className="group rounded-xl border border-slate-200 p-4 transition hover:border-gold-300 hover:bg-gold-50/50">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">← Précédent</span>
                  <span className="mt-1 block font-semibold text-navy-950 group-hover:text-gold-700">{p.prev.title}</span>
                </Link>
              ) : (
                <span className="hidden sm:block" />
              )}
              {p.next && (
                <Link href={`/projets/${encodeURIComponent(p.next.slug)}`} className="group rounded-xl border border-slate-200 p-4 text-right transition hover:border-gold-300 hover:bg-gold-50/50">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Suivant →</span>
                  <span className="mt-1 block font-semibold text-navy-950 group-hover:text-gold-700">{p.next.title}</span>
                </Link>
              )}
            </div>
          </nav>
        )}

        {/* Appel à l'action */}
        <section className="bg-grid bg-navy-950 py-14 text-center text-white sm:py-16">
          <div className="mx-auto max-w-2xl px-4">
            <h2 className="font-display text-2xl font-bold sm:text-3xl">Un projet similaire en tête ?</h2>
            <p className="mt-3 text-sm text-slate-400">Parlons-en : je te réponds rapidement.</p>
            <Link href="/#contact" className="mt-6 inline-block rounded-xl bg-gold-gradient px-6 py-3.5 text-sm font-semibold text-navy-950 transition hover:brightness-110">
              Me contacter
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-gold-400/15 bg-navy-950 py-8 text-center text-[11px] text-slate-400 sm:text-xs">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="" width={40} height={40} className="mx-auto mb-3 h-10 w-10 opacity-90" />
        <p>© {new Date().getFullYear()} {profile.name}. Tous droits réservés.</p>
      </footer>
    </div>
  );
}

export default function ProjectPage({ params }: Props) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-navy-950" />}>
      <ProjectContent params={params} />
    </Suspense>
  );
}
