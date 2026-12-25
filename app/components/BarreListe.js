"use client";

// Commandes d'une liste (Factures, Soumissions, Bons, Comptes à payer) : le
// choix de la vue et la recherche. Styles : .barre-liste, globals.css.

import { Icone, FOND_MARQUE } from "./StyleSection";

// vues : [{ cle, libelle, n, titre }]
export function ChoixVue({ vues, vue, onVue, label }) {
  return (
    <div role="tablist" aria-label={label} className="vues">
      {vues.map((v) => {
        const actif = vue === v.cle;
        return (
          <button key={v.cle} type="button" role="tab" aria-selected={actif} onClick={() => onVue(v.cle)} title={v.titre}
            style={{ background: actif ? FOND_MARQUE : "transparent", color: actif ? "#fff" : "var(--text)" }}>
            {v.libelle} <span style={{ fontWeight: 600, color: actif ? "#fff" : "var(--text-muted)" }}>{v.n}</span>
          </button>
        );
      })}
    </div>
  );
}

export function ChampRecherche({ valeur, onChange, placeholder, label }) {
  return (
    <div className="recherche">
      <span aria-hidden="true"><Icone nom="loupe" taille={17} couleur="var(--text-muted)" /></span>
      <input value={valeur} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={label} />
    </div>
  );
}
