-- À exécuter une fois dans Neon (SQL Editor, base "portfolio").
-- Ajoute la section « À propos » et les pages détaillées des projets.
-- Sans danger si tu le relances : rien n'est écrasé.

-- Profil : texte « À propos » + photo
alter table profile add column if not exists about text;
alter table profile add column if not exists photo_url text;

-- Projets : description détaillée + lien vers le code source
alter table projects add column if not exists content text;
alter table projects add column if not exists repo_url text;

-- Captures d'écran des projets (plusieurs par projet)
create table if not exists project_images (
  id         uuid primary key default gen_random_uuid(),
  project_id text not null,
  data_url   text not null,
  position   int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists project_images_project_idx on project_images (project_id, position);
