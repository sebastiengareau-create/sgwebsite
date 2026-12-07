"use client";

// Liste « À faire » d'un tableau de bord (Immobilier, Copropriété) : tout ce
// qui demande une action, du plus urgent au moins pressé. Éléments
// { cle, niveau (0 urgent, 1 à faire, 2 à prévoir), href, quoi, lieu, detail }
// (listeAFaire de l'Immobilier, aFaireCopro de lib/coproprieteCalculs.js).

import { useState } from "react";
import Link from "next/link";
import { Icone, TEINTES, TitrePanneau, stylePanneau } from "./StyleSection";

export const NIVEAUX_A_FAIRE = [
  { couleur: "var(--danger)", label: "Urgent" },
  { couleur: "var(--avertissement)", label: "À faire" },
  { couleur: "var(--bleu)", label: "À prévoir" },
];
const VISIBLES = 8;
const ligneLien = { display: "flex", alignItems: "center", gap: 10, padding: "9px 2px", borderTop: "1px solid var(--border)", textDecoration: "none", color: "inherit", fontSize: 13.5 };

// sujets : ce que la liste surveille, au sous-titre (« baux, loyers… »)
export default function ListeAFaire({ items, sujets, couleurLien = "var(--accent-ombre)" }) {
  const [tout, setTout] = useState(false);
  const urgents = items.filter((i) => i.niveau === 0).length;
  const affiches = tout ? items : items.slice(0, VISIBLES);
  return (
    <div style={stylePanneau}>
      <TitrePanneau
        icone={items.length ? "liste" : "crochet"} teinte={urgents ? TEINTES.rouge : items.length ? TEINTES.ambre : TEINTES.vert} titre="À faire"
        sousTitre={items.length === 0 ? "Rien ne demande d'action pour le moment" : `${items.length} élément${items.length > 1 ? "s" : ""}${urgents ? ` · ${urgents} urgent${urgents > 1 ? "s" : ""}` : ""}${sujets ? ` — ${sujets}` : ""}`}
      />
      {affiches.map((i) => {
        const n = NIVEAUX_A_FAIRE[i.niveau] || NIVEAUX_A_FAIRE[1];
        return (
          <Link key={i.cle} href={i.href} style={ligneLien}>
            <span title={n.label} aria-label={n.label} style={{ width: 9, height: 9, borderRadius: 999, background: n.couleur, flexShrink: 0 }} />
            <span style={{ minWidth: 0, flex: 1 }}>
              <span style={{ display: "block", fontWeight: 700 }}>{i.quoi}</span>
              <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>{[i.lieu, i.detail].filter(Boolean).join(" · ")}</span>
            </span>
            <Icone nom="chevron" taille={16} couleur="var(--text-muted)" />
          </Link>
        );
      })}
      {items.length > VISIBLES && (
        <button type="button" onClick={() => setTout((x) => !x)} style={{ background: "none", border: "none", padding: "10px 0 0", cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700, color: couleurLien }}>
          {tout ? "Moins" : `Tout voir (${items.length})`}
        </button>
      )}
    </div>
  );
}
