"use client";

// Rappels des mémos internes dus aujourd'hui ou en retard, au tableau de
// bord de la Copropriété (aFaireMemos, lib/memosCalculs.js) — dans
// l'Immobilier, ils vont dans la liste « À faire ». Rien s'il n'y en a pas.

import Link from "next/link";
import { Icone, stylePanneau, TitrePanneau, TEINTES } from "./StyleSection";
import { aFaireMemos, accueilMemos } from "@/lib/memosCalculs";

export default function RappelsMemos({ module, memos }) {
  const items = aFaireMemos(memos, { module });
  if (!items.length) return null;
  const retard = items.filter((i) => i.niveau === 0).length;
  return (
    <section style={stylePanneau} aria-label="Rappels des mémos">
      <TitrePanneau
        icone="cloche" teinte={retard ? TEINTES.rouge : TEINTES.ambre} titre="Rappels des mémos"
        sousTitre={`${items.length} rappel${items.length > 1 ? "s" : ""} à faire${retard ? ` · ${retard} en retard` : ""}`}
        droite={<Link href={`${accueilMemos(module)}?rappels=DUS`} style={{ fontSize: 12.5, fontWeight: 700, color: "var(--accent-ombre)" }}>Mémos</Link>}
      />
      {items.slice(0, 8).map((i) => (
        <Link key={i.cle} href={i.href} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 0", borderTop: "1px solid var(--border)", textDecoration: "none", color: "inherit", fontSize: 13.5 }}>
          <span aria-hidden="true" style={{ width: 9, height: 9, borderRadius: 999, background: i.niveau === 0 ? "var(--danger)" : "var(--avertissement)", flexShrink: 0 }} />
          <span style={{ minWidth: 0, flex: 1 }}>
            <span style={{ display: "block", fontWeight: 700, overflowWrap: "anywhere" }}>{i.quoi}</span>
            <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>{[i.lieu, i.detail].filter(Boolean).join(" · ")}</span>
          </span>
          <Icone nom="chevron" taille={16} couleur="var(--text-muted)" />
        </Link>
      ))}
    </section>
  );
}
