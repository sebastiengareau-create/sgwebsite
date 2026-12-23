"use client";

// Commandes d'une liste épurée (Factures, Soumissions, Bons, Comptes à
// payer) : le choix de la vue, la recherche, les filtres en pastilles et
// l'échéancier (la part de chaque tranche, un clic la filtre). Les styles
// sont dans globals.css (.barre-liste, .tranches-echeance).

import { argent } from "@/lib/format";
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

export function PuceFiltre({ actif, onClick, titre, children }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={actif} title={titre} style={{
      padding: "6px 12px", borderRadius: 999, cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 600,
      border: `1px solid ${actif ? "transparent" : "var(--border)"}`, background: actif ? FOND_MARQUE : "var(--surface)", color: actif ? "#fff" : "var(--text)",
    }}>
      {children}
    </button>
  );
}

// ordre : les clés des tranches ; infos : { cle: { court, bref, libelle, couleur } } ;
// totaux : { cle: { n, total } } ; children : pastilles sous les tranches
export function Echeancier({ label, ordre, infos, totaux, filtre, onFiltre, children }) {
  return (
    <section aria-label={label} style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 14, padding: "14px 16px 10px", marginBottom: 12 }}>
      <div aria-hidden="true" style={{ display: "flex", gap: 2, height: 8, borderRadius: 999, overflow: "hidden", background: "var(--border)" }}>
        {ordre.filter((t) => totaux[t].total > 0).map((t) => (
          <span key={t} style={{ flex: `${totaux[t].total} 0 6px`, background: infos[t].couleur, opacity: infos[filtre] && filtre !== t ? 0.3 : 1 }} />
        ))}
      </div>
      <div className="tranches-echeance">
        {ordre.map((t) => {
          const { n, total } = totaux[t];
          const actif = filtre === t;
          return (
            <button key={t} type="button" aria-pressed={actif} disabled={n === 0 && !actif} title={infos[t].libelle} onClick={() => onFiltre(t)}>
              <span className="libelle"><span aria-hidden="true" style={{ background: n ? infos[t].couleur : "var(--border)" }} />{infos[t].bref || infos[t].court}</span>
              <span className="total">{n ? argent(total, 0) : "—"}</span>
              <span className="libelle">{n ? `${n} facture${n > 1 ? "s" : ""}` : "Aucune"}</span>
            </button>
          );
        })}
      </div>
      {children && <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "6px 0 4px" }}>{children}</div>}
    </section>
  );
}
