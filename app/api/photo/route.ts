import { connection } from "next/server";
import { sql } from "@/lib/db";
import { dataUrlResponse } from "@/lib/images";

// Photo de profil (section « À propos »). Lue à chaque requête : jamais figée au build.
export async function GET() {
  await connection();
  try {
    const rows = await sql`select photo_url from profile where id = 1 and photo_url is not null`;
    return dataUrlResponse(rows[0]?.photo_url);
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
