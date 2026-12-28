"use client";

// Sous les montants d'un bon facturé (PanneauBon.js) : les paiements reçus, ce
// qui reste dû, et de quoi l'encaisser ; dépôts et crédit à appliquer, retour à
// rembourser, page de paiement en ligne.

import { dateCourteQuebec } from "@/lib/regroupementDates";
import { argent } from "@/lib/format";
import { LABEL_MODE_PAIEMENT } from "@/lib/modesPaiement";
import FormulaireEncaissement from "../components/FormulaireEncaissement";
import ReglementRetour from "../components/ReglementRetour";
import SectionDepots from "../components/SectionDepots";
import { Icone } from "../components/StyleSection";
import LienPaiementFacture from "./LienPaiementFacture";

export default function SuiteFacture({ bon, actions, droits, encaisse, setEncaisse, nomEntreprise, comptesTresorerie, creditClient, paiementEnLigne }) {
  const f = bon.facture;
  const { enCours } = actions;
  const impayee = f.statut === "IMPAYEE";
  const solde = impayee ? Math.max(0, f.totalAvecTaxes - f.montantPaye) : 0;
  // Facture négative (retour de pièce, lib/retours.js) : à remettre au client
  const aRemettre = impayee && f.totalAvecTaxes < -0.005 ? Math.round((f.montantPaye - f.totalAvecTaxes) * 100) / 100 : 0;
  // Bon interne sur un véhicule à vendre : payée d'office par le coûtant
  const parCoutant = f.modePaiement === "COUTANT_VEHICULE";
  const depots = (bon.depots || []).filter((d) => !d.paiementFacture);
  const credit = Math.min(creditClient, solde);
  const tropPayes = f.creditsTropPaye || [];
  const retirer = (nom, action) => droits.modifier && <button type="button" className="bon-outil" onClick={action} disabled={!!enCours} aria-label={nom} title={nom}>✕</button>;
  const mode = (p) => `${LABEL_MODE_PAIEMENT[p.modePaiement] || "Paiement"}${p.compteTresorerie ? ` · ${p.compteTresorerie.nom}` : ""}${p.reference ? ` · réf. ${p.reference}` : ""}`;

  return (
    <div className="bon-suite">
      {parCoutant && <p className="bon-note">{LABEL_MODE_PAIEMENT.COUTANT_VEHICULE}</p>}
      {(f.paiements.length > 0 || tropPayes.length > 0) && (
        <div className="paiements">
          <h3>Paiements reçus</h3>
          {f.paiements.map((p) => (
            <div key={p.id}><span>{p.depot ? `Dépôt du ${dateCourteQuebec(p.depot.datePaiement)}` : dateCourteQuebec(p.datePaiement)}<small>{mode(p)}</small></span><b>{argent(-p.montant)}</b>{retirer("Retirer ce paiement", () => actions.retirerPaiement(p))}</div>
          ))}
          {tropPayes.map((c) => <div key={c.id}><span>Excédent gardé en crédit au client<small>{mode(c)}</small></span><b>{argent(c.montant)}</b>{retirer("Retirer ce crédit", () => actions.retirerTropPaye(c))}</div>)}
        </div>
      )}
      {impayee && !aRemettre && <p className="solde"><span>Solde à payer</span><b>{argent(solde)}</b></p>}
      {f.statut === "PAYEE" && !parCoutant && <p className="solde payee"><span>Payée au complet</span><Icone nom="crochet" taille={19} /></p>}
      {depots.length > 0 && !parCoutant && (
        <div className="offre">
          <SectionDepots depots={depots} peutModifier={droits.modifier} />
          {droits.modifier && solde > 0.005 && <button type="button" className="bon-bouton" onClick={actions.appliquerDepots} disabled={!!enCours}>Appliquer à la facture</button>}
        </div>
      )}
      {credit > 0.005 && !parCoutant && (
        <div className="offre">
          <p><span>Crédit du client disponible</span><b>{argent(creditClient)}</b></p>
          {droits.modifier && <button type="button" className="bon-bouton" onClick={actions.appliquerCredit} disabled={!!enCours}>Appliquer {argent(credit)} sur la facture</button>}
        </div>
      )}
      {aRemettre > 0 && <ReglementRetour montant={aRemettre} comptesTresorerie={comptesTresorerie} onRegler={actions.reglerRetour} peutModifier={droits.modifier} />}
      {droits.modifier && impayee && encaisse && (
        <FormulaireEncaissement comptesTresorerie={comptesTresorerie} solde={solde} excedentEnCredit onAnnuler={() => setEncaisse(false)}
          onConfirmer={async (paiements) => { const erreur = await actions.encaisser(paiements); if (!erreur) setEncaisse(false); return erreur; }} />
      )}
      {droits.modifier && paiementEnLigne && solde > 0.005 && !encaisse && <LienPaiementFacture bon={bon} nomEntreprise={nomEntreprise} />}
    </div>
  );
}
