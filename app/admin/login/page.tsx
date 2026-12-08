import { Suspense } from "react";
import Link from "next/link";
import { loginAction } from "@/app/admin/actions";

async function LoginForm({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;

  return (
    <form action={loginAction} className="mt-6 space-y-4">
      <div>
        <label htmlFor="password" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
          Mot de passe secret
        </label>
        <input
          id="password"
          type="password"
          name="password"
          required
          autoFocus
          autoComplete="current-password"
          placeholder="••••••••••••"
          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-base text-slate-900 shadow-sm transition focus:border-gold-500 focus:outline-none focus:ring-4 focus:ring-gold-500/15 sm:text-sm"
        />
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-2.5 text-center text-xs font-medium text-red-600">
          Mot de passe incorrect.
        </div>
      )}

      <button
        type="submit"
        className="w-full rounded-xl bg-navy-900 py-3.5 text-sm font-semibold text-gold-200 shadow-md shadow-navy-900/20 transition hover:bg-navy-800 active:scale-[0.99]"
      >
        Accéder au panneau
      </button>
    </form>
  );
}

export default function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return (
    <main className="bg-grid relative flex min-h-screen items-center justify-center overflow-hidden bg-navy-950 px-4">
      <div className="pointer-events-none absolute -top-32 left-1/4 h-80 w-80 rounded-full bg-navy-700/60 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 right-1/4 h-80 w-80 rounded-full bg-gold-500/15 blur-3xl" />
      <div className="relative w-full max-w-sm rounded-3xl border border-white/10 bg-white p-8 shadow-2xl">
        <div className="text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="" width={64} height={64} className="mx-auto h-16 w-16" />
          <h1 className="mt-4 text-xl font-bold tracking-tight text-slate-900">Espace Administration</h1>
          <p className="mt-1 text-xs text-slate-500">Connectez-vous pour mettre à jour votre portfolio.</p>
        </div>

        <Suspense>
          <LoginForm searchParams={searchParams} />
        </Suspense>

        <div className="mt-6 border-t border-slate-100 pt-4 text-center">
          <Link href="/" className="text-xs font-medium text-slate-400 hover:text-gold-700">
            ← Retourner au site
          </Link>
        </div>
      </div>
    </main>
  );
}
