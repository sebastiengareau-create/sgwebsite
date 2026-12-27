// Visuel de « Rentabilité par période » (module Productivité,
// /gerant/rapports/rentabilite), sans base de données : les totaux de
// l'équipe, le niveau de rentabilité, les chronomètres du bandeau, les
// périodes rapides, celle d'avant et d'après, son découpage (jours, semaines
// ou mois) et la phrase. Les chiffres viennent de lib/tableauProductivite.js.
// Client et serveur. Vérifié par npm run test:garage.
//
// Rappel des règles : revenu = heures sur les bons au taux réel de la facture,
// ou au taux client tant que le bon n'est pas facturé ; coût = heures réelles
// (horaire des jours poinçonnés, ou heures entrées dans la journée) × coût
// horaire du garage ; marge = revenu − coût ; rentabilité = marge ÷ revenu.

import { pluriel } from "./bonsVisuel";
import { texteHeures } from "./employesVisuel";
import { argent } from "./format";
import { dateDite, jourComplet, nomCourt, periodeCourte, quantieme } from "./quartsVisuel";
import { decalerCle } from "./regroupementDates";

// Niveaux de rentabilité (marge ÷ revenu). classe : .facture-statut
export const NIVEAUX_RENTABILITE = {
  BON: { libelle: "Rentable", couleur: "#2f9e57", classe: "payee", icone: "crochet" }, // 20 % et plus
  MOYEN: { libelle: "Juste", couleur: "#d08a1c", classe: "attente", icone: "balance" }, // de 0 à 20 %
  PERTE: { libelle: "À perte", couleur: "#d64545", classe: "retard", icone: "alerte" }, // sous 0 %
  AUCUN: { libelle: "Sans revenu", couleur: "#7b8494", classe: "annulee", icone: "horloge" },
};
export const niveauRentabilite = (taux) => (taux === null || taux === undefined ? "AUCUN" : taux >= 20 ? "BON" : taux >= 0 ? "MOYEN" : "PERTE");
export const tauxMarge = (marge, revenu) => (revenu > 0 ? (marge / revenu) * 100 : null);

const r2 = (n) => Math.round(n * 100) / 100;
const majuscule = (texte) => texte.charAt(0).toUpperCase() + texte.slice(1);

// Totaux de l'équipe, au dollar : à l'écran, revenu moins coût donne la marge.
// donnees : [{ employe, revenuGenere, coutReel, marge,
// heuresPayees, heuresFacturables, heuresEstimees, heuresInternes, coutInternes }]
export function resumeRentabilite(donnees) {
  const somme = (cle) => donnees.reduce((s, d) => s + (d[cle] || 0), 0);
  const revenu = Math.round(somme("revenuGenere"));
  const cout = Math.round(somme("coutReel"));
  const marge = revenu - cout;
  const heuresPayees = somme("heuresPayees");
  const heuresFacturables = somme("heuresFacturables");
  const taux = tauxMarge(marge, revenu);
  return {
    n: donnees.length, revenu, cout, marge, taux, niveau: niveauRentabilite(taux),
    heuresPayees, heuresFacturables, heuresInternes: somme("heuresInternes"), heuresEstimees: somme("heuresEstimees"),
    coutInternes: r2(somme("coutInternes")),
    rentables: donnees.filter((d) => d.marge >= 0).length,
  };
}

// tri : un des quatre chiffres (REVENU, COUT, MARGE, TAUX) ; la plus grande
// marge d'abord sinon
const VALEUR = { REVENU: (d) => d.revenuGenere, COUT: (d) => d.coutReel, MARGE: (d) => d.marge, TAUX: (d) => tauxMarge(d.marge, d.revenuGenere) ?? -Infinity };
export const ordonnerRentabilite = (donnees, tri = null) => [...donnees].sort((a, b) => VALEUR[tri || "MARGE"](b) - VALEUR[tri || "MARGE"](a));

// Les chronomètres du bandeau : ce qu'il reste de chaque dollar de revenu une
// fois son temps payé. À perte, l'aiguille recule, en rouge (jusqu'à −50 %)
export function montresPeriode(donnees, max = 5) {
  return donnees.slice(0, max).map((d) => {
    const taux = tauxMarge(d.marge, d.revenuGenere), n = NIVEAUX_RENTABILITE[niveauRentabilite(taux)], pct = Math.max(-50, taux ?? 0);
    return {
      id: d.employe.id, nom: nomCourt(d.employe.nom), pct, arcs: Math.abs(pct) > 0.4 ? [{ de: Math.min(0, pct), a: Math.max(0, pct), couleur: n.couleur }] : [],
      texte: taux === null ? "—" : `${Math.round(taux)}\u00a0%`.replace("-", "−"), sous: n.libelle, ton: niveauRentabilite(taux),
      titre: `${d.employe.nom} : ${texteHeures(d.heuresFacturables)} sur les bons, ${texteHeures(d.heuresPayees)} payées`,
    };
  });
}

// Dates "YYYY-MM-DD" ancrées à midi UTC : jamais de recul d'un jour
const jour = (s) => new Date(`${s}T12:00:00Z`);
const versStr = (d) => d.toISOString().slice(0, 10);
const debutMois = (s, n = 0) => versStr(new Date(Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1 + n, 1, 12)));
const lundiDe = (s) => decalerCle(s, -((jour(s).getUTCDay() + 6) % 7));
const nbJours = (a, b) => Math.round((jour(b) - jour(a)) / 86400000) + 1;

// Périodes rapides, pour aujourd'hui ("YYYY-MM-DD", au Québec) :
// [{ cle, libelle, debut, fin }]
export function periodesRapides(aujourdhui) {
  const mois = debutMois(aujourdhui), passe = debutMois(aujourdhui, -1);
  return [
    { cle: "semaine", libelle: "Cette semaine", debut: lundiDe(aujourdhui), fin: aujourdhui },
    { cle: "mois", libelle: "Ce mois-ci", debut: mois, fin: aujourdhui },
    { cle: "mois-passe", libelle: "Le mois passé", debut: passe, fin: decalerCle(mois, -1) },
    { cle: "trimestre", libelle: "Ce trimestre", debut: debutMois(aujourdhui, -((Number(aujourdhui.slice(5, 7)) - 1) % 3)), fin: aujourdhui },
    { cle: "annee", libelle: "Cette année", debut: `${aujourdhui.slice(0, 4)}-01-01`, fin: aujourdhui },
  ];
}

// La période d'avant (sens −1) ou d'après (1), de la même sorte : un mois, une
// année, une semaine, ou autant de jours. null : elle n'est pas commencée
export function periodeVoisine({ debut, fin }, sens, aujourdhui) {
  const jusque = (a, b) => (a > aujourdhui ? null : { debut: a, fin: b > aujourdhui ? aujourdhui : b }), finit = (b) => fin === b || (fin === aujourdhui && b > aujourdhui);
  if (debut === debutMois(debut) && finit(decalerCle(debutMois(debut, 1), -1))) return jusque(debutMois(debut, sens), decalerCle(debutMois(debut, sens + 1), -1));
  const an = Number(debut.slice(0, 4)) + sens;
  if (debut.endsWith("-01-01") && finit(`${debut.slice(0, 4)}-12-31`)) return jusque(`${an}-01-01`, `${an}-12-31`);
  if (debut === debutMois(debut) && Number(debut.slice(5, 7)) % 3 === 1 && finit(decalerCle(debutMois(debut, 3), -1))) return jusque(debutMois(debut, 3 * sens), decalerCle(debutMois(debut, 3 * sens + 3), -1));
  if (debut === lundiDe(debut) && finit(decalerCle(debut, 6))) return jusque(decalerCle(debut, 7 * sens), decalerCle(debut, 7 * sens + 6));
  const n = nbJours(debut, fin);
  return jusque(decalerCle(debut, n * sens), decalerCle(fin, n * sens));
}

// « 1er au 12 janvier », avec l'année si ce n'est pas celle-ci
export const periodeDite = ({ debut, fin }, aujourdhui) => `${debut.slice(5) === "01-01" && fin.slice(5) === "12-31" ? "Toute l'année" : periodeCourte({ debut, fin })}${fin.slice(0, 4) === aujourdhui.slice(0, 4) ? "" : `\u00a0${fin.slice(0, 4)}`}`;

// La période en morceaux : des jours (deux semaines ou moins), des semaines
// (jusqu'à trois mois), sinon des mois. → [{ cle, genre, debut, fin, nom }]
const MOIS = new Intl.DateTimeFormat("fr-CA", { timeZone: "UTC", month: "long" });
export function tranchesPeriode(debut, fin) {
  const n = nbJours(debut, fin), genre = n <= 16 ? "JOUR" : n <= 100 ? "SEMAINE" : "MOIS", tranches = [];
  for (let a = debut; a <= fin;) {
    const naturel = genre === "JOUR" ? a : genre === "SEMAINE" ? decalerCle(lundiDe(a), 6) : decalerCle(debutMois(a, 1), -1), b = naturel < fin ? naturel : fin;
    tranches.push({ cle: a, genre, debut: a, fin: b, nom: genre === "JOUR" ? majuscule(jourComplet(a)) : genre === "SEMAINE" ? majuscule(periodeCourte({ debut: a, fin: b }, true)) : `${majuscule(MOIS.format(jour(a)))}${debut.slice(0, 4) === fin.slice(0, 4) ? "" : ` ${a.slice(0, 4)}`}` });
    a = decalerCle(b, 1);
  }
  return tranches;
}

// La phrase de l'en-tête : des bouts de texte, et des { montant } que l'œil
// peut cacher
export function phraseRentabilite({ debut, fin, resume: r, aujourdhui }) {
  const an = fin.slice(0, 4) === aujourdhui.slice(0, 4) ? "" : ` ${fin.slice(0, 4)}`, periode = debut === fin ? `${majuscule(jourComplet(debut))}${an}` : `Du ${debut.slice(0, 7) === fin.slice(0, 7) ? quantieme(debut) : dateDite(debut)}${debut.slice(0, 4) === fin.slice(0, 4) ? "" : ` ${debut.slice(0, 4)}`} au ${dateDite(fin)}${an}`;
  if (!r.n) return [`${periode} : aucune heure poinçonnée sur un bon.`];
  return [
    `${periode} : ${pluriel(r.n, "personne")} sur les bons, `, { montant: argent(r.revenu, 0) }, " de revenu pour ", { montant: argent(r.cout, 0) }, " de temps payé. ",
    r.marge >= 0 ? "Il reste " : "Il manque ", { montant: argent(Math.abs(r.marge), 0) }, r.taux !== null && r.marge >= 0 ? `, soit ${Math.round(r.taux)}\u00a0% du revenu.` : ".",
  ];
}
