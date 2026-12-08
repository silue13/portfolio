import { sql } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { dataUrlResponse } from "@/lib/images";

// Capture d'écran d'un projet publié (l'admin voit aussi celles des projets masqués).
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    const admin = await isAdmin();
    const rows = await sql`
      select i.data_url, p.published
      from project_images i
      join projects p on p.id::text = i.project_id
      where i.id::text = ${id}
    `;
    const row = rows[0];
    if (!row || (!row.published && !admin)) return new Response("Not found", { status: 404 });

    const res = dataUrlResponse(row.data_url);
    // une capture de projet masqué ne doit pas rester dans un cache partagé
    if (!row.published) res.headers.set("Cache-Control", "private, no-store");
    return res;
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
