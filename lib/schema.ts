import { sql } from "@/lib/db";

/**
 * Crée automatiquement les tables et colonnes ajoutées au fil des versions
 * (messages de contact, section « À propos », pages détaillées des projets).
 * Chaque instruction est sans danger si elle a déjà été exécutée : rien n'est écrasé.
 * Exécuté au plus une fois par démarrage du serveur.
 */
let ready: Promise<boolean> | null = null;

async function migrate(): Promise<boolean> {
  if (!process.env.DATABASE_URL) return false;
  try {
    await sql`
      create table if not exists contact_messages (
        id         uuid primary key default gen_random_uuid(),
        name       text not null,
        email      text not null,
        message    text not null,
        read       boolean not null default false,
        created_at timestamptz not null default now()
      )
    `;
    await sql`create index if not exists contact_messages_created_idx on contact_messages (created_at desc)`;

    await sql`alter table profile add column if not exists about text`;
    await sql`alter table profile add column if not exists photo_url text`;

    await sql`alter table projects add column if not exists content text`;
    await sql`alter table projects add column if not exists repo_url text`;

    await sql`
      create table if not exists project_images (
        id         uuid primary key default gen_random_uuid(),
        project_id text not null,
        data_url   text not null,
        position   int not null default 0,
        created_at timestamptz not null default now()
      )
    `;
    await sql`create index if not exists project_images_project_idx on project_images (project_id, position)`;
    return true;
  } catch (error) {
    console.error("Mise à jour automatique de la base impossible:", error);
    return false;
  }
}

export function ensureSchema(): Promise<boolean> {
  if (!ready) {
    ready = migrate().then((ok) => {
      if (!ok) ready = null; // on réessaiera à la prochaine requête
      return ok;
    });
  }
  return ready;
}
