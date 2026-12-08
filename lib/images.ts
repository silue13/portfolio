// Outils partagés pour les images stockées en base (data URL base64).

const ALLOWED = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"];

export class ImageTooLargeError extends Error {}

/** Convertit un fichier envoyé par formulaire en data URL. null si aucun fichier valide. */
export async function fileToDataUrl(file: FormDataEntryValue | null, maxBytes: number): Promise<string | null> {
  if (!(file instanceof File) || file.size === 0) return null;
  if (!ALLOWED.includes(file.type)) return null;
  if (file.size > maxBytes) throw new ImageTooLargeError(`Image trop lourde : ${Math.round(maxBytes / 1024)} Ko maximum.`);
  const buf = Buffer.from(await file.arrayBuffer());
  return `data:${file.type};base64,${buf.toString("base64")}`;
}

const DATA_URL_RE = /^data:(image\/(?:png|jpeg|webp|gif|avif|svg\+xml|x-icon|vnd\.microsoft\.icon));base64,([A-Za-z0-9+/]+={0,2})$/;

/**
 * Valide une image déjà encodée (récupérée par le remplissage automatique)
 * et renvoyée par le formulaire dans un champ caché. null si absente ou invalide.
 */
export function dataUrlFromField(value: FormDataEntryValue | null, maxBytes: number): string | null {
  if (typeof value !== "string" || !value) return null;
  const m = DATA_URL_RE.exec(value);
  if (!m) return null;
  const bytes = Math.floor((m[2].length * 3) / 4);
  return bytes > 0 && bytes <= maxBytes ? value : null;
}

/** Sert une data URL comme une vraie image, mise en cache par le navigateur. */
export function dataUrlResponse(dataUrl: unknown): Response {
  const m = /^data:(image\/[\w.+-]+);base64,([\s\S]+)$/.exec(String(dataUrl ?? ""));
  if (!m) return new Response("Not found", { status: 404 });

  return new Response(Buffer.from(m[2], "base64"), {
    headers: {
      "Content-Type": m[1],
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      "X-Content-Type-Options": "nosniff",
      // sandbox : un SVG ouvert directement ne peut exécuter aucun script
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
