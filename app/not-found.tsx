import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-navy-950 px-4 text-center text-white">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.svg" alt="" width={72} height={72} className="mb-6 h-[72px] w-[72px]" />
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-gold-400">Erreur 404</p>
      <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">Page introuvable</h1>
      <p className="mt-3 max-w-sm text-sm text-slate-400">Cette page n&apos;existe pas ou a été déplacée.</p>
      <Link href="/" className="mt-6 rounded-xl bg-gold-gradient px-6 py-3 text-sm font-semibold text-navy-950 transition hover:brightness-110">
        Retour à l&apos;accueil
      </Link>
    </main>
  );
}
