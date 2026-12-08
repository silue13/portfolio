import { Suspense } from "react";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { getProfile } from "@/lib/profile";
import { inputClass, safeUrl } from "@/lib/utils";
import { fileToDataUrl } from "@/lib/images";
import { Banner, CardTitle, Field, Icon, PageHeader, btnPrimary, card, fileClass } from "@/components/admin-ui";

const MAX_PHOTO = 800 * 1024; // 800 Ko

async function saveProfile(formData: FormData) {
  "use server";
  if (!(await isAdmin())) redirect("/admin/login");

  const f = (k: string) => String(formData.get(k) ?? "").trim();
  const phone = f("phone").replace(/[^\d]/g, "");

  // photo vérifiée avant tout enregistrement
  let photo: string | null = null;
  try {
    photo = await fileToDataUrl(formData.get("photo"), MAX_PHOTO);
  } catch {
    redirect("/admin/profil?error=photo");
  }

  await sql`
    insert into profile (id, name, title, bio, email, phone, github, linkedin, skills)
    values (1, ${f("name")}, ${f("title")}, ${f("bio")}, ${f("email")}, ${phone}, ${safeUrl(f("github")) ?? ""}, ${safeUrl(f("linkedin")) ?? ""}, ${f("skills")})
    on conflict (id) do update set
      name = excluded.name,
      title = excluded.title,
      bio = excluded.bio,
      email = excluded.email,
      phone = excluded.phone,
      github = excluded.github,
      linkedin = excluded.linkedin,
      skills = excluded.skills
  `;

  // section « À propos » : enregistrée à part pour ne rien perdre si la migration n'est pas faite
  const removePhoto = formData.get("remove_photo") === "on";
  let aboutError = false;
  try {
    if (removePhoto) {
      await sql`update profile set about = ${f("about")}, photo_url = null where id = 1`;
    } else if (photo) {
      await sql`update profile set about = ${f("about")}, photo_url = ${photo} where id = 1`;
    } else {
      await sql`update profile set about = ${f("about")} where id = 1`;
    }
  } catch (error) {
    console.error("Section À propos non enregistrée:", error);
    aboutError = true;
  }

  revalidatePath("/");
  revalidatePath("/admin/profil");
  redirect(aboutError ? "/admin/profil?error=migration" : "/admin/profil?ok=1");
}

type SP = { ok?: string; error?: string };

async function ProfileContent({ searchParams }: { searchParams: Promise<SP> }) {
  if (!(await isAdmin())) redirect("/admin/login");
  const { ok, error } = await searchParams;
  const p = await getProfile();

  return (
    <>
      <PageHeader title="Profil & Contact" subtitle="Ces informations s'affichent en haut de ton site et dans la section contact." />
      {ok && <Banner kind="ok">Modifications enregistrées avec succès.</Banner>}
      {error === "photo" && <Banner kind="error">Photo trop lourde (800 Ko maximum) : rien n&apos;a été enregistré.</Banner>}
      {error === "migration" && (
        <Banner kind="error">
          Le profil est enregistré, mais pas la section « À propos » : exécute une fois le fichier db/a_propos_et_projets.sql dans Neon.
        </Banner>
      )}

      <form action={saveProfile} className="space-y-5">
        <section className={`${card} p-4 sm:p-6`}>
          <CardTitle icon="user">Identité</CardTitle>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nom complet">
              <input name="name" defaultValue={p.name} required className={inputClass} />
            </Field>
            <Field label="Intitulé de poste">
              <input name="title" defaultValue={p.title} placeholder="Data Analyst & Développeur web" className={inputClass} />
            </Field>
            <Field label="Bio / accroche" className="sm:col-span-2" hint="2 ou 3 phrases : qui tu es et ce que tu proposes.">
              <textarea name="bio" rows={4} defaultValue={p.bio} className={inputClass} />
            </Field>
          </div>
        </section>

        <section className={`${card} p-4 sm:p-6`}>
          <CardTitle icon="mail">Coordonnées & réseaux</CardTitle>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Adresse e-mail">
              <input name="email" type="email" defaultValue={p.email} className={inputClass} />
            </Field>
            <Field label="Numéro WhatsApp" hint="Avec l'indicatif, sans le + : 2250585764077">
              <input name="phone" inputMode="numeric" defaultValue={p.phone} placeholder="225XXXXXXXXXX" className={inputClass} />
            </Field>
            <Field label="GitHub">
              <input name="github" defaultValue={p.github} placeholder="github.com/ton-pseudo" className={inputClass} />
            </Field>
            <Field label="LinkedIn">
              <input name="linkedin" defaultValue={p.linkedin} placeholder="linkedin.com/in/ton-profil" className={inputClass} />
            </Field>
          </div>
        </section>

        <section className={`${card} p-4 sm:p-6`}>
          <CardTitle icon="user">À propos</CardTitle>
          <div className="grid gap-5 sm:grid-cols-[160px_1fr]">
            <div className="space-y-3">
              {p.photo_src ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.photo_src} alt="Photo actuelle" className="aspect-[4/5] w-full max-w-[160px] rounded-xl border border-slate-200 object-cover" />
              ) : (
                <div className="flex aspect-[4/5] w-full max-w-[160px] items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-center text-xs text-slate-400">
                  Pas encore de photo
                </div>
              )}
              {p.photo_src && (
                <label className="flex min-h-11 items-center gap-2.5 text-sm text-slate-600">
                  <input type="checkbox" name="remove_photo" className="h-4 w-4 rounded border-slate-300" />
                  Supprimer la photo
                </label>
              )}
            </div>
            <div className="space-y-4">
              <Field label={p.photo_src ? "Remplacer la photo" : "Photo (800 Ko maximum)"} hint="Format portrait conseillé (JPG, PNG ou WebP).">
                <input name="photo" type="file" accept="image/png,image/jpeg,image/webp" className={fileClass} />
              </Field>
              <Field
                label="Texte de présentation"
                hint="Ligne vide = nouveau paragraphe · « - » en début de ligne = liste à puces · « ## » = sous-titre."
              >
                <textarea
                  name="about"
                  rows={8}
                  defaultValue={p.about}
                  placeholder={"Ton parcours, ce qui te motive, ta façon de travailler…\n\n- Ce que tu proposes\n- Tes points forts"}
                  className={inputClass}
                />
              </Field>
            </div>
          </div>
        </section>

        <section className={`${card} p-4 sm:p-6`}>
          <CardTitle icon="chart">Compétences</CardTitle>
          <Field label="Liste de compétences" hint="Sépare par des virgules. Les logos (Python, React, Power BI, Excel…) s'ajoutent automatiquement.">
            <input name="skills" defaultValue={p.skills.join(", ")} placeholder="Python, SQL, Power BI, Excel, React" className={inputClass} />
          </Field>
          {p.skills.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {p.skills.map((s) => (
                <span key={s} className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">{s}</span>
              ))}
            </div>
          )}
        </section>

        <div className="sticky bottom-20 z-10 lg:bottom-4">
          <button type="submit" className={`${btnPrimary} w-full shadow-xl`}>
            <Icon name="check" className="h-5 w-5" /> Enregistrer le profil
          </button>
        </div>
      </form>
    </>
  );
}

export default function ProfilPage({ searchParams }: { searchParams: Promise<SP> }) {
  return (
    <Suspense fallback={<div className="py-20 text-center text-sm text-slate-400">Chargement…</div>}>
      <ProfileContent searchParams={searchParams} />
    </Suspense>
  );
}
