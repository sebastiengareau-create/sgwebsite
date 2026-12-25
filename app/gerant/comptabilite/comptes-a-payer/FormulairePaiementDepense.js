"use client";

// Paie une ou plusieurs factures d'un même fournisseur d'un coup : même
// compte, même mode, même référence (un seul chèque ou virement). Dans
// l'aperçu des Comptes à payer et sur la fiche. Styles : .payer-depense.

import { useState } from "react";
import { argent } from "@/lib/format";
import { totalDepenses } from "@/lib/comptesAPayerVisuel";
import { NOMS_COURTS_MODE } from "@/lib/modesPaiement";
import { compteSuggere } from "../../../components/SelecteurCompteMode";
import { Icone } from "../../../components/StyleSection";

const REFERENCES = { CHEQUE: "No du chèque", COMPTANT: "Référence", AUTRE: "Référence" };

// onTermine(texte) : les factures sont payées
export default function FormulairePaiementDepense({ depenses, comptesTresorerie, onTermine, onAnnuler }) {
  const [mode, setMode] = useState("VIREMENT");
  const [compteId, setCompteId] = useState(compteSuggere(comptesTresorerie, "VIREMENT"));
  const [reference, setReference] = useState("");
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);
  const total = argent(totalDepenses(depenses));

  // Le mode choisi suggère son compte (comptant : la caisse), sans écraser un
  // compte choisi à la main
  function choisirMode(m) {
    if (compteId === compteSuggere(comptesTresorerie, mode)) setCompteId(compteSuggere(comptesTresorerie, m));
    setMode(m);
  }
  async function confirmer(e) {
    e.preventDefault();
    if (!compteId) return setErreur("Aucun compte de trésorerie disponible.");
    setErreur("");
    setEnCours(true);
    const res = await fetch("/api/depenses/payer", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ depenseIds: depenses.map((d) => d.id), reference, compteTresorerieId: compteId, modePaiement: mode }),
    }).catch(() => null);
    setEnCours(false);
    if (!res?.ok) return setErreur((await res?.json().catch(() => null))?.erreur || "Pas de réponse du serveur. Réessaie.");
    onTermine(depenses.length > 1 ? `${depenses.length} factures payées : ${total}.` : `Facture payée : ${total}.`);
  }

  return (
    <form className="payer-depense" onSubmit={confirmer}>
      {depenses.length > 1 && <h3>Un seul paiement pour {depenses.length} factures</h3>}
      <div className="modes" role="group" aria-label="Mode de paiement">
        {Object.entries(NOMS_COURTS_MODE).map(([cle, nom]) => <button key={cle} type="button" aria-pressed={mode === cle} onClick={() => choisirMode(cle)}>{nom}</button>)}
      </div>
      <div className="champs">
        <select value={compteId} onChange={(e) => setCompteId(e.target.value)} aria-label="Compte d'où part le paiement">
          {comptesTresorerie.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
        </select>
        <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder={REFERENCES[mode] || "No de transaction"} aria-label="Référence du paiement (facultatif)" />
      </div>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit" className="confirmer" disabled={enCours}><Icone nom="crochet" taille={18} />{enCours ? "Paiement en cours…" : `Confirmer ${total}`}</button>
      <button type="button" className="annuler" onClick={onAnnuler}>Annuler</button>
    </form>
  );
}
