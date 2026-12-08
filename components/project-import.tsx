"use client";

import { useRef, useState, useTransition } from "react";
import { analyzeProjectUrl } from "@/app/admin/import-action";
import type { ImportedProject } from "@/lib/site-import";
import { TechIcon } from "@/components/tech-chip";

/**
 * Colle le lien d'une application (ou d'un dépôt GitHub) : le formulaire
 * dans lequel ce bloc est placé se remplit tout seul (titre, résumé,
 * catégorie, technologies, liens, description, logo, capture).
 */
export default function ProjectImport({ initialUrl = "" }: { initialUrl?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState(initialUrl);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [data, setData] = useState<ImportedProject | null>(null);

  function fill(d: ImportedProject) {
    const form = box.current?.closest("form");
    if (!form) return;
    const set = (name: string, value: string) => {
      const el = form.elements.namedItem(name);
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
        el.value = value;
        el.dispatchEvent(new Event("input", { bubbles: true }));
      }
    };
    if (d.title) set("title", d.title);
    if (d.summary) set("summary", d.summary);
    if (d.tech.length) set("tech", d.tech.join(", "));
    if (d.demo_url) set("demo_url", d.demo_url);
    if (d.repo_url) set("repo_url", d.repo_url);
    if (d.content) set("content", d.content);
    const radio = form.querySelector<HTMLInputElement>(`input[name="category"][value="${d.category}"]`);
    if (radio) radio.checked = true;
  }

  function analyze() {
    setError("");
    start(async () => {
      const res = await analyzeProjectUrl(url);
      if (!res.ok) {
        setData(null);
        setError(res.error);
        return;
      }
      setData(res.data);
      fill(res.data);
    });
  }

  return (
    <div ref={box} className="rounded-xl border border-gold-300 bg-gradient-to-br from-gold-50 to-white p-3 sm:p-4">
      <p className="flex items-center gap-2 text-sm font-bold text-navy-900">
        <span aria-hidden="true">✨</span> Remplissage automatique
      </p>
      <p className="mt-0.5 text-xs text-slate-500">
        Colle le lien de ton application ou de son dépôt GitHub : titre, résumé, technologies, logo et capture sont récupérés pour toi.
      </p>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          type="url"
          inputMode="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => {
            // Entrée lance l'analyse au lieu d'envoyer le formulaire
            if (e.key === "Enter") {
              e.preventDefault();
              if (url.trim() && !pending) analyze();
            }
          }}
          placeholder="https://mon-app.vercel.app ou https://github.com/moi/mon-projet"
          aria-label="Lien de l'application"
          className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-base text-slate-800 shadow-sm placeholder:text-slate-400 focus:border-gold-500 focus:outline-none focus:ring-4 focus:ring-gold-500/15 sm:text-sm"
        />
        <button
          type="button"
          onClick={analyze}
          disabled={pending || !url.trim()}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 text-sm font-semibold text-gold-200 transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-gold-200/30 border-t-gold-200" aria-hidden="true" />
              Analyse…
            </>
          ) : (
            "Analyser"
          )}
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
          {error}
        </p>
      )}

      {data && (
        <div role="status" className="mt-3 rounded-xl border border-slate-200 bg-white p-3">
          <div className="flex items-start gap-3">
            {data.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={data.logo} alt="" className="h-12 w-12 shrink-0 rounded-lg border border-slate-200 object-contain p-1" />
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-400">?</div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-emerald-700">✓ Formulaire rempli : vérifie puis enregistre</p>
              <p className="truncate text-sm font-semibold text-slate-900">{data.title}</p>
              {data.summary && <p className="line-clamp-2 text-xs text-slate-500">{data.summary}</p>}
            </div>
            {data.capture && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={data.capture} alt="Aperçu" className="hidden h-12 w-20 shrink-0 rounded-md border border-slate-200 object-cover sm:block" />
            )}
          </div>
          {data.tech.length > 0 && (
            <ul className="mt-2.5 flex flex-wrap gap-1.5">
              {data.tech.map((t) => (
                <li key={t} className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                  <TechIcon name={t} size="sm" /> {t}
                </li>
              ))}
            </ul>
          )}
          <ul className="mt-2 space-y-0.5 text-[11px] text-slate-500">
            {data.logo && <li>• Le logo sera enregistré (sauf si tu en choisis un autre ci-dessous).</li>}
            {data.capture && <li>• L&apos;image d&apos;aperçu sera ajoutée comme capture principale.</li>}
            {data.content && <li>• La description détaillée vient du README du dépôt.</li>}
            {data.notes.map((n) => (
              <li key={n} className="text-amber-700">• {n}</li>
            ))}
          </ul>
        </div>
      )}

      {/* images récupérées, envoyées avec le formulaire */}
      <input type="hidden" name="logo_data" value={data?.logo ?? ""} />
      <input type="hidden" name="capture_data" value={data?.capture ?? ""} />
    </div>
  );
}
