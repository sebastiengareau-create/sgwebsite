"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import FormulaireEncaissement from "./FormulaireEncaissement";
import { LABEL_MODE_PAIEMENT } from "@/lib/modesPaiement";
import { argent } from "@/lib/format";
import { dateCourteQuebec } from "@/lib/regroupementDates";

const arrondir = (n) => Math.round(n * 100) / 100;

// Dépôts reçus avant la facture, sur un bon de commande (lib/depots.js) :
// liste, solde estimé après dépôts, et de quoi en encaisser un (mêmes lignes
// de paiement qu'une facture). Dans le panneau du bon (app/bons/PanneauBon.js
// et SuiteFacture.js).
// cible : { bonId } ; totalEstime : total taxes incluses (null : pas de solde
// affiché ; sinon les dépôts sont montrés en moins, jusqu'au reste à payer) ; encaisse : le formulaire d'un nouveau dépôt est ouvert ; onFini :
// dépôt encaissé, ou abandonné
export default function SectionDepots({ depots = [], totalEstime = null, comptesTresorerie = [], cible, peutModifier = true, encaisse = false, onFini }) {
  const router = useRouter();
  const [erreur, setErreur] = useState("");
  const [avertissement, setAvertissement] = useState("");
  const [enCours, setEnCours] = useState(false);

  const totalDepots = arrondir(depots.reduce((s, d) => s + d.montant, 0));
  const solde = totalEstime == null ? null : arrondir(totalEstime - totalDepots);

  async function encaisser(paiements) {
    setAvertissement("");
    const res = await fetch("/api/depots", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...cible, paiements }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return data.erreur || "Erreur.";
    if (data.avertissementComptable) setAvertissement(`Dépôt enregistré, mais aucune écriture comptable créée : ${data.avertissementComptable}.`);
    onFini();
    router.refresh();
    return null;
  }

  // Excédent d'un dépôt sur sa facture : passé au crédit du client au lieu
  // d'être remboursé (lib/creditClient.js)
  async function crediter(d, reste) {
    if (!window.confirm(`Garder l'excédent de ${argent(reste)} en crédit au client, pour une prochaine facture ?`)) return;
    setErreur("");
    setAvertissement("");
    setEnCours(true);
    const res = await fetch(`/api/depots/${d.id}/crediter`, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setEnCours(false);
    if (!res.ok) { setErreur(data.erreur || "Erreur."); return; }
    if (data.avertissementComptable) setAvertissement(`Crédit enregistré, mais aucune écriture comptable créée : ${data.avertissementComptable}.`);
    router.refresh();
  }

  async function retirer(d) {
    if (!window.confirm(`Retirer le dépôt de ${argent(d.montant)} ? Son écriture comptable sera supprimée (dépôt entré par erreur, ou remboursé au client).`)) return;
    setErreur("");
    setEnCours(true);
    const res = await fetch(`/api/depots/${d.id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    setEnCours(false);
    if (!res.ok) { setErreur(data.erreur || "Erreur."); return; }
    router.refresh();
  }

  if (!depots.length && !encaisse && !erreur && !avertissement) return null;

  return (
    <div className="bon-depots">
      {depots.length > 0 && (
        <div className="paiements">
          <h3>Dépôts reçus</h3>
          {depots.map((d) => {
            const applique = d.paiementFacture != null;
            const auCredit = d.creditClient?.montant ?? 0;
            const reste = applique ? arrondir(d.montant - d.paiementFacture.montant - auCredit) : 0;
            return (
              <div key={d.id}>
                <span>
                  {dateCourteQuebec(d.datePaiement)}
                  <small>{LABEL_MODE_PAIEMENT[d.modePaiement] || "Paiement"}{d.compteTresorerie ? ` · ${d.compteTresorerie.nom}` : ""}{d.reference ? ` · réf. ${d.reference}` : ""}</small>
                  {applique && <small className="ok">Appliqué à la facture</small>}
                  {auCredit > 0.005 && <small className="ok">{argent(auCredit)} au crédit du client</small>}
                  {reste > 0.005 && <small className="manque">{argent(reste)} à rembourser{peutModifier && <> <button type="button" className="bon-lien" onClick={() => crediter(d, reste)} disabled={enCours}>Garder en crédit</button></>}</small>}
                </span>
                <b>{argent(solde == null ? d.montant : -d.montant)}</b>
                {peutModifier && !applique && !auCredit && <button type="button" className="bon-outil" onClick={() => retirer(d)} disabled={enCours} aria-label="Retirer ce dépôt" title="Retirer ce dépôt">✕</button>}
              </div>
            );
          })}
        </div>
      )}
      {depots.length > 0 && solde != null && <p className="solde"><span>{solde < 0 ? "À remettre au client" : "Reste à payer"}</span><b>{argent(Math.abs(solde))}</b></p>}
      {peutModifier && encaisse && <FormulaireEncaissement depot comptesTresorerie={comptesTresorerie} solde={Math.max(0, solde ?? 0)} onConfirmer={encaisser} onAnnuler={onFini} />}
      {erreur && <p role="alert" className="bon-erreur">{erreur}</p>}
      {avertissement && <p role="status" className="bon-erreur">{avertissement}</p>}
    </div>
  );
}
