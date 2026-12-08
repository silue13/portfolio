# Portfolio

Site portfolio personnel : projets Data & Web, parcours, compétences, formulaire de contact et espace d'administration.

**Stack** : Next.js, React, Tailwind CSS, Neon (PostgreSQL serverless), déploiement Vercel.

## Démarrage

```bash
npm install
npm run dev
```

Ouvre http://localhost:3000. L'administration est sur `/admin`.

## Variables d'environnement (`.env.local`)

| Variable | Rôle |
| --- | --- |
| `DATABASE_URL` | Chaîne de connexion Neon (base `portfolio`) |
| `ADMIN_PASSWORD` | Mot de passe de l'espace admin (12 caractères ou plus) |
| `AUTH_SECRET` | Clé secrète longue et aléatoire qui signe la session admin |
| `NEXT_PUBLIC_SITE_URL` | (optionnel) URL publique du site, ex. `https://monsite.vercel.app` |

Ces mêmes variables doivent être ajoutées dans Vercel (Settings → Environment Variables).

## Base de données

Tables : `projects`, `project_images`, `education`, `profile`, `contact_messages`.

À exécuter une fois dans l'éditeur SQL de Neon :

- `db/contact_messages.sql` : formulaire de contact
- `db/a_propos_et_projets.sql` : section « À propos » (texte + photo) et pages détaillées des projets (description, lien du code, captures d'écran)

## Mise en forme des textes longs

Dans les champs « Texte de présentation » et « Description détaillée » :

- une ligne vide crée un nouveau paragraphe
- `- ` en début de ligne crée une liste à puces
- `## ` en début de ligne crée un sous-titre
