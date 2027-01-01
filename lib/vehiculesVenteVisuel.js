// Véhicules à vendre (/secretaire/inventaire/vehicules) : où chacun en est,
// ses chiffres, les pancartes du bandeau et la phrase. Calculs et textes
// seulement, vérifiés par npm run test:garage. Comptabilité et ventes :
// lib/vehiculesAVendre.js.
import { noms, pluriel } from "./bonsVisuel";
import { dateFacture } from "./facturesVisuel";
import { argent, nombre } from "./format";
import { cleJourQuebec, cleMoisQuebec } from "./regroupementDates";

// Passé ce nombre de jours, un véhicule dort : son prix est à revoir
export const JOURS_DORT = 180;

export const ETATS_VENTE = {
  SANS_PRIX: { nom: "Prix à mettre", couleur: "#c0392b", classe: "retard", icone: "alerte" },
  PREPARER: { nom: "En préparation", couleur: "#d98b1c", classe: "attente", icone: "outils" },
  A_VENDRE: { nom: "À vendre", couleur: "#2563a8", classe: "retour", icone: "vehicule" },
  A_ENCAISSER: { nom: "À encaisser", couleur: "#c0392b", classe: "retard", icone: "alerte" },
  VENDU: { nom: "Vendu", couleur: "#2f8f4f", classe: "payee", icone: "crochet" },
};

// v : { prixDemande, coutant, bonsOuverts, vente: { statut, prixVente, coutantVehicule, … } | null }
export const etatVente = (v) => (v.vente ? (v.vente.statut === "PAYEE" ? "VENDU" : "A_ENCAISSER") : v.bonsOuverts ? "PREPARER" : v.prixDemande > 0 ? "A_VENDRE" : "SANS_PRIX");

export const prixDe = (v) => (v.vente ? v.vente.prixVente : v.prixDemande || 0);
export const coutantDe = (v) => (v.vente ? v.vente.coutantVehicule : v.coutant);
// Rien tant qu'il n'y a pas de prix
export const profitDe = (v) => (prixDe(v) > 0 ? Math.round((prixDe(v) - coutantDe(v)) * 100) / 100 : null);
export const margeDe = (v) => (prixDe(v) > 0 ? Math.round((profitDe(v) / prixDe(v)) * 100) : null);

const numeroJour = (d) => Date.parse(`${cleJourQuebec(new Date(d))}T00:00:00Z`) / 86400000;
// De l'achat à aujourd'hui, ou à la vente ; sans date d'achat, depuis sa fiche
export const joursEnStock = (v, maintenant = new Date()) => Math.max(0, numeroJour(v.vente ? v.vente.dateEmission : maintenant) - numeroJour(v.dateAchat || v.creeLe));
export const dort = (v, maintenant) => !v.vente && joursEnStock(v, maintenant) > JOURS_DORT;
// « aujourd'hui », « 12 jours », « 5 mois », « 2 ans »
export function texteDuree(jours) {
  if (jours < 1) return "aujourd'hui";
  if (jours < 61) return pluriel(jours, "jour");
  const mois = Math.round(jours / 30.4);
  return mois < 24 ? `${mois} mois` : `${Math.floor(mois / 12)} ans`;
}

// En stock : le plus longtemps là d'abord ; vendus : à encaisser, puis les plus récents
export function ordonnerVehicules(liste) {
  const jour = (v) => +new Date(v.dateAchat || v.creeLe);
  return [...liste].sort((a, b) => (!!a.vente - !!b.vente) || (a.vente
    ? (etatVente(b) === "A_ENCAISSER") - (etatVente(a) === "A_ENCAISSER") || new Date(b.vente.dateEmission) - new Date(a.vente.dateEmission)
    : jour(a) - jour(b)));
}

export const nomCourt = (v) => [v.vehicule.annee, v.vehicule.marque, v.vehicule.modele].filter(Boolean).join(" ") || `Véhicule ${v.numero}`;

// La pancarte sur le pare-brise. Prêts à vendre d'abord, avec leur prix
export const pancartes = (vehicules) => [...vehicules].filter((v) => !v.vente).sort((a, b) => (etatVente(b) === "A_VENDRE") - (etatVente(a) === "A_VENDRE"));
// « 124 900 $ » : les cents seulement s'il y en a
export const montantRond = (n) => argent(n).replace(",00", "");
export const prixPancarte = (v) => (v.vente ? "Vendu" : v.prixDemande > 0 ? montantRond(v.prixDemande) : "Prix à mettre");
export const pancarte = (v, maintenant = new Date()) => ({
  entete: v.numero, numero: v.vente ? dateFacture(v.vente.dateEmission, maintenant) : texteDuree(joursEnStock(v, maintenant)), nom: nomCourt(v), detail: v.kilometrage != null ? `${nombre(v.kilometrage, 0)} km` : "",
  pied: [prixPancarte(v), ""],
});

export function phraseVehicules(vehicules, maintenant = new Date()) {
  const stock = vehicules.filter((v) => !v.vente), dus = vehicules.filter((v) => etatVente(v) === "A_ENCAISSER");
  const encaisser = dus.length === 1 ? ` La vente à ${dus[0].vente.client.nom} est à encaisser.` : dus.length ? ` ${dus.length} ventes sont à encaisser.` : "";
  if (!stock.length) return `Aucun véhicule en stock.${encaisser}`;
  const debut = `${pluriel(stock.length, "véhicule")} en stock, ${montantRond(stock.reduce((s, v) => s + v.coutant, 0))} de coûtant.`;
  if (encaisser) return debut + encaisser;
  const sans = stock.filter((v) => etatVente(v) === "SANS_PRIX"), prepare = stock.filter((v) => etatVente(v) === "PREPARER"), dorment = ordonnerVehicules(stock.filter((v) => dort(v, maintenant)));
  if (sans.length) return `${debut} ${sans.length > 2 ? `${sans.length} n'ont` : `${noms(sans.map(nomCourt))} ${sans.length > 1 ? "n'ont" : "n'a"}`} pas encore de prix.`;
  if (dorment.length) return `${debut} ${nomCourt(dorment[0])} est là depuis ${texteDuree(joursEnStock(dorment[0], maintenant))}.`;
  return prepare.length ? `${debut} ${prepare.length > 1 ? `${prepare.length} sont` : `${nomCourt(prepare[0])} est`} en préparation.` : debut;
}

// Les chiffres du haut. ages : le coûtant qui dort, selon depuis quand
export function chiffresVente(vehicules, maintenant = new Date()) {
  const stock = ordonnerVehicules(vehicules.filter((v) => !v.vente)), vendus = vehicules.filter((v) => v.vente);
  const avecPrix = stock.filter((v) => v.prixDemande > 0), somme = (l, f) => Math.round(l.reduce((s, v) => s + f(v), 0) * 100) / 100;
  const enUnAn = vendus.filter((v) => numeroJour(maintenant) - numeroJour(v.vente.dateEmission) <= 365);
  const [a, m] = cleMoisQuebec(maintenant).split("-").map(Number);
  return {
    stock: stock.length, prepare: stock.filter((v) => v.bonsOuverts).length,
    etats: ["A_VENDRE", "PREPARER", "SANS_PRIX"].map((e) => ({ cle: e, total: stock.filter((v) => etatVente(v) === e).length, couleur: ETATS_VENTE[e].couleur, titre: ETATS_VENTE[e].nom })),
    coutant: somme(stock, (v) => v.coutant),
    ages: [[0, 60, "2 mois ou moins", "#2f8f4f"], [61, JOURS_DORT, "De 2 à 6 mois", "#d98b1c"], [JOURS_DORT + 1, Infinity, "Plus de 6 mois", "#c0392b"]]
      .map(([de, a, titre, couleur]) => { const l = stock.filter((v) => { const j = joursEnStock(v, maintenant); return j >= de && j <= a; }); return { cle: titre, total: somme(l, (v) => v.coutant), nb: l.length, couleur, titre: `${titre} : ${argent(somme(l, (v) => v.coutant))}` }; }),
    profit: avecPrix.length ? somme(avecPrix, profitDe) : null, avecPrix: avecPrix.length,
    profits: avecPrix.slice(0, 7).map((v) => ({ cle: v.id, total: Math.abs(profitDe(v)), couleur: profitDe(v) >= 0 ? "#2f8f4f" : "#c0392b", titre: `${nomCourt(v)} : ${argent(profitDe(v))}` })),
    vendus: enUnAn.length, profitAnnee: somme(enUnAn, profitDe),
    mois: Array.from({ length: 6 }, (_, i) => new Date(Date.UTC(a, m - 6 + i, 1)).toISOString().slice(0, 7)).map((cle) => ({ cle, total: vendus.filter((v) => cleMoisQuebec(new Date(v.vente.dateEmission)) === cle).length })),
  };
}

// Sur sa fiche
export function phraseVehicule(v, maintenant = new Date()) {
  const p = profitDe(v), duree = texteDuree(joursEnStock(v, maintenant));
  const mot = p === null ? "" : p < 0 ? `à perte de ${montantRond(-p)}` : `${montantRond(p)} de profit`;
  if (v.vente) return `Vendu à ${v.vente.client.nom} le ${dateFacture(v.vente.dateEmission, maintenant)}, ${mot}.${v.vente.statut === "PAYEE" ? "" : " Reste à encaisser."}`;
  const debut = duree === "aujourd'hui" ? "Arrivé aujourd'hui." : `En stock depuis ${duree}.`;
  if (v.bonsOuverts) return `${debut} ${pluriel(v.bonsOuverts, "bon")} à facturer avant de le vendre.`;
  return p === null ? `${debut} Il n'a pas encore de prix.` : `${debut} Au prix demandé, ${p < 0 ? `il partirait ${mot}` : `il resterait ${mot}`}.`;
}
