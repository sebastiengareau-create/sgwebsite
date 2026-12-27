// Visuel de la journée de « Productivité par employés » (module Productivité,
// /gerant/rapports), sans base de données : les chiffres de chaque employé et
// de l'équipe, où en est chacun, sa journée heure par heure, le travail
// regroupé par bon, les chronomètres du bandeau et la phrase de l'en-tête. Les
// faits viennent de lib/tableauProductivite.js. Client et serveur. Vérifié par
// npm run test:garage.
//
// Rappel des règles :
//   - heures du jour d'un employé : ses heures réelles si le gérant les a
//     entrées (ou s'il a pointé son quart), sinon les heures prévues à l'horaire ;
//   - présent : au moins un poinçon (bon ou tâche interne) ou des heures
//     réelles — un absent ne coûte rien ;
//   - coût : heures du jour × coût horaire ; revenu : heures poinçonnées sur
//     les bons × taux client ; marge = revenu − coût ;
//   - présence : (heures sur les bons + tâches internes) ÷ heures du jour —
//     vert dès 90 %, ambre dès 75 %, rouge en dessous ;
//   - la journée en cours ne compte que jusqu'à maintenant : ce qui reste avant la
//     fermeture (sans le dîner) n'est ni payé, ni « pas poinçonné » ;
//   - un poinçon resté ouvert un autre jour compte jusqu'à la fermeture de ce
//     jour-là, en attendant d'être corrigé.

import { pluriel } from "./bonsVisuel";
import { dinerDuJour, enHeures, heureDecimale, heuresDuJour } from "./calendrierVisuel";
import { fenetreJournee, texteHeures } from "./employesVisuel";
import { jourComplet, nomCourt } from "./quartsVisuel";
import { cleJourQuebec } from "./regroupementDates";
import { dateHeureQuebecVersUTC } from "./temps";

export const COULEURS_RATIO = { BON: "#2f9e57", MOYEN: "#d08a1c", FAIBLE: "#d64545", AUCUN: "#7b8494" };
export const niveauRatio = (ratio) => (ratio == null ? "AUCUN" : ratio >= 90 ? "BON" : ratio >= 75 ? "MOYEN" : "FAIBLE");

const somme = (l) => l.reduce((t, x) => t + x, 0);
const majuscule = (texte) => texte.charAt(0).toUpperCase() + texte.slice(1);
const parNom = (a, b) => a.nom.localeCompare(b.nom, "fr", { sensitivity: "base" });

// ---------- Les chiffres ----------
// Chiffres d'un employé pour la journée.
// m : { entrees, entreesInternes, heuresPoinconnees, heuresInternes, heuresReelles } ;
// reste : les heures à venir aujourd'hui (heuresAVenir). payees : ses heures
// du jour, jusqu'à maintenant
export function statsEmploye(m, { heuresAttendues = 8, coutHoraire = 0, tauxHoraireClient = 0, reste = 0 } = {}) {
  const absent = m.entrees.length === 0 && m.entreesInternes.length === 0 && m.heuresReelles === null;
  const heuresJour = m.heuresReelles ?? heuresAttendues;
  const bons = m.heuresPoinconnees;
  const internes = m.heuresInternes;
  const payees = heuresJour - (m.heuresReelles === null ? Math.max(0, Math.min(reste, heuresJour - bons - internes)) : 0);
  const nonPoinconne = absent ? 0 : Math.max(0, payees - bons - internes);
  const cout = absent ? 0 : payees * coutHoraire;
  const revenu = bons * tauxHoraireClient;
  const ratio = !absent && payees > 0 ? ((bons + internes) / payees) * 100 : null;
  return {
    absent, heuresJour, payees, bons, internes, nonPoinconne, cout, revenu, marge: revenu - cout,
    coutInternes: internes * coutHoraire, ratio, niveau: niveauRatio(ratio), heuresReelles: m.heuresReelles,
  };
}

// Répartition de la journée en pour cent : sur les bons, tâches internes,
// non poinçonné — sur le plus grand de la journée prévue et du temps poinçonné
export const PARTS_JOUR = { BONS: { nom: "Sur les bons", couleur: "#2f8f4f" }, INTERNES: { nom: "Tâches internes", couleur: "#7b8494" }, NON_POINCONNE: { nom: "Pas poinçonné", couleur: "#e0a52c" } };
export function repartitionJour(s) {
  const base = Math.max(s.payees, s.bons + s.internes);
  if (!(base > 0) || s.absent) return [];
  return [
    { cle: "BONS", heures: s.bons, pour: (s.bons / base) * 100 },
    { cle: "INTERNES", heures: s.internes, pour: (s.internes / base) * 100 },
    { cle: "NON_POINCONNE", heures: s.nonPoinconne, pour: (s.nonPoinconne / base) * 100 },
  ].filter((x) => x.heures > 0.005);
}

// Totaux de l'équipe et sa présence : heures sur les bons et internes ÷ heures
// du jour des présents. Au dollar : à l'écran, revenu moins coût donne la marge
export function resumeEquipe(stats) {
  const presents = stats.filter((s) => !s.absent), total = (cle) => somme(presents.map((s) => s[cle]));
  const revenu = Math.round(total("revenu")), cout = Math.round(total("cout")), marge = revenu - cout, payees = total("payees");
  const ratio = payees > 0 ? ((total("bons") + total("internes")) / payees) * 100 : null;
  return {
    presents: presents.length, absents: stats.length - presents.length,
    revenu, cout, marge, margePct: revenu > 0 ? (marge / revenu) * 100 : null, payees,
    bons: total("bons"), internes: total("internes"), nonPoinconne: total("nonPoinconne"), coutInternes: total("coutInternes"), ratio, niveau: niveauRatio(ratio),
  };
}

// « 7h30 », « 0h05 » (lib/apercuFacture.js)
export function heuresMinutes(h) {
  const heures = Math.floor(h);
  const min = Math.round((h - heures) * 60);
  return min === 60 ? `${heures + 1}h00` : `${heures}h${String(min).padStart(2, "0")}`;
}

// Jusqu'où compter un poinçon : sa fin ; en marche aujourd'hui, maintenant ;
// resté ouvert un autre jour, la fermeture de ce jour-là (une heure s'il a
// commencé après, ou si c'était fermé). heures : celles d'ouverture
export function finComptee(p, { heures, aujourdhui, maintenant = new Date() }) {
  if (p.fin) return new Date(p.fin);
  const jour = cleJourQuebec(p.debut), debut = new Date(p.debut);
  if (jour === aujourdhui) return new Date(maintenant);
  const ouvert = heuresDuJour(heures, jour), ferme = ouvert && dateHeureQuebecVersUTC(jour, ouvert.fermeture);
  return ferme > debut ? ferme : new Date(debut.getTime() + 3600000);
}

// Ce qu'il reste de la journée en cours : jusqu'à la fermeture, sans le dîner
export function heuresAVenir(jour, { heures, diner, aujourdhui, maintenant = new Date() }) {
  const o = jour === aujourdhui && heuresDuJour(heures, jour);
  if (!o) return 0;
  const ici = Math.max(heureDecimale(maintenant), enHeures(o.ouverture)), d = dinerDuJour(o, diner);
  return Math.max(0, enHeures(o.fermeture) - ici - (d ? Math.max(0, d.fin - Math.max(ici, d.debut)) : 0));
}

// Des heures tapées à la main : « 7,5 », « 7 h 30 », « 7:30 », « 45 min ».
// null : illisible, ou hors de 0 à 24
export function lireHeures(texte) {
  const t = String(texte ?? "").trim().toLowerCase().replace(/\s+/g, "");
  const m = /^(\d{1,2})(?:h|:)(\d{1,2})?(?:min|m)?$/.exec(t), n = /^(\d{1,3})min$/.exec(t);
  const h = m ? (Number(m[2] || 0) < 60 ? Number(m[1]) + Number(m[2] || 0) / 60 : NaN) : n ? Number(n[1]) / 60 : /^\d{1,2}([.,]\d+)?h?$/.test(t) ? Number(t.replace("h", "").replace(",", ".")) : NaN;
  return h >= 0 && h <= 24 ? Math.round(h * 100) / 100 : null;
}

// ---------- Où en est chacun ----------
// classe : .facture-statut. FAIT s'appelle « Rien en cours » le jour même : on
// ne sait pas s'il a fini
export const ETATS_JOUR = {
  VOIR: { nom: "À vérifier", icone: "alerte", couleur: "#d64545", classe: "retard" },
  LA: { nom: "Au travail", icone: "crochet", couleur: "#2f8f4f", classe: "payee" },
  FAIT: { nom: "A travaillé", icone: "horloge", couleur: "#3b74c9", classe: "retour" },
  ABSENT: { nom: "Sans poinçon", icone: "personne", couleur: "#7b8494", classe: "annulee" },
};
export const ORDRE_JOUR = ["VOIR", "LA", "FAIT", "ABSENT"];
export const etatJour = (p) => (p.oublis.length ? "VOIR" : p.auTravail ? "LA" : p.absent ? "ABSENT" : "FAIT");
export const nomEtat = (etat, { ceJour = false } = {}) => (etat === "FAIT" && ceJour ? "Rien en cours" : ETATS_JOUR[etat].nom);
// tri : un des quatre chiffres (REVENU, COUT, MARGE, PRESENCE), ou rien : par
// groupe, puis par nom. Les absents restent à la fin
const VALEUR = { REVENU: (p) => p.revenu, COUT: (p) => p.cout, MARGE: (p) => p.marge, PRESENCE: (p) => p.ratio ?? -1 };
export function ordonnerJour(personnes, tri = null) {
  const rang = (p) => ORDRE_JOUR.indexOf(etatJour(p));
  return [...personnes].sort(tri ? (a, b) => a.absent - b.absent || VALEUR[tri](b) - VALEUR[tri](a) || parNom(a, b) : (a, b) => rang(a) - rang(b) || parNom(a, b));
}

// ---------- Sa journée, heure par heure ----------
// Tous ses poinçons du jour, du premier au dernier
export const poinconsDe = (p) => [...p.entrees, ...p.taches].sort((a, b) => a.debut.localeCompare(b.debut));
// De quelle heure à quelle heure la montrer : celle des Employés
export const fenetreJour = (jour, heures, personnes) => fenetreJournee(jour, { heures, diner: null }, personnes.map((p) => ({ journee: poinconsDe(p).map((x) => ({ debut: x.debut, fin: cleJourQuebec(x.jusqua) === jour ? x.jusqua : null })) })), dateHeureQuebecVersUTC(jour, "23:59"));
// → [{ …poinçon, a, b }], en pour cent de la fenêtre
export function segmentsJour(p, jour, { debut, fin }) {
  const pct = (h) => ((Math.min(Math.max(h, debut), fin) - debut) / (fin - debut)) * 100;
  return poinconsDe(p).map((x) => ({ ...x, a: pct(heureDecimale(x.debut)), b: pct(cleJourQuebec(x.jusqua) === jour ? heureDecimale(x.jusqua) : 24) }));
}
// Les heures ouvertes dans la fenêtre, en pour cent ; null : fermé
export function ouvertureJour(jour, heures, { debut, fin }) {
  const o = heuresDuJour(heures, jour);
  return o && { a: ((enHeures(o.ouverture) - debut) / (fin - debut)) * 100, b: ((enHeures(o.fermeture) - debut) / (fin - debut)) * 100 };
}
// Les heures à écrire sous la frise : 8, 10, 12…
export const reperesJour = ({ debut, fin }) => Array.from({ length: Math.floor(fin / 2) - Math.ceil(debut / 2) + 1 }, (_, i) => (Math.ceil(debut / 2) + i) * 2).filter((h) => h > debut && h < fin);

// ---------- Une couleur par travail ----------
// Douze teintes qui se distinguent entre elles, en clair, en sombre et pour un
// daltonien ; ni gris (rien de poinçonné), ni le rouge d'un poinçon à vérifier
export const COULEURS_TRAVAUX = ["#1479b0", "#bd3962", "#8b8806", "#4d94fb", "#049886", "#c76ccf", "#aa5913", "#e86085", "#705bcd", "#e86a34", "#a644a0", "#309c37"];
const meler = (hex, vers, part) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - part) + vers * part).toString(16).padStart(2, "0")).join("")}`;
const NUANCES = [(c) => c, (c) => meler(c, 255, 0.42), (c) => meler(c, 0, 0.3)];
// Chaque poinçon reçoit sa couleur { base, teinte, double } : base, celle de son
// bon ou de sa tâche interne, dans l'ordre où la journée les a vus commencer (un
// nouveau bon ne change pas la couleur des autres) ; teinte : plus pâle, puis
// plus foncée, pour une autre tâche du même bon ; double : passé le douzième,
// les mêmes teintes en deux tons.
export function colorerJour(personnes) {
  const travaux = new Map(), cle = (x) => (x.genre === "bon" ? `b${x.bon.id}` : `t${x.tacheId}`);
  const tous = personnes.flatMap((p) => [...p.entrees, ...p.taches]).sort((a, b) => a.debut.localeCompare(b.debut) || String(a.id).localeCompare(String(b.id)));
  for (const x of tous) { const siennes = travaux.get(cle(x)) || []; if (!siennes.includes(x.rang)) siennes.push(x.rang); travaux.set(cle(x), siennes); }
  const rangs = new Map([...travaux.keys()].map((c, i) => [c, i]));
  const peindre = (x) => {
    const i = rangs.get(cle(x)), base = COULEURS_TRAVAUX[i % COULEURS_TRAVAUX.length];
    return { ...x, couleur: { base, teinte: NUANCES[travaux.get(cle(x)).indexOf(x.rang) % NUANCES.length](base), double: i >= COULEURS_TRAVAUX.length } };
  };
  return personnes.map((p) => ({ ...p, entrees: p.entrees.map(peindre), taches: p.taches.map(peindre) }));
}

// ---------- Le travail, bon par bon ----------
// Les bons du jour, le plus long d'abord : [{ bon, heures, lignes: [{ p, …poinçon }],
// gens }], puis les tâches internes : [{ tache, heures, lignes, gens }]
export function travauxDuJour(personnes) {
  const grouper = (cle, quoi) => {
    const groupes = new Map();
    for (const p of personnes) for (const x of p[quoi]) { const g = groupes.get(cle(x)) || { ...(quoi === "entrees" ? { bon: x.bon } : { tache: { id: x.tacheId, nom: x.travail } }), lignes: [] }; g.lignes.push({ ...x, p }); groupes.set(cle(x), g); }
    return [...groupes.values()].map((g) => ({ ...g, heures: somme(g.lignes.map((l) => l.heures)), lignes: g.lignes.sort((a, b) => a.debut.localeCompare(b.debut)), gens: [...new Map(g.lignes.map((l) => [l.p.id, l.p])).values()] })).sort((a, b) => b.heures - a.heures);
  };
  return { bons: grouper((x) => x.bon.id, "entrees"), internes: grouper((x) => x.tacheId, "taches") };
}

// ---------- Le bandeau ----------
// Un chronomètre par employé, les présents d'abord : le tour du cadran est sa
// journée (100 %) ; ce qu'il a poinçonné, sur les bons puis à l'interne
const NB_MONTRES = 5;
export function montresJour(personnes, max = NB_MONTRES) {
  const rang = (p) => (p.auTravail ? 0 : p.absent ? 3 : p.bons + p.internes > 0 ? 1 : 2);
  return [...personnes].filter((p) => p.compte).sort((a, b) => rang(a) - rang(b) || parNom(a, b)).slice(0, max).map((p) => {
    const tour = Math.max(p.payees, p.bons + p.internes, 0.01), bons = (p.bons / tour) * 100, tout = ((p.bons + p.internes) / tour) * 100;
    const texte = p.absent ? "—" : p.ratio === null ? texteHeures(p.bons + p.internes) : `${Math.round(p.ratio)}\u00a0%`;
    return {
      id: p.id, nom: nomCourt(p.nom), pct: p.absent ? 0 : tout, arcs: p.absent ? [] : [{ de: 0, a: bons, couleur: PARTS_JOUR.BONS.couleur }, { de: bons, a: tout, couleur: PARTS_JOUR.INTERNES.couleur }].filter((x) => x.a - x.de > 0.4),
      texte, sous: p.absent ? "" : texteHeures(p.bons + p.internes), marche: p.auTravail, eteint: p.absent, voir: p.oublis.length > 0,
      titre: p.absent ? `${p.nom} : sans poinçon` : `${p.nom} : ${texteHeures(p.bons)} sur les bons${p.internes > 0.005 ? `, ${texteHeures(p.internes)} à l'interne` : ""}, sur ${texteHeures(p.payees)}`,
    };
  });
}

// La phrase de l'en-tête. nbTravail : au travail en ce moment ; oublis : à vérifier
export function phraseJour({ jour, aujourdhui, resume: r, nbTravail, oublis }) {
  const ceJour = jour === aujourdhui, dit = majuscule(ceJour ? `aujourd'hui, ${jourComplet(jour)}` : jourComplet(jour));
  const reste = oublis ? ` ${majuscule(pluriel(oublis, "poinçon"))} ${oublis > 1 ? "sont restés ouverts ou trop longs" : "est resté ouvert ou trop long"}.` : "";
  if (!r.presents) return `${dit} : personne n'a ${ceJour ? "encore " : ""}poinçonné.${reste}`;
  const gens = ceJour && nbTravail ? `${pluriel(nbTravail, "personne")} au travail${r.presents > nbTravail ? ` sur ${r.presents}` : ""}` : `${pluriel(r.presents, "personne")} au poste`;
  return `${dit} : ${gens}, ${r.bons > 0.005 ? `${texteHeures(r.bons)} sur les bons` : "rien sur les bons"}.${r.ratio !== null ? ` ${Math.round(r.ratio)}\u00a0% de leur journée est poinçonnée.` : ""}${reste}`;
}

// ---------- Ajouter un poinçon ----------
const deuxChiffres = (n) => String(n).padStart(2, "0");
export const heureEcrite = (h) => { const m = Math.round(h * 60); return `${deuxChiffres(Math.floor(m / 60))}:${deuxChiffres(m % 60)}`; }; // 9.5 → « 09:30 »
// Le plus long moment sans poinçon de sa journée, entre l'ouverture et la
// fermeture (ou maintenant) : là où il manque sans doute une tâche. →
// { debut, fin }, « HH:MM » ; null : aucun de cinq minutes
export function trouLibre(p, jour, { heures, aujourdhui, maintenant = new Date() }) {
  const o = heuresDuJour(heures, jour), limite = jour === aujourdhui ? heureDecimale(maintenant) : 24;
  const debut = o ? enHeures(o.ouverture) : 8, fin = Math.min(o ? enHeures(o.fermeture) : 17, limite);
  let ici = debut, trou = null;
  const voir = (a, b) => { if (b - a > 5 / 60 && (!trou || b - a > trou.b - trou.a + 1e-6)) trou = { a, b }; };
  for (const x of p ? poinconsDe(p) : []) {
    voir(ici, Math.min(heureDecimale(x.debut), fin));
    ici = Math.max(ici, cleJourQuebec(x.jusqua) === jour ? heureDecimale(x.jusqua) : 24);
  }
  voir(ici, fin);
  return trou && { debut: heureEcrite(Math.ceil(trou.a * 60 - 1e-6) / 60), fin: heureEcrite(Math.floor(trou.b * 60 + 1e-6) / 60) };
}
