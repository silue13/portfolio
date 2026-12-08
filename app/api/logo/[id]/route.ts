import { sql } from "@/lib/db";
import { dataUrlResponse } from "@/lib/images";

// Sert le logo d'un projet publié comme une vraie image (mise en cache),
// au lieu d'intégrer le base64 dans le HTML de la page.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    const rows = await sql`select logo_url from projects where id = ${id} and published = true and logo_url is not null`;
    return dataUrlResponse(rows[0]?.logo_url);
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
