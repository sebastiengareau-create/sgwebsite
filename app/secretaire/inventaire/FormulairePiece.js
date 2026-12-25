"use client";

// Formulaires d'une pièce dans l'Inventaire : « Nouvelle pièce » et
// « Corriger » (aperçu). Mêmes champs que sa fiche (ChampsPiece.js).

import { useState } from "react";
import { CLIENT } from "@/lib/client";
import { argent } from "@/lib/format";
import { BoutonAction, TitrePanneau, stylePanneau } from "../../components/StyleSection";
import ChampsPiece from "./ChampsPiece";
import { ChampPhotoNouvellePiece } from "./PhotoPiece";

// onCree(piece) : la pièce créée, avec avertissementComptable au besoin
export function FormulaireCreation({ categories, fournisseurs, onCree, onAnnuler, codeBarreInitial = "" }) {
  const [valeurs, setValeurs] = useState({
    nom: "", numero: "", autresNumeros: "", codeBarre: codeBarreInitial, qte: "0", qteMin: "0", qteMax: "",
    coutant: "", prix: "", emplacement: "", fournisseurId: "", categorie: categories[0]?.code || "PIECE", fraction: false,
  });
  // Prix de vente saisi à la main : la proposition calculée du coûtant ne
  // l'écrase plus (vider le champ la rétablit)
  const [prixManuel, setPrixManuel] = useState(false);
  // Photo de référence (réglage photoPiece, lib/photoPiece.js) : dataUrl
  // compressée, envoyée avec la création
  const [photo, setPhoto] = useState("");
  const marge = CLIENT.margePrixVente;
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);

  function changer(champ, valeur) {
    setValeurs((v) => {
      const suivant = { ...v, [champ]: valeur };
      if (champ === "coutant" && marge != null && !prixManuel) {
        const c = parseFloat(valeur);
        suivant.prix = Number.isFinite(c) && c >= 0 ? (c / (1 - marge / 100)).toFixed(2) : "";
      }
      return suivant;
    });
    if (champ === "prix") setPrixManuel(valeur !== "");
  }

  async function creer(e) {
    e.preventDefault();
    setErreur("");
    setEnCours(true);
    const res = await fetch("/api/inventaire", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...valeurs, ...(CLIENT.photoPiece && photo && { photo }) }),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreur(data.erreur || "Erreur lors de la création.");
      return;
    }
    const cree = await res.json().catch(() => ({}));
    onCree(cree);
  }

  // Marge réelle (sur le prix de vente) dès que les deux prix sont connus
  const c = parseFloat(valeurs.coutant), pv = parseFloat(valeurs.prix);
  const margeReelle = Number.isFinite(c) && Number.isFinite(pv) && pv > 0 ? ((pv - c) / pv) * 100 : null;

  return (
    <form onSubmit={creer} style={{ ...stylePanneau, border: "1.5px solid var(--accent)", marginBottom: 0 }}>
      <TitrePanneau icone="boite" titre="Nouvelle pièce" />
      {CLIENT.photoPiece && <ChampPhotoNouvellePiece valeur={photo} onChange={setPhoto} />}
      <ChampsPiece
        valeurs={valeurs} onChange={changer} onErreur={setErreur} categories={categories} fournisseurs={fournisseurs} requis
        libelleCoutant="Prix coûtant ($)" libellePrix={marge == null ? "Prix de vente ($)" : `Prix de vente ($) — marge ${marge} % proposée`}
      />
      {margeReelle != null && (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 12px", borderRadius: 12, marginBottom: 14, background: margeReelle < 0 ? "var(--danger-fond)" : "var(--success-fond)" }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: margeReelle < 0 ? "var(--danger)" : "var(--success)" }}>Marge sur le prix de vente</span>
          <span style={{ fontSize: 16, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{margeReelle.toFixed(1).replace(".", ",")} % · {argent(pv - c)}</span>
        </div>
      )}
      {erreur && <p style={{ color: "var(--danger)", fontSize: 12, marginBottom: 10 }}>{erreur}</p>}
      <div style={{ display: "grid", gridTemplateColumns: onAnnuler ? "1fr 1fr" : "1fr", gap: 8 }}>
        <button type="submit" disabled={enCours} className="bouton-3d" style={{ padding: 12, borderRadius: 12, fontWeight: 700, fontSize: 14 }}>
          {enCours ? "Création…" : "Ajouter la pièce"}
        </button>
        {onAnnuler && <BoutonAction icone="bloque" couleur="var(--text-muted)" onClick={onAnnuler}>Annuler</BoutonAction>}
      </div>
    </form>
  );
}

// piece : la pièce de l'aperçu ; onCorrigee(piece) : après l'enregistrement
export function FormulaireCorrection({ piece: p, categories, fournisseurs, onCorrigee, onAnnuler }) {
  const [valeurs, setValeurs] = useState({
    nom: p.nom, numero: p.numero, autresNumeros: p.autresNumeros.join(", "), codeBarre: p.codeBarre || "", qte: p.qte, qteMin: p.qteMin, qteMax: p.qteMax ?? "",
    coutant: p.coutant || 0, prix: p.prix, emplacement: p.emplacement || "", fournisseurId: p.fournisseurId || "", categorie: p.categorie, fraction: !!p.fraction,
  });
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);

  async function enregistrer(e) {
    e.preventDefault();
    setErreur("");
    setEnCours(true);
    const res = await fetch(`/api/inventaire/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...valeurs, emplacement: valeurs.emplacement.trim(), qteMax: valeurs.qteMax === "" ? null : valeurs.qteMax }),
    }).catch(() => null);
    setEnCours(false);
    const data = await res?.json().catch(() => null);
    if (res?.ok) onCorrigee(data);
    else setErreur(data?.erreur || "Pas de réponse du serveur. Réessaie.");
  }

  return (
    <form onSubmit={enregistrer} style={{ paddingTop: 14 }}>
      <ChampsPiece
        valeurs={valeurs} onChange={(champ, valeur) => setValeurs((v) => ({ ...v, [champ]: valeur }))} onErreur={setErreur} requis
        categories={categories} fournisseurs={fournisseurs}
      />
      {erreur && <p style={{ color: "var(--danger)", fontSize: 12.5, margin: "0 0 10px" }} role="alert">{erreur}</p>}
      <div className="valider-depense">
        <button type="submit" disabled={enCours}>{enCours ? "Un instant…" : "Enregistrer"}</button>
        <button type="button" onClick={onAnnuler}>Annuler</button>
      </div>
    </form>
  );
}
