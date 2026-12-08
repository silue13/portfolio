"use client";

import { useState } from "react";
import { getTechIcon } from "@/lib/tech-icons";

/** Icône d'une technologie ; si l'image ne charge pas, on affiche un badge à la place. */
export function TechIcon({ name, size = "md" }: { name: string; size?: "sm" | "md" }) {
  const icon = getTechIcon(name);
  const [broken, setBroken] = useState(false);
  const box = size === "sm" ? "h-4 w-4 text-[7px]" : "h-5 w-5 sm:h-6 sm:w-6 text-[9px] sm:text-[10px]";

  if (icon.kind === "img" && !broken) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={icon.src} alt="" loading="lazy" onError={() => setBroken(true)} className={`${box} shrink-0 object-contain`} />;
  }
  const b = icon.kind === "img" ? icon.fallback : icon;
  return (
    <span
      className={`${box} flex shrink-0 items-center justify-center rounded-md px-0.5 font-bold leading-none`}
      style={{ backgroundColor: b.bg, color: b.fg }}
      aria-hidden="true"
    >
      {b.text}
    </span>
  );
}

/** Pastille « icône + nom » utilisée pour les compétences de l'accueil. */
export function SkillChip({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1.5 pl-2 pr-3.5 text-xs font-medium text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-gold-300 hover:shadow-md sm:text-sm">
      <TechIcon name={name} />
      {name}
    </span>
  );
}

/** Petite étiquette de technologie (cartes et pages projets). */
export function TechTag({ name, className = "" }: { name: string; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-navy-800 sm:text-xs ${className}`}>
      <TechIcon name={name} size="sm" />
      {name}
    </span>
  );
}
