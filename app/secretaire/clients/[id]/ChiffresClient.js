"use client";

// Les quatre chiffres d'un client : ce qu'il doit, ce qu'il a payé et ses
// visites, année par année, et son crédit — ou, sans crédit, en combien de
// temps il paie

import { pluriel } from "@/lib/bonsVisuel";
import { ETATS_CLIENT as ETATS, facturesEnRetard, totalDu, totalEnRetard } from "@/lib/clientsVisuel";
import { dateFacture, joursDepuis } from "@/lib/facturesVisuel";
import { argent } from "@/lib/format";
import { cleJourQuebec } from "@/lib/regroupementDates";
import CarteBarres from "../../../components/CarteBarres";

const VIDE = [{ cle: "vide", total: 0 }];
const ROUGE = ETATS.DOIT.couleur, VERT = ETATS.JOUR.couleur, BLEU = ETATS.ATTENDU.couleur, MAUVE = ETATS.RELANCER.couleur;
const pale = (couleur) => `color-mix(in srgb, ${couleur} 42%, var(--surface))`;
const enRouge = (texte) => <b style={{ color: "var(--danger)" }}>{texte}</b>;

export default function ChiffresClient({ client, c, detail: d, maintenant }) {
  const du = totalDu(c), retard = totalEnRetard(c, maintenant), tard = facturesEnRetard(c, maintenant);
  const an = Number(cleJourQuebec(maintenant).slice(0, 4)), cetteAnnee = d.annees.find((a) => a.an === an)?.total || 0;
  const bons = new Map();
  for (const b of client.bons) bons.set(Number(cleJourQuebec(b.creeLe).slice(0, 4)), (bons.get(Number(cleJourQuebec(b.creeLe).slice(0, 4))) || 0) + 1);
  const premier = Math.max(an - 7, Math.min(an, ...bons.keys()));
  const parAn = Array.from({ length: an - premier + 1 }, (_, i) => premier + i);
  let solde = 0;
  const soldes = [...client.credits].reverse().map((m) => ({ cle: m.id, total: (solde = Math.round((solde + m.montant) * 100) / 100), titre: `${dateFacture(m.date, maintenant)} : ${argent(solde)}` })).slice(-8);
  const delais = client.credits.length ? [] : client.bons.filter((b) => b.facture?.statut === "PAYEE" && b.facture.datePaiement && b.facture.totalAvecTaxes > 0).slice(0, 8).reverse()
    .map((b) => ({ cle: b.id, total: joursDepuis(b.facture.dateEmission, b.facture.datePaiement), titre: `Bon ${b.numero} : ${pluriel(joursDepuis(b.facture.dateEmission, b.facture.datePaiement), "jour")}` }));
  const teinter = (barres, couleur) => (barres.length ? barres.map((b, i) => ({ ...b, couleur: i === barres.length - 1 ? couleur : pale(couleur) })) : VIDE);
  return (
    <div className="factures-cartes">
      <div className="grille">
        <CarteBarres icone="banque" teinte={du > 0 ? ROUGE : VERT} titre="À recevoir" valeur={argent(du)} note={retard > 0 ? enRouge(retard < du - 0.005 ? `${argent(retard)} en retard` : "en retard") : du > 0 ? pluriel(c.du.length, "facture") : "tout est payé"} aide="Une barre par facture impayée"
          barres={du > 0 ? c.du.slice(0, 10).map((f) => ({ cle: f.id, total: f.solde, couleur: tard.includes(f) ? ROUGE : pale(ROUGE), titre: `Facture ${f.numero} : ${argent(f.solde)}` })) : VIDE} />
        <CarteBarres icone="tendance" teinte={VERT} titre={`Payé en ${an}`} valeur={argent(cetteAnnee, 0)} note={d.total > 0 ? `${argent(d.total, 0)} depuis ${d.depuis}` : "aucun paiement encore"} aide="Payé, année par année"
          barres={teinter(d.annees.map((a) => ({ cle: a.an, total: a.total, titre: `${a.an} : ${argent(a.total, 0)}` })), VERT)} />
        <CarteBarres icone="outils" teinte={BLEU} titre="Bons de travail" valeur={String(client.bons.length)} note={d.rythme ? `une visite ${d.rythme}` : `${pluriel(client.vehicules.length, "véhicule")} au dossier`} aide="Ses bons, année par année"
          barres={client.bons.length ? teinter(parAn.map((a) => ({ cle: a, total: bons.get(a) || 0, titre: `${a} : ${pluriel(bons.get(a) || 0, "bon")}` })), BLEU) : VIDE} />
        {client.credits.length
          ? <CarteBarres icone="cadeau" teinte={MAUVE} titre="Crédit" valeur={argent(d.credit)} note={d.credit > 0.005 ? "à appliquer ou à rembourser" : "aucun crédit disponible"} aide="Son crédit, d'un mouvement à l'autre" barres={teinter(soldes, MAUVE)} />
          : <CarteBarres icone="horloge" teinte={MAUVE} titre="Paie d'habitude" valeur={d.paie === null ? "—" : d.paie < 1 ? "Le jour même" : `En ${pluriel(d.paie, "jour")}`} note={d.paie === null ? "pas encore assez de factures" : "après la facture"} aide="Jours avant le paiement, une facture à la fois" barres={teinter(delais, MAUVE)} />}
      </div>
    </div>
  );
}
