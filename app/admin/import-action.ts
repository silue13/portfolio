"use server";

import { isAdmin } from "@/lib/auth";
import { importFromUrl, type ImportedProject } from "@/lib/site-import";

export type ImportResult = { ok: true; data: ImportedProject } | { ok: false; error: string };

/** Analyse le lien d'une application (ou d'un dépôt GitHub) pour pré-remplir le formulaire projet. */
export async function analyzeProjectUrl(url: string): Promise<ImportResult> {
  if (!(await isAdmin())) return { ok: false, error: "Session expirée : reconnecte-toi." };
  try {
    return { ok: true, data: await importFromUrl(String(url ?? "").slice(0, 500)) };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    const known = /^(Seuls|Ce |Adresse|Lien|Le site|La page|Trop|Dépôt|GitHub|Colle|Site introuvable|Erreur réseau)/.test(msg);
    if (!known) console.error("Import de projet:", e);
    return { ok: false, error: known ? msg : "Impossible d'analyser ce lien. Vérifie qu'il est public et réessaie." };
  }
}
