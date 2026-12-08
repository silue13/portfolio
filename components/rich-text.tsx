/**
 * Affiche un texte saisi dans l'admin avec une mise en forme simple :
 * - une ligne vide sépare les paragraphes
 * - « ## Titre » crée un sous-titre
 * - les lignes qui commencent par « - » ou « • » forment une liste à puces
 * Le texte est échappé par React : aucun HTML n'est interprété.
 */
export default function RichText({ text, className = "" }: { text: string; className?: string }) {
  const blocks = text
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean)
    // un « ## Titre » collé au paragraphe suivant devient un bloc à part
    .flatMap((b) => {
      const [first, ...rest] = b.split("\n");
      return first.trim().startsWith("## ") && rest.length > 0 ? [first.trim(), rest.join("\n").trim()] : [b];
    });

  return (
    <div className={`space-y-4 ${className}`}>
      {blocks.map((block, i) => {
        const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);

        if (lines.length === 1 && lines[0].startsWith("## ")) {
          return (
            <h3 key={i} className="pt-2 font-display text-xl font-bold text-navy-950 sm:text-2xl">
              {lines[0].slice(3)}
            </h3>
          );
        }

        // dans un bloc, les lignes « - » consécutives forment une liste, les autres du texte
        const groups: { list: boolean; lines: string[] }[] = [];
        for (const l of lines) {
          const isItem = /^[-•]\s+/.test(l);
          const last = groups[groups.length - 1];
          if (last && last.list === isItem) last.lines.push(isItem ? l.replace(/^[-•]\s+/, "") : l);
          else groups.push({ list: isItem, lines: [isItem ? l.replace(/^[-•]\s+/, "") : l] });
        }

        return (
          <div key={i} className="space-y-2">
            {groups.map((g, j) =>
              g.list ? (
                <ul key={j} className="space-y-2">
                  {g.lines.map((l, k) => (
                    <li key={k} className="flex gap-3">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rotate-45 bg-gold-500" aria-hidden="true" />
                      <span>{l}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p key={j}>
                  {g.lines.map((l, k) => (
                    <span key={k}>
                      {k > 0 && <br />}
                      {l}
                    </span>
                  ))}
                </p>
              ),
            )}
          </div>
        );
      })}
    </div>
  );
}
