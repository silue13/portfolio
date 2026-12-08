import { sql } from "@/lib/db";

export interface Profile {
  name: string;
  title: string;
  bio: string;
  email: string;
  phone: string;
  github: string;
  linkedin: string;
  skills: string[];
  /** texte long de la section « À propos » */
  about: string;
  /** URL de la photo (avec numéro de version pour le cache), ou null */
  photo_src: string | null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

async function loadRow(): Promise<Row> {
  if (!process.env.DATABASE_URL) return {};
  try {
    // la photo (base64) n'est pas chargée ici : seulement si elle existe et sa taille (pour le cache)
    const rows = await sql`
      select name, title, bio, email, phone, github, linkedin, skills, about,
             (photo_url is not null) as has_photo, coalesce(length(photo_url), 0) as photo_v
      from profile where id = 1
    `;
    return rows[0] ?? {};
  } catch {
    // colonnes « about » / « photo_url » pas encore créées (db/a_propos_et_projets.sql)
    try {
      const rows = await sql`select * from profile where id = 1`;
      return rows[0] ?? {};
    } catch (e) {
      const err = e as { sourceError?: { cause?: unknown }; cause?: unknown };
      console.error("getProfile: base injoignable", err?.sourceError?.cause ?? err?.cause ?? e);
      return {};
    }
  }
}

export async function getProfile(): Promise<Profile> {
  const p = await loadRow();

  let skills: string[] = [];
  if (Array.isArray(p.skills)) {
    skills = p.skills;
  } else if (typeof p.skills === "string") {
    skills = p.skills
      .split(",")
      .map((s: string) => s.trim())
      .filter(Boolean);
  }

  return {
    name: p.name || "Ton Nom",
    title: p.title || "Data analyst & développeur web",
    bio: p.bio || "",
    email: p.email || "",
    phone: p.phone || "",
    github: p.github || "",
    linkedin: p.linkedin || "",
    skills,
    about: p.about || "",
    photo_src: p.has_photo ? `/api/photo?v=${p.photo_v}` : null,
  };
}
