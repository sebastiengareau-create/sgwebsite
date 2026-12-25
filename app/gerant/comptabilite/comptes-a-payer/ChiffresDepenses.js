"use client";

// Les quatre cartes des Comptes à payer : ce qui est dû, ce qui est en retard,
// ce qui vient d'ici 7 jours et ce qui a été payé ce mois-ci, à côté des cinq
// mois d'avant (resumeComptesAPayer, lib/comptesAPayerVisuel.js).

import { argent } from "@/lib/format";
import { pluriel } from "@/lib/bonsVisuel";
import { libelleMois } from "@/lib/regroupementDates";
import { PAYEE, TRANCHES_ECHEANCE, trancheDepense } from "@/lib/comptesAPayerVisuel";
import CarteBarres from "../../../components/CarteBarres";

const VIDE = [{ cle: "vide", total: 0 }];
const NOM_MOIS = new Intl.DateTimeFormat("fr-CA", { month: "long", timeZone: "UTC" });
// « 2026-12 » moins n mois
const moisAvant = (cle, n) => { const [an, mois] = cle.split("-").map(Number); return new Date(Date.UTC(an, mois - 1 - n, 15)).toISOString().slice(0, 7); };

// cartes : les factures impayées, la plus urgente d'abord ; moisPayes :
// moisDePaiement ; moisCourant : « 2026-12 » ; choix : TOUT, RETARD, SEMAINE,
// PAYEES ou null ; onChoix : filtre la liste, ou ouvre les payées
export default function ChiffresDepenses({ cartes, resume: r, moisPayes, moisCourant, maintenant, choix, onChoix }) {
  const barres = (liste) => (liste.length ? liste.slice(0, 10).map((d) => ({ cle: d.id, total: d.montant, couleur: TRANCHES_ECHEANCE[trancheDepense(d, maintenant)].couleur, titre: `${d.fournisseur.nom} : ${argent(d.montant, 0)}` })) : VIDE);
  const carte = (cle, liste) => ({ barres: barres(liste), actif: choix === cle, onClick: () => onChoix(cle) });
  const de = (t) => cartes.filter((d) => trancheDepense(d, maintenant) === t);
  const { RETARD: retard, SEMAINE: semaine } = r.tranches;
  const paye = new Map(moisPayes.map((m) => [m.cle, m]));
  const mois = Array.from({ length: 6 }, (_, i) => moisAvant(moisCourant, 5 - i));
  const courant = paye.get(moisCourant) || { nombre: 0, total: 0 };
  return (
    <div className="factures-cartes">
      <div className="grille">
        <CarteBarres icone="banque" teinte="var(--marque)" titre="À payer" valeur={argent(r.total, 0)} aide="Voir la liste de toutes les factures à payer"
          note={r.n ? pluriel(r.n, "facture") : "rien à payer"} {...carte("TOUT", cartes)} />
        <CarteBarres icone="cloche" teinte={TRANCHES_ECHEANCE.RETARD.couleur} titre="En retard" valeur={argent(retard.total, 0)} aide="Voir la liste des factures dont l'échéance est passée"
          note={retard.n ? <b style={{ color: "var(--danger)" }}>{pluriel(retard.n, "facture")}</b> : "aucune facture"} {...carte("RETARD", de("RETARD"))} />
        <CarteBarres icone="horloge" teinte={TRANCHES_ECHEANCE.SEMAINE.couleur} titre="D'ici 7 jours" valeur={argent(semaine.total, 0)} aide="Voir la liste des factures dues d'ici 7 jours"
          note={semaine.n ? pluriel(semaine.n, "facture") : "aucune facture"} {...carte("SEMAINE", de("SEMAINE"))} />
        <CarteBarres icone="crochet" teinte={PAYEE.couleur} titre={`Payé en ${NOM_MOIS.format(new Date(`${moisCourant}-15`))}`} valeur={argent(courant.total, 0)} aide="Voir les factures payées, mois par mois"
          note={courant.nombre ? pluriel(courant.nombre, "facture") : "aucune facture"} actif={choix === "PAYEES"} onClick={() => onChoix("PAYEES")}
          barres={mois.map((cle) => ({ cle, total: paye.get(cle)?.total || 0, couleur: cle === moisCourant ? PAYEE.couleur : `color-mix(in srgb, ${PAYEE.couleur} 38%, var(--surface))`, titre: `${libelleMois(cle)} : ${argent(paye.get(cle)?.total || 0, 0)}` }))} />
      </div>
    </div>
  );
}
