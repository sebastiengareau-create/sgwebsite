"use client";

// Éléments communs aux écrans des assemblées (liste et fiche)

import { trouver } from "@/lib/coproprieteCalculs";
import { STATUTS_ASSEMBLEE } from "@/lib/assembleesCalculs";

const MOIS = ["JANV.", "FÉVR.", "MARS", "AVR.", "MAI", "JUIN", "JUIL.", "AOÛT", "SEPT.", "OCT.", "NOV.", "DÉC."];

// Feuillet de calendrier : mois sur la bande bleue, le jour en grand, l'année
export function FeuilletDate({ date, taille = 58, couleur = "var(--copro-fort)", pale = false }) {
  const d = new Date(date);
  return (
    <div aria-hidden="true" style={{
      width: taille, flexShrink: 0, borderRadius: 12, overflow: "hidden", background: "var(--surface)", textAlign: "center",
      border: "1px solid var(--border)", boxShadow: "0 3px 10px rgba(20,40,80,0.10)", opacity: pale ? 0.7 : 1,
    }}>
      <div style={{ background: couleur, color: "#fff", fontSize: taille * 0.17, fontWeight: 800, letterSpacing: 0.6, padding: "3px 0" }}>{MOIS[d.getUTCMonth()]}</div>
      <div style={{ fontSize: taille * 0.42, fontWeight: 800, lineHeight: 1.1, paddingTop: 2, color: "var(--text)" }}>{d.getUTCDate()}</div>
      <div style={{ fontSize: taille * 0.16, color: "var(--text-muted)", paddingBottom: 4, fontWeight: 600 }}>{d.getUTCFullYear()}</div>
    </div>
  );
}

// « dans 12 jours », « aujourd'hui », « il y a 3 jours »
export function quand(reste) {
  if (reste === 0) return "aujourd'hui";
  if (reste === 1) return "demain";
  if (reste === -1) return "hier";
  return reste > 0 ? `dans ${reste} jours` : `il y a ${-reste} jours`;
}

export const couleurStatut = (code) => trouver(STATUTS_ASSEMBLEE, code)?.couleur || "var(--border)";

// Pastilles « À faire » de l'assemblée (aFaireAssemblee)
export function PucesAFaire({ items }) {
  if (!items?.length) return null;
  return items.map((x) => {
    const c = x.niveau === 0 ? "var(--danger)" : x.niveau === 1 ? "var(--avertissement)" : "var(--bleu)";
    return (
      <span key={x.cle} title={x.detail} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700, padding: "3px 9px", borderRadius: 999, background: `color-mix(in srgb, ${c} 13%, var(--surface))`, color: "var(--text)", border: `1px solid color-mix(in srgb, ${c} 40%, transparent)` }}>
        <span style={{ width: 7, height: 7, borderRadius: "50%", background: c }} />{x.quoi}
      </span>
    );
  });
}
