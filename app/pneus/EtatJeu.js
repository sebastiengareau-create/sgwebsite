"use client";

import { ETATS_JEU, SEUILS_PNEUS_DEFAUT, evaluerJeu } from "@/lib/pneusCalculs";
import { Pastille } from "../components/StyleSection";

// Pastille de l'état d'un jeu (bon, à surveiller, à remplacer) ; rien si
// aucune mesure. etat : evaluerJeu(...)
export function PastilleEtat({ etat, bonAussi = true }) {
  const e = etat?.code && ETATS_JEU[etat.code];
  if (!e || (!bonAussi && etat.code === "BON")) return null;
  return <Pastille couleur={e.couleur} fond={e.fond}>{e.libelle}</Pastille>;
}

// État d'un jeu en encadré : raisons et conseils pour la pose
export function EncadreEtat({ jeu, seuils = SEUILS_PNEUS_DEFAUT, conseils = true }) {
  const etat = evaluerJeu(jeu, seuils);
  const e = etat.code && ETATS_JEU[etat.code];
  const aConseils = conseils && etat.conseils.length > 0;
  if (!(e && etat.code !== "BON") && !aConseils) return null;
  return (
    <div style={{ borderRadius: 12, padding: "9px 12px", background: e && etat.code !== "BON" ? e.fond : "var(--bleu-fond)", fontSize: 13 }}>
      {e && etat.code !== "BON" && (
        <div><b style={{ color: e.couleur }}>{e.libelle}</b> — {etat.raisons.join(" · ")}</div>
      )}
      {aConseils && etat.conseils.map((c) => <div key={c} style={{ marginTop: 2 }}>↻ {c}</div>)}
    </div>
  );
}
