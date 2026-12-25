"use client";

import { useState } from "react";
import SelecteurCompteMode, { compteSuggere } from "./SelecteurCompteMode";
import { argent } from "@/lib/format";

const arrondir = (n) => Math.round(n * 100) / 100;
let prochaineCle = 1;

// Encaissement d'une facture en un ou plusieurs paiements (voir
// lib/paiementsFactures.js) — ex. 1000 $ comptant + 3500 $ par virement.
// Le total peut être plus petit que le solde : la facture reste alors
// impayée avec le reste, à encaisser plus tard. Utilisé par
// app/bons/BonDetailClient.js et app/secretaire/factures/FacturesClient.js.
// Mode depot (app/components/SectionDepots.js) : dépôt avant la facture —
// montant libre, solde = total estimé moins les dépôts déjà reçus, à titre
// indicatif seulement (un dépôt peut le dépasser).
// excedentEnCredit : le total peut dépasser le solde — l'excédent est gardé
// en crédit au client (lib/creditClient.js) ; l'appelant envoie alors
// excedentEnCredit à l'API.
// factures : combien le paiement en couvre (solde : leur total).
// onConfirmer(paiements) retourne un message d'erreur, ou null.
export default function FormulaireEncaissement({ comptesTresorerie, solde, onConfirmer, onAnnuler, depot = false, excedentEnCredit = false, factures = 1 }) {
  const nouvelleLigne = (montant, modePaiement = "CARTE_DEBIT") => ({
    cle: prochaineCle++, montant: montant > 0 ? montant.toFixed(2) : "", modePaiement,
    compteTresorerieId: compteSuggere(comptesTresorerie, modePaiement), reference: "",
  });
  const [lignes, setLignes] = useState(() => [nouvelleLigne(depot ? 0 : solde)]);
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);

  const total = arrondir(lignes.reduce((s, l) => s + (Number(l.montant) || 0), 0));
  const reste = arrondir(solde - total);
  const trop = !depot && reste < -0.005;
  const enCredit = trop && excedentEnCredit; // l'excédent ira au crédit du client
  const depasse = trop && !excedentEnCredit;

  function modifier(cle, champs) {
    setLignes((ls) => ls.map((l) => {
      if (l.cle !== cle) return l;
      const suite = { ...l, ...champs };
      // Le mode choisi suggère son compte (comptant → caisse), sans écraser un compte choisi à la main
      if (champs.modePaiement && l.compteTresorerieId === compteSuggere(comptesTresorerie, l.modePaiement)) {
        suite.compteTresorerieId = compteSuggere(comptesTresorerie, champs.modePaiement);
      }
      return suite;
    }));
  }

  async function confirmer() {
    if (lignes.some((l) => !l.compteTresorerieId)) { setErreur("Aucun compte de trésorerie disponible."); return; }
    if (lignes.some((l) => !(Number(l.montant) > 0)) && (depot || solde > 0)) { setErreur("Entre le montant de chaque paiement."); return; }
    if (depasse) { setErreur(`Le total dépasse le solde de ${argent(solde)}.`); return; }
    setErreur("");
    setEnCours(true);
    const erreurRes = await onConfirmer(lignes.map(({ cle, ...l }) => ({ ...l, montant: Number(l.montant) || 0 })));
    setEnCours(false);
    if (erreurRes) setErreur(erreurRes);
  }

  return (
    <div style={{ background: "var(--bg)", borderRadius: 8, padding: 10, marginTop: 8, display: "flex", flexDirection: "column", gap: 8 }}>
      {lignes.map((l, i) => (
        <div key={l.cle} style={{ display: "flex", flexDirection: "column", gap: 6, paddingTop: i > 0 ? 8 : 0, borderTop: i > 0 ? "1px dashed var(--border)" : "none" }}>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <input
              type="number" inputMode="decimal" min={0} step="0.01" placeholder="Montant" value={l.montant}
              onChange={(e) => modifier(l.cle, { montant: e.target.value })}
              style={{ ...champStyle, width: 110, fontWeight: 700 }}
            />
            <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>$</span>
            <input
              placeholder="Réf. / no de chèque (opt.)" value={l.reference}
              onChange={(e) => modifier(l.cle, { reference: e.target.value })}
              style={{ ...champStyle, flex: 1, minWidth: 0 }}
            />
            {lignes.length > 1 && (
              <button
                onClick={() => setLignes((ls) => ls.filter((x) => x.cle !== l.cle))} aria-label="Retirer ce paiement"
                style={{ background: "none", border: "none", color: "var(--danger)", fontSize: 15, cursor: "pointer", padding: "0 2px" }}
              >
                ✕
              </button>
            )}
          </div>
          <SelecteurCompteMode
            comptes={comptesTresorerie}
            compteTresorerieId={l.compteTresorerieId} setCompteTresorerieId={(id) => modifier(l.cle, { compteTresorerieId: id })}
            modePaiement={l.modePaiement} setModePaiement={(m) => modifier(l.cle, { modePaiement: m })}
          />
        </div>
      ))}
      <button
        onClick={() => setLignes((ls) => [...ls, nouvelleLigne(depot ? 0 : reste, "CHEQUE")])}
        style={{ alignSelf: "flex-start", background: "none", border: "none", color: "var(--accent)", fontSize: 12, fontWeight: 700, cursor: "pointer", padding: 0 }}
      >
        + Ajouter un autre mode de paiement
      </button>
      {depot ? (
        <div style={{ fontSize: 12, display: "flex", justifyContent: "space-between", gap: 8, paddingTop: 6, borderTop: "1px solid var(--border)" }}>
          <span style={{ color: "var(--text-muted)" }}>Solde estimé : {argent(solde)}</span>
          <span style={{ fontWeight: 700, color: "var(--accent)" }}>
            {reste >= 0 ? `Solde après ce dépôt : ${argent(reste)}` : `Dépasse l'estimé de ${argent((-reste))}`}
          </span>
        </div>
      ) : (
      <div style={{ fontSize: 12, display: "flex", justifyContent: "space-between", gap: 8, paddingTop: 6, borderTop: "1px solid var(--border)" }}>
        <span style={{ color: "var(--text-muted)" }}>{factures > 1 ? `Solde des ${factures} factures` : "Solde de la facture"} : {argent(solde)}</span>
        <span style={{ fontWeight: 700, color: depasse ? "var(--danger)" : reste > 0.005 ? "var(--accent)" : "var(--success)" }}>
          {depasse ? `${argent((-reste))} de trop` : enCredit ? `${argent((-reste))} en crédit` : reste > 0.005 ? `Reste à payer : ${argent(reste)}` : factures > 1 ? "Payées au complet" : "Payée au complet"}
        </span>
      </div>
      )}
      {!depot && reste > 0.005 && !depasse && (
        <p style={{ fontSize: 11.5, color: "var(--text-muted)", margin: 0 }}>
          {factures > 1 ? `Les plus anciennes seront payées d'abord. Il restera ${argent(reste)} à encaisser plus tard.` : `La facture restera impayée avec un solde de ${argent(reste)}, à encaisser plus tard.`}
        </p>
      )}
      {enCredit && (
        <p style={{ fontSize: 11.5, color: "var(--success)", margin: 0 }}>
          🎟️ {factures > 1 ? "Les factures seront payées" : "La facture sera payée"} au complet ; l'excédent de {argent((-reste))} sera gardé en crédit au client, pour une prochaine facture ou un remboursement.
        </p>
      )}
      {erreur && <p style={{ color: "var(--danger)", fontSize: 11.5, margin: 0 }}>{erreur}</p>}
      <div style={{ display: "flex", gap: 6 }}>
        <button onClick={confirmer} disabled={enCours || depasse} className="bouton-3d" style={{ flex: 1, padding: 8, borderRadius: 6, fontSize: 12, fontWeight: 700 }}>
          {enCours ? "…" : depot ? `✓ Encaisser le dépôt de ${argent(total)}` : enCredit ? `✓ Encaisser ${argent(total)} (${argent((-reste))} en crédit)` : `✓ Encaisser ${argent(total)}`}
        </button>
        <button onClick={onAnnuler} style={{ flex: 1, padding: 8, borderRadius: 6, fontSize: 12, background: "none", border: "1px solid var(--border)", color: "var(--text-muted)", cursor: "pointer" }}>
          Annuler
        </button>
      </div>
    </div>
  );
}

const champStyle = {
  padding: "8px 9px", borderRadius: 6, border: "1px solid var(--border)",
  background: "var(--surface)", color: "var(--text)", fontSize: 12.5, boxSizing: "border-box",
};
