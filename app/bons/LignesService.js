"use client";

import { useState } from "react";
import { COMPTE_MAIN_OEUVRE_FIXE, estLigneMainOeuvreFixe, montantLigneFixe, coutLigneMainOeuvre } from "@/lib/piecesSoumission";
import { argent } from "@/lib/format";

// Section « Services et main-d'œuvre » d'une facture comptoir
// (lib/comptoir.js) : lignes à prix fixe — description, poste, quantité ×
// prix unitaire. Main-d'œuvre (compte 4000) : heures × taux horaire, le taux
// du bon proposé ; autres postes du plan comptable (remorquage, alignement,
// autres revenus…) : quantité × prix. Avant la facture, une ligne se modifie
// ou se retire, et « + Service ou main-d'œuvre » en ajoute une.
// coutHoraire (gérants seulement) : coûtant horaire des Paramètres — la
// main-d'œuvre montre son coût et sa marge (coutMainOeuvreFixe de la ligne,
// figé à la saisie par l'API).
export default function LignesService({ bonId, lignes, postesRevenu, tauxHoraire, coutHoraire = null, modifiable, peutRetirer = true, onRafraichir }) {
  const [formulaire, setFormulaire] = useState(null); // null | { id?: ligne modifiée, ...champs }
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");

  if (lignes.length === 0 && !modifiable) return null;

  const postes = [
    { numero: COMPTE_MAIN_OEUVRE_FIXE, nom: "Main-d'œuvre", actif: true },
    ...postesRevenu,
  ];
  const nomPoste = (pr) => pr.factureDescription || postes.find((p) => p.numero === pr.categorieRevenu)?.nom || pr.categorieRevenu;
  const tauxDefaut = String(Math.round((tauxHoraire || 0) * 100) / 100);

  function ouvrir(pr) {
    setErreur("");
    setFormulaire(pr
      ? { id: pr.id, description: pr.description, poste: pr.categorieRevenu, qte: String(pr.factureQte ?? 1), prix: String(pr.facturePrixUnitaire ?? "") }
      : { description: "", poste: COMPTE_MAIN_OEUVRE_FIXE, qte: "1", prix: tauxDefaut });
  }

  // Passer à la main-d'œuvre propose le taux horaire du bon ; la quitter
  // efface ce taux s'il n'a pas été changé
  function changerPoste(poste) {
    setFormulaire((f) => {
      const versMainOeuvre = poste === COMPTE_MAIN_OEUVRE_FIXE;
      const depuisMainOeuvre = f.poste === COMPTE_MAIN_OEUVRE_FIXE;
      let prix = f.prix;
      if (versMainOeuvre && !depuisMainOeuvre && prix.trim() === "") prix = tauxDefaut;
      if (!versMainOeuvre && depuisMainOeuvre && prix === tauxDefaut) prix = "";
      return { ...f, poste, prix };
    });
  }

  async function enregistrer(e) {
    e.preventDefault();
    setErreur("");
    setEnCours(true);
    const { id, description, poste, qte, prix } = formulaire;
    const res = await fetch(`/api/bons/${bonId}/lignes-service${id ? `/${id}` : ""}`, {
      method: id ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ description, poste, qte, prix }),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreur(data.erreur || "Erreur lors de l'enregistrement.");
      return;
    }
    setFormulaire(null);
    onRafraichir();
  }

  async function retirer(pr) {
    const avecPieces = (pr.pieces || []).length > 0;
    if (!confirm(`Retirer « ${pr.description} » de la facture ?${avecPieces ? " Les pièces qui y sont rattachées retourneront en stock." : ""}`)) return;
    setEnCours(true);
    const res = await fetch(`/api/bons/${bonId}/problemes/${pr.id}`, { method: "DELETE" });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreur(data.erreur || "Erreur lors du retrait.");
      return;
    }
    onRafraichir();
  }

  const nombre = (v) => parseFloat(String(v).replace(",", "."));
  const apercu = formulaire && Number.isFinite(nombre(formulaire.qte)) && Number.isFinite(nombre(formulaire.prix))
    ? nombre(formulaire.qte) * nombre(formulaire.prix)
    : null;
  const mainOeuvre = formulaire?.poste === COMPTE_MAIN_OEUVRE_FIXE;
  const total = lignes.reduce((s, pr) => s + montantLigneFixe(pr), 0);

  return (
    <div style={{ marginTop: 20, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 10, padding: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 11, textTransform: "uppercase", letterSpacing: "0.03em", color: "var(--text-muted)", marginBottom: 8 }}>
        <span>Services et main-d&apos;œuvre{lignes.length > 0 ? ` (${lignes.length})` : ""}</span>
        {lignes.length > 1 && <span style={{ fontVariantNumeric: "tabular-nums" }}>{argent(total)}</span>}
      </div>
      {lignes.map((pr) => {
        const qte = pr.factureQte ?? 1;
        const quantite = estLigneMainOeuvreFixe(pr) ? `${qte.toLocaleString("fr-CA")} h` : qte.toLocaleString("fr-CA");
        return (
          <div key={pr.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontSize: 12.5, padding: "4px 0", borderTop: "1px solid var(--border)" }}>
            <span style={{ minWidth: 0 }}>
              {pr.description}
              <span style={{ display: "block", fontSize: 10.5, color: "var(--text-muted)" }}>
                {nomPoste(pr)}
                {coutHoraire != null && estLigneMainOeuvreFixe(pr) && (() => {
                  const cout = pr.coutMainOeuvreFixe ?? coutLigneMainOeuvre(pr, coutHoraire);
                  const marge = montantLigneFixe(pr) - cout;
                  return <> · coûtant {argent(cout)} · marge <span style={{ color: marge < 0 ? "var(--danger)" : "var(--success)" }}>{argent(marge)}</span></>;
                })()}
              </span>
            </span>
            <span style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--text-muted)", whiteSpace: "nowrap" }}>
              <span>{quantite} × {argent(pr.facturePrixUnitaire || 0)} = <strong style={{ color: "var(--text)" }}>{argent(montantLigneFixe(pr))}</strong></span>
              {modifiable && (
                <>
                  <button onClick={() => ouvrir(pr)} disabled={enCours} title="Modifier" style={boutonIcone}>✏️</button>
                  {peutRetirer && <button onClick={() => retirer(pr)} disabled={enCours} title="Retirer" style={boutonIcone}>🗑</button>}
                </>
              )}
            </span>
          </div>
        );
      })}

      {modifiable && !formulaire && (
        <button onClick={() => ouvrir(null)} style={{ marginTop: lignes.length > 0 ? 8 : 0, background: "none", border: "1px dashed var(--border)", color: "var(--accent)", fontSize: 12, padding: "7px 10px", borderRadius: 8, cursor: "pointer", width: "100%" }}>
          + Service ou main-d&apos;œuvre
        </button>
      )}

      {modifiable && formulaire && (
        <form onSubmit={enregistrer} style={{ marginTop: 10, padding: 10, border: "1px solid var(--border)", borderRadius: 8, display: "flex", flexDirection: "column", gap: 8 }}>
          <label style={etiquette}>
            Description
            <input value={formulaire.description} onChange={(e) => setFormulaire({ ...formulaire, description: e.target.value })}
              placeholder={mainOeuvre ? "Ex. Installation d'une attache-remorque" : "Ex. Remorquage aller-retour"} autoFocus required style={champ} />
          </label>
          <label style={etiquette}>
            Poste
            <select value={formulaire.poste} onChange={(e) => changerPoste(e.target.value)} style={champ}>
              {postes.map((p) => (
                <option key={p.numero} value={p.numero} disabled={!p.actif && p.numero !== formulaire.poste}>
                  {p.numero} — {p.nom}{!p.actif ? " (désactivé)" : ""}
                </option>
              ))}
            </select>
          </label>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
            <label style={etiquette}>
              {mainOeuvre ? "Heures" : "Quantité"}
              <input inputMode="decimal" value={formulaire.qte} onChange={(e) => setFormulaire({ ...formulaire, qte: e.target.value })} required style={champ} />
            </label>
            <label style={etiquette}>
              {mainOeuvre ? "Taux horaire ($/h)" : "Prix unitaire ($)"}
              <input inputMode="decimal" value={formulaire.prix} onChange={(e) => setFormulaire({ ...formulaire, prix: e.target.value })} required placeholder="0,00" style={champ} />
            </label>
          </div>
          {apercu != null && (
            <p style={{ fontSize: 11.5, color: "var(--text-muted)", margin: 0 }}>
              Total facturé : <strong style={{ color: "var(--text)" }}>{argent(apercu)}</strong> (avant taxes)
              {mainOeuvre && coutHoraire != null && (
                <> · coûtant {argent(nombre(formulaire.qte) * coutHoraire)} ({argent(coutHoraire)}/h, Paramètres) · marge {argent(apercu - nombre(formulaire.qte) * coutHoraire)}</>
              )}
            </p>
          )}
          <div style={{ display: "flex", gap: 8 }}>
            <button type="submit" disabled={enCours} style={{ padding: "7px 14px", borderRadius: 8, border: "none", background: "var(--accent)", color: "#17150f", fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}>
              {formulaire.id ? "Enregistrer" : "Ajouter à la facture"}
            </button>
            <button type="button" onClick={() => { setFormulaire(null); setErreur(""); }} disabled={enCours} style={{ padding: "7px 14px", borderRadius: 8, border: "1px solid var(--border)", background: "transparent", color: "var(--text-muted)", fontSize: 12.5, cursor: "pointer" }}>
              Annuler
            </button>
          </div>
        </form>
      )}
      {erreur && <p style={{ fontSize: 11, color: "var(--danger)", marginTop: 6 }}>{erreur}</p>}
    </div>
  );
}

const etiquette = { display: "flex", flexDirection: "column", gap: 3, fontSize: 10.5, color: "var(--text-muted)" };
const champ = {
  width: "100%", padding: "7px 8px", borderRadius: 6, border: "1px solid var(--border)",
  background: "var(--surface)", color: "var(--text)", fontSize: 13, boxSizing: "border-box",
};
const boutonIcone = { background: "none", border: "none", cursor: "pointer", fontSize: 13, padding: 2 };
