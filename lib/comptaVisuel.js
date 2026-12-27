// Comptabilité (app/gerant/comptabilite), sans base de données : les mois des
// livres et leurs résultats, le solde des comptes à la fin de n'importe quel
// mois, ce qui est dû aux gouvernements et pour quand, les étapes d'une
// fermeture, la liste « À faire » et les phrases de l'en-tête. Les données :
// lib/tableauCompta.js. Un mois s'écrit « 2026-12 » (sa clé), un jour
// « 2026-12-31 », à l'heure du Québec.

import { argent } from "./format";
import { ajouterJoursOuvrables } from "./joursFeries";
import { decalerCle } from "./regroupementDates";

export const NOMS_MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
export const MOIS_COURTS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juill.", "août", "sept.", "oct.", "nov.", "déc."];

const C = "/gerant/comptabilite";
const VERT = "#2f8f4f", BLEU = "#2f6fbf", ROUGE = "#d64545", AMBRE = "#d08a1c", MAUVE = "#8a6bbd", ORANGE = "#c2611f";
const r2 = (n) => Math.round((n || 0) * 100) / 100 || 0;
const RIEN = 0.005; // sous ce montant, il n'y a rien
const somme = (l) => l.reduce((t, x) => t + x, 0);
const majuscule = (t) => t[0].toUpperCase() + t.slice(1);
const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;
export const rond = (n) => argent(n, 0);
// « de décembre », « d'avril »
const de = (texte) => (/^[aeiouhéôAEIOUHÉÔ]/.test(texte) ? `d'${texte}` : `de ${texte}`);

// ---------- Les mois et les jours ----------
export const cleMois = (annee, mois) => `${annee}-${String(mois).padStart(2, "0")}`;
export function decalerCleMois(cle, n) {
  const [a, m] = cle.split("-").map(Number), rang = a * 12 + m - 1 + n;
  return cleMois(Math.floor(rang / 12), (((rang % 12) + 12) % 12) + 1);
}
export const finDeMois = (cle) => decalerCle(`${decalerCleMois(cle, 1)}-01`, -1);
export const nomMois = (cle) => NOMS_MOIS[Number(cle.slice(5, 7)) - 1];
export const titreMois = (cle) => `${majuscule(nomMois(cle))} ${cle.slice(0, 4)}`;
export const jourEcrit = (cle) => { const n = Number(cle.slice(8)); return `${n === 1 ? "1er" : n} ${nomMois(cle)}`; }; // « 1er janvier »
export const jourAbrege = (cle) => { const n = Number(cle.slice(8)); return `${n === 1 ? "1er" : n} ${MOIS_COURTS[Number(cle.slice(5, 7)) - 1]}`; }; // « 11 janv. »
const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const jourSemaine = (cle) => JOURS[new Date(`${cle}T12:00:00Z`).getUTCDay()];
export const joursEntre = (debut, fin) => Math.round((Date.parse(fin) - Date.parse(debut)) / 86400000);

// ---------- Les comptes et les mois des livres ----------
// comptes : [{ id, numero, nom, type, typeCharge, nb, flux: { "2026-12": montant } }]
// — ce que chaque mois ajoute au solde, du bon côté pour ce genre de compte
const RESULTAT = ["REVENU", "DEPENSE"];
// Solde de chaque compte à la fin du mois `cle` : depuis toujours pour ce qu'on
// a et ce qu'on doit, depuis le 1er janvier pour les revenus et les dépenses
export function soldesAu(comptes, cle) {
  const janvier = `${cle.slice(0, 4)}-01`;
  return Object.fromEntries(comptes.map((c) => [c.numero, r2(somme(Object.entries(c.flux).filter(([m]) => m <= cle && (!RESULTAT.includes(c.type) || m >= janvier)).map(([, v]) => v)))]));
}

// Les livres balancent-ils ? Actif = passif + ta part (les capitaux propres et
// tout le bénéfice jusque-là : rien ne le vire à la fin d'une année). Une
// écriture peut porter deux cents d'arrondi (lib/comptabilite.js) : au fil des
// mois, quelques cents d'écart ne sont pas une erreur
const ARRONDIS = 1; // $
export function equilibre(comptes, cle) {
  const total = (types) => somme(comptes.filter((c) => types.includes(c.type)).map((c) => somme(Object.entries(c.flux).filter(([m]) => m <= cle).map(([, v]) => v))));
  const actif = r2(total(["ACTIF"])), passif = r2(total(["PASSIF"])), part = r2(total(["CAPITAUX_PROPRES", "REVENU"]) - total(["DEPENSE"]));
  return { actif, passif, part, ecart: r2(actif - passif - part), juste: Math.abs(r2(actif - passif - part)) < ARRONDIS };
}

// Tous les mois, du premier aux livres au mois en cours (ou plus tard s'il s'y
// trouve déjà des écritures) : [{ cle, revenus, depenses, benefice, nb, etat,
// montants: { numéro: montant } }]. etat : FERME, VERROUILLE, A_FERMER, COURS
// ou VIDE. nbParMois : écritures par mois ; periodes : { clé: { statut } }
const ANNEES_MAX = 12;
export function moisDesLivres(comptes, { nbParMois = {}, periodes = {}, aujourdhui }) {
  const courant = aujourdhui.slice(0, 7), avecEcritures = Object.keys(nbParMois).sort();
  const plancher = decalerCleMois(courant, -12 * ANNEES_MAX), premier = [avecEcritures.find((m) => m >= plancher) || courant, decalerCleMois(courant, -5)].sort()[0];
  const dernier = [avecEcritures.filter((m) => m <= decalerCleMois(courant, 12)).at(-1) || courant, courant].sort().at(-1);
  const resultats = comptes.filter((c) => RESULTAT.includes(c.type)), liste = [];
  for (let cle = premier; cle <= dernier; cle = decalerCleMois(cle, 1)) {
    const montants = Object.fromEntries(resultats.filter((c) => Math.abs(c.flux[cle] || 0) > RIEN).map((c) => [c.numero, r2(c.flux[cle])]));
    const total = (type) => r2(somme(resultats.filter((c) => c.type === type).map((c) => montants[c.numero] || 0)));
    const revenus = total("REVENU"), depenses = total("DEPENSE"), nb = nbParMois[cle] || 0, statut = periodes[cle]?.statut;
    const etat = statut === "FERMEE" ? "FERME" : cle >= courant ? "COURS" : statut === "VERROUILLEE" ? "VERROUILLE" : nb ? "A_FERMER" : "VIDE";
    liste.push({ cle, revenus, depenses, benefice: r2(revenus - depenses), nb, etat, montants });
  }
  return liste;
}
export const ETATS_MOIS = {
  FERME: { nom: "Fermé", icone: "cadenas", classe: "payee" }, VERROUILLE: { nom: "Verrouillé", icone: "cadenas", classe: "attente" },
  A_FERMER: { nom: "À fermer", icone: "crayon", classe: "attente" }, COURS: { nom: "En cours", icone: "crayon", classe: "attente" }, VIDE: { nom: "Aucune écriture", icone: "calendrier", classe: "attente" },
};

// Où va chaque dollar : les salaires, les pièces (et les véhicules vendus), les
// autres frais, ce qui reste. m : { revenus, depenses, benefice, montants }
const SALAIRES = ["5200", "5210", "5215"], PIECES = ["5000", "5010"];
export function partsDuMois(m, vr = false) {
  const total = (numeros) => r2(somme(numeros.map((n) => m.montants[n] || 0))), salaires = total(SALAIRES), pieces = total(PIECES);
  return [
    { cle: "salaires", nom: "Salaires", montant: salaires, couleur: BLEU }, { cle: "pieces", nom: vr ? "Pièces et véhicules" : "Pièces", montant: pieces, couleur: AMBRE },
    { cle: "autres", nom: "Autres frais", montant: r2(m.depenses - salaires - pieces), couleur: MAUVE }, { cle: "benefice", nom: "Bénéfice", montant: m.benefice, couleur: VERT },
  ].filter((p) => p.montant > RIEN);
}
export const totalMois = (liste) => ({ revenus: r2(somme(liste.map((m) => m.revenus))), depenses: r2(somme(liste.map((m) => m.depenses))), benefice: r2(somme(liste.map((m) => m.benefice))) });

// Piles de pièces de l'en-tête : le même mois avec le nombre de pièces de
// chaque pile, proportionnel au plus grand montant montré. Un montant positif a
// toujours au moins une pièce ; un montant nul ou négatif, aucune.
export function pilesDesMois(liste, { pieces = 20 } = {}) {
  const max = Math.max(0, ...liste.flatMap((m) => [m.revenus, m.depenses]));
  const nb = (v) => (v > RIEN && max > 0 ? Math.max(1, Math.round((v / max) * pieces)) : 0);
  return liste.map((m) => ({ ...m, piecesRevenus: nb(m.revenus), piecesDepenses: nb(m.depenses) }));
}

// ---------- Ce qui est dû aux gouvernements ----------
// Les retenues sur la paie : au plus tard le 15 du mois qui suit la période. La
// TPS et la TVQ : un mois après la période (trois mois après l'année). La
// cotisation aux normes du travail de l'année : le dernier jour de février. Le
// REER et l'assurance des employés n'ont pas de date du gouvernement.
export const FREQUENCES = {
  retenues: { cle: "remise_retenues_frequence", defaut: "MENSUELLE", choix: { MENSUELLE: "Chaque mois", TRIMESTRIELLE: "Chaque trimestre" } },
  taxes: { cle: "remise_taxes_frequence", defaut: "TRIMESTRIELLE", choix: { MENSUELLE: "Chaque mois", TRIMESTRIELLE: "Chaque trimestre", ANNUELLE: "Une fois l'an" } },
};
export const lireFrequence = (genre, valeur) => (FREQUENCES[genre].choix[valeur] ? valeur : FREQUENCES[genre].defaut);
const DUREES = { MENSUELLE: 1, TRIMESTRIELLE: 3, ANNUELLE: 12 };

// La dernière période finie (ou celle en cours) et sa date limite
export function periodeRemise(genre, frequence, aujourdhui, enCours = false) {
  const n = DUREES[frequence], annee = aujourdhui.slice(0, 4), finCourante = cleMois(annee, Math.ceil(Number(aujourdhui.slice(5, 7)) / n) * n);
  const fin = enCours ? finCourante : decalerCleMois(finCourante, -n), debut = decalerCleMois(fin, 1 - n);
  const echeance = genre === "retenues" ? `${decalerCleMois(fin, 1)}-15` : finDeMois(decalerCleMois(fin, n === 12 ? 3 : 1));
  const nom = n === 1 ? nomMois(fin) : n === 12 ? `l'année ${fin.slice(0, 4)}` : `${nomMois(debut)} à ${nomMois(fin)}`;
  return { debut, fin, echeance, nom, de: de(nom), enCours };
}

// Une date limite qui tombe un samedi, un dimanche ou un férié : le jour
// ouvrable suivant est accepté. null : c'est un jour ouvrable
export function jourAccepte(echeance) {
  const suivant = ajouterJoursOuvrables(decalerCle(echeance, -1), 1);
  return suivant === echeance ? null : suivant;
}

// Ce qui reste dû pour les périodes finies au mois `fin` : le solde du compte à
// la fin de ce mois-là, moins ce qui a été remis depuis
const resteDu = (compte, versements, fin) => r2(somme(Object.entries(compte?.flux || {}).filter(([m]) => m <= fin).map(([, v]) => v)) - somme(Object.entries(versements[compte?.numero] || {}).filter(([m]) => m > fin).map(([, v]) => v)));
const soldeDe = (compte) => r2(somme(Object.values(compte?.flux || {})));
const GROUPES = [["ARC", "ARC", ["2050", "2040"]], ["Revenu Québec", "Revenu Québec", ["2060", "2020", "2030", "2080", "2090"]]];
export const NOMS_RETENUES = { "2050": "Impôt fédéral", "2040": "Assurance-emploi", "2060": "Impôt du Québec", "2020": "RRQ", "2030": "RQAP", "2080": "Fonds des services de santé", "2090": "CNESST", "2085": "Normes du travail", "2095": "REER", "2096": "Assurance et autres", "2000": "TPS", "2010": "TVQ" };

// Les remises à faire, chacune : { cle, periode ou null, echeance ou null,
// total, groupes: [{ nom (sur le paiement, comme à la page Remises), titre, total, lignes: [{ numero, nom,
// montant }] }], payable (aucun montant négatif : le paiement se note d'un
// coup), detail (TPS et TVQ : perçue, payée, d'avant, déjà remis) }.
// versements : { numéro: { mois: montant remis } } ; taxes : { numéro: { mois:
// [débits, crédits] } } ; frequences : { retenues, taxes }
export function remisesDues({ comptes, versements = {}, taxes = {}, frequences = {}, aujourdhui }) {
  const par = Object.fromEntries(comptes.map((c) => [c.numero, c])), liste = [], courant = aujourdhui.slice(0, 7);
  const ajouter = (cle, periode, groupes, plus = {}) => {
    const total = r2(somme(groupes.map((g) => g.total)));
    if (total > RIEN) liste.push({ cle, periode, echeance: periode?.echeance || null, total, groupes, payable: groupes.every((g) => g.lignes.every((l) => l.montant > -RIEN)), ...plus });
    return total > RIEN;
  };
  const groupe = (nom, titre, numeros, montant) => {
    const lignes = numeros.map((numero) => ({ numero, nom: NOMS_RETENUES[numero], montant: montant(numero) })).filter((l) => Math.abs(l.montant) > RIEN);
    return { nom, titre, lignes, total: r2(somme(lignes.map((l) => l.montant))) };
  };

  // Retenues sur la paie : jamais plus que le solde du compte (une paie annulée
  // après coup le fait baisser)
  const retenues = (enCours) => {
    const p = periodeRemise("retenues", lireFrequence("retenues", frequences.retenues), aujourdhui, enCours), fin = enCours ? courant : p.fin;
    return ajouter("retenues", p, GROUPES.map(([nom, titre, numeros]) => groupe(nom, titre, numeros, (n) => Math.max(0, Math.min(resteDu(par[n], versements, fin), soldeDe(par[n]))))).filter((g) => g.total > RIEN));
  };
  if (!retenues(false)) retenues(true);

  // TPS et TVQ : perçues des clients, moins celles payées aux fournisseurs
  const tpsTvq = (enCours) => {
    const p = periodeRemise("taxes", lireFrequence("taxes", frequences.taxes), aujourdhui, enCours), fin = enCours ? courant : p.fin;
    const dans = (m) => m >= p.debut && m <= fin, g = groupe("Revenu Québec — TPS/TVQ", "Revenu Québec", ["2000", "2010"], (n) => resteDu(par[n], versements, fin));
    const detail = ["2000", "2010"].map((n) => {
      const mois = Object.entries(taxes[n] || {}).filter(([m]) => dans(m)).map(([, v]) => v), verses = Object.entries(versements[n] || {}), remisDans = somme(verses.filter(([m]) => dans(m)).map(([, v]) => v));
      const remis = r2(somme(verses.filter(([m]) => m >= p.debut).map(([, v]) => v))), percue = r2(somme(mois.map((v) => v[1]))), payee = r2(somme(mois.map((v) => v[0])) - remisDans), reste = resteDu(par[n], versements, fin);
      return { numero: n, nom: NOMS_RETENUES[n], percue, payee, remis, avant: r2(reste - percue + payee + remis), reste };
    });
    return ajouter("taxes", p, [g], { detail });
  };
  if (!tpsTvq(false)) tpsTvq(true);

  // Normes du travail : la cotisation de l'année passée
  const passee = Number(aujourdhui.slice(0, 4)) - 1;
  ajouter("normes", { debut: `${passee}-01`, fin: `${passee}-12`, echeance: finDeMois(`${passee + 1}-02`), nom: `l'année ${passee}`, de: `de l'année ${passee}`, enCours: false },
    [groupe("Revenu Québec — Normes du travail (annuel)", "Revenu Québec", ["2085"], (n) => Math.max(0, Math.min(resteDu(par[n], versements, `${passee}-12`), soldeDe(par[n]))))]);
  // REER et assurance des employés : ce qui a été retenu et pas encore remis
  ajouter("reer", null, [groupe("Régime de retraite — REER des employés", "Régime de retraite", ["2095"], (n) => Math.max(0, soldeDe(par[n])))]);
  ajouter("autres", null, [groupe("Assureur ou autre — Assurance collective et autres retenues", "Assureur ou autre", ["2096"], (n) => Math.max(0, soldeDe(par[n])))]);
  return liste;
}

// Pour quand : { gras, reste, jours, presse } — « Vendredi 15, dans 3 jours »
const PRESSE = 5; // jours
export function quandDu(echeance, aujourdhui) {
  const jours = joursEntre(aujourdhui, echeance), presse = jours <= PRESSE;
  if (jours < 0) return { gras: "En retard", reste: `depuis ${pluriel(-jours, "jour", "jours")}`, jours, presse };
  const gras = jours === 0 ? "Aujourd'hui" : jours === 1 ? "Demain" : jours <= 31 ? `${majuscule(jourSemaine(echeance))} ${Number(echeance.slice(8))}` : majuscule(jourEcrit(echeance));
  return { gras, reste: jours > 1 ? `dans ${jours} jours` : jours === 1 ? jourEcrit(echeance) : "dernier jour", jours, presse };
}

// ---------- Fermer un mois ----------
// checklist : lib/checklistFermeture.js ; banques : [{ id, nom, derniere: jour
// de la dernière conciliation ou null }]. → [{ cle, nom, detail, ok, requis,
// geste: { texte, long, page } }] ; la conciliation est conseillée, pas exigée
const DEPART_RELEVE = 25; // un relevé arrêté le 25 ou après compte pour le mois
export function etapesFermeture({ checklist, banques = [], cle }) {
  const [annee, mois] = cle.split("-"), fin = finDeMois(cle);
  const noms = {
    paie_completee: ["Paies du mois traitées", "Aucune paie en attente", { texte: "Paies", long: "Traiter les paies", page: "/gerant/paie?vue=toutes" }],
    ecritures_equilibrees: ["Écritures équilibrées", "Les débits égalent les crédits", { texte: "Voir", long: "Voir la balance", page: `${C}/rapports/balance-verification` }],
    amortissements: ["Amortissement du mois", "Aux livres", { texte: "Inscrire", long: "Inscrire l'amortissement", page: `${C}/immobilisations` }],
  };
  const conciliations = banques.map((b) => {
    const ok = !!b.derniere && b.derniere >= `${annee}-${mois}-${DEPART_RELEVE}`;
    return { cle: `releve-${b.id}`, nom: banques.length > 1 ? `${b.nom} concilié` : "Relevé de banque concilié", detail: ok ? `Au ${jourEcrit(b.derniere)}` : b.derniere ? `Dernière conciliation : ${jourEcrit(b.derniere)}` : `Avec le relevé du ${jourEcrit(fin)}`, ok, requis: false, geste: { texte: "Concilier", long: "Concilier la banque", page: `${C}/rapprochement?compte=${b.id}` } };
  });
  const exigees = (checklist?.blocages || []).map((b) => { const [nom, fait, geste] = noms[b.cle] || [b.label, "Fait", null]; return { cle: b.cle, nom, detail: b.ok ? fait : b.detail, ok: b.ok, requis: true, geste }; });
  return [...conciliations, ...exigees];
}

// ---------- À faire ----------
const GROUPES_A_FAIRE = [["PRESSE", "Ça presse", ROUGE], ["SEMAINE", "Cette semaine", AMBRE], ["MOIS", "D'ici la fin du mois", BLEU], ["TARD", "Plus tard", MAUVE]];
const TITRES_REMISES = { retenues: (p) => `Retenues sur la paie ${p.de}`, taxes: (p) => `TPS et TVQ ${p.de}`, normes: (p) => `Normes du travail ${p.de}`, reer: () => "REER des employés à remettre", autres: () => "Assurance et autres retenues à remettre" };
const noms = (l) => (l.length <= 3 ? l.join(", ") : `${l.slice(0, 2).join(", ")} et ${l.length - 2} autres`);

// Tout ce qui attend, le plus pressant d'abord. Chaque élément : { cle, genre,
// groupe, icone, titre, sous, delai: { gras, reste, presse }, montant }.
//   remises : remisesDues ; echues, clients : [{ nom, montant, jours }] triés ;
//   banques : [{ id, nom, categorie, aClasser, reconnues, releve (dernier jour
//   importé), derniere, nb (écritures) }] ; mois : moisDesLivres ; etapes : du
//   mois passé
export function listeAFaire({ remises = [], echues = [], clients = [], banques = [], mois = [], etapes = [], aujourdhui }) {
  const l = [], finMois = finDeMois(aujourdhui.slice(0, 7));
  for (const r of remises) {
    const p = r.periode, quand = r.echeance && quandDu(r.echeance, aujourdhui);
    l.push({
      cle: r.cle, genre: "remise", icone: r.cle === "taxes" ? "calculatrice" : "banque", titre: TITRES_REMISES[r.cle](p), montant: r.total,
      sous: p?.enCours ? "Jusqu'ici, à la fin de la période" : r.cle === "taxes" ? "Perçues, moins celles payées" : r.groupes.map((g) => g.titre).join(" et "),
      groupe: !quand ? "MOIS" : p.enCours ? "TARD" : quand.presse ? "PRESSE" : quand.jours <= 10 ? "SEMAINE" : r.echeance <= finMois ? "MOIS" : "TARD",
      delai: quand || { gras: "Ce mois-ci", reste: "pas de date fixe" }, rang: quand ? quand.jours : 20,
    });
  }
  if (echues.length) l.push({ cle: "echues", genre: "echues", icone: "document", titre: pluriel(echues.length, "facture de fournisseur échue", "factures de fournisseurs échues"), sous: noms([...new Set(echues.map((e) => e.nom))]), montant: r2(somme(echues.map((e) => e.montant))), groupe: "PRESSE", delai: { gras: "En retard", reste: `depuis ${pluriel(echues[0].jours, "jour", "jours")}`, presse: true }, rang: 4 });
  for (const b of banques) {
    if (b.aClasser > 0) l.push({ cle: `banque-${b.id}`, genre: "banque", compte: b.id, icone: "echange", titre: pluriel(b.aClasser, "transaction bancaire à classer", "transactions bancaires à classer"), sous: b.reconnues ? `${b.reconnues === b.aClasser ? (b.aClasser > 1 ? "Toutes déjà reconnues" : "Déjà reconnue") : pluriel(b.reconnues, "est déjà reconnue", "sont déjà reconnues")}${banques.length > 1 ? `, ${b.nom}` : ""}` : b.nom, groupe: "SEMAINE", delai: { gras: "Relevé importé", reste: b.releve ? `jusqu'au ${jourAbrege(b.releve)}` : "" }, rang: 30, n: b.aClasser, reconnues: b.reconnues });
  }
  if (clients.length) l.push({ cle: "clients", genre: "clients", icone: "horloge", titre: pluriel(clients.length, "facture de client impayée", "factures de clients impayées"), sous: noms([...new Set(clients.map((c) => c.nom))]), montant: r2(somme(clients.map((c) => c.montant))), groupe: "SEMAINE", delai: { gras: pluriel(clients[0].jours, "jour", "jours"), reste: "la plus vieille" }, rang: 31 });
  const passe = decalerCleMois(aujourdhui.slice(0, 7), -1);
  for (const b of banques.filter((x) => x.categorie === "BANQUE" && x.nb > 0)) {
    const jours = b.derniere ? joursEntre(b.derniere, aujourdhui) : null;
    if (jours === null || jours > 45) l.push({ cle: `concilier-${b.id}`, genre: "concilier", compte: b.id, icone: "liste", titre: `Concilier ${banques.length > 1 ? `« ${b.nom} »` : "le compte de banque"}`, sous: `Avec le relevé du ${jourEcrit(finDeMois(passe))}`, groupe: "SEMAINE", delai: jours === null ? { gras: "Jamais fait", reste: "encore" } : { gras: `${jours} jours`, reste: "depuis la dernière" }, rang: 32 });
  }
  const aFermer = mois.filter((m) => ["A_FERMER", "VERROUILLE"].includes(m.etat)), dernier = aFermer.find((m) => m.cle === passe), avant = aFermer.filter((m) => m.cle < passe).length;
  if (dernier) {
    const reste = etapes.filter((e) => !e.ok);
    l.push({
      cle: "fermeture", genre: "fermeture", mois: passe, icone: "cadenas", titre: `Fermer ${nomMois(passe)}`, groupe: "MOIS", rang: 40,
      sous: reste.length ? `Il manque : ${reste.map((e) => e.nom.toLowerCase()).slice(0, 2).join(", ")}` : avant ? `Tout est prêt. ${pluriel(avant, "autre mois est resté ouvert", "autres mois sont restés ouverts")}` : "Tout est prêt",
      delai: etapes.length ? (reste.length ? { gras: `Reste ${pluriel(reste.length, "étape", "étapes")}`, reste: `${etapes.length - reste.length} sur ${etapes.length} faites` } : { gras: "C'est prêt", reste: "il reste à fermer" }) : { gras: "Pas commencé", reste: "" },
    });
  } else if (avant) {
    const cle = aFermer.at(-1).cle;
    l.push({ cle: "fermeture", genre: "fermeture", mois: cle, icone: "cadenas", titre: `Fermer ${nomMois(cle)} ${cle.slice(0, 4)}`, groupe: "MOIS", rang: 40, sous: avant > 1 ? `${avant} mois sont restés ouverts` : "Ce mois est resté ouvert", delai: { gras: "À vérifier", reste: "les étapes sont à côté" } });
  }
  const rang = Object.fromEntries(GROUPES_A_FAIRE.map(([cle], i) => [cle, i]));
  return l.sort((a, b) => rang[a.groupe] - rang[b.groupe] || a.rang - b.rang);
}
export const groupesAFaire = (liste) => GROUPES_A_FAIRE.map(([cle, nom, couleur]) => ({ cle, nom, couleur, liste: liste.filter((a) => a.groupe === cle) })).filter((g) => g.liste.length);
export const couleurGroupe = (cle) => GROUPES_A_FAIRE.find(([c]) => c === cle)[2];

// ---------- L'en-tête ----------
// La phrase, en morceaux : du texte, ou { montant } que l'œil peut cacher
export function phraseCompta({ mois, liste, aujourdhui }) {
  const courant = aujourdhui.slice(0, 7), fini = mois.filter((m) => m.cle < courant && (m.nb || m.revenus || m.depenses)).at(-1), actuel = mois.find((m) => m.cle === courant);
  const m = fini?.cle === decalerCleMois(courant, -1) ? fini : actuel, morceaux = [], nom = m ? majuscule(nomMois(m.cle)) : "";
  if (m && (m.revenus || m.depenses)) morceaux.push(`${nom} ${m === fini ? "a fini avec" : "en est à"} `, { montant: `${rond(Math.abs(m.benefice))} de ${m.benefice < 0 ? "perte" : "bénéfice"}` }, ". ");
  else morceaux.push("Aucune écriture encore ce mois-ci. ");
  const dire = {
    remise: (a) => ({ sujet: { retenues: "les retenues sur la paie sont", taxes: "la TPS et la TVQ sont", normes: "les normes du travail sont", reer: "le REER des employés est", autres: "l'assurance des employés est" }[a.cle], suite: a.delai.jours < 0 ? "en retard" : a.delai.jours === undefined ? "à remettre" : `${a.cle === "retenues" || a.cle === "taxes" ? "dues" : "à payer"} ${a.delai.jours < 7 ? a.delai.gras.toLowerCase().replace(/ \d+$/, "") : `le ${jourEcrit(decalerCle(aujourdhui, a.delai.jours))}`}` }),
    echues: (a) => ({ sujet: a.titre.replace(/ échues?$/, ""), suite: /s échues$/.test(a.titre) ? "sont échues" : "est échue" }),
    banque: (a) => ({ sujet: pluriel(a.n, "transaction", "transactions"), suite: a.n > 1 ? "attendent d'être classées" : "attend d'être classée" }),
    clients: (a) => ({ sujet: a.titre.replace(/ impayées?$/, ""), suite: /s impayées$/.test(a.titre) ? "restent impayées" : "reste impayée" }),
    concilier: () => ({ sujet: "la banque", suite: "est à concilier" }),
    fermeture: (a) => ({ sujet: nomMois(a.mois), suite: "est à fermer" }),
  };
  const vus = new Set(), faits = [];
  for (const a of liste.filter((x) => x.groupe !== "TARD")) if (!vus.has(a.genre) && faits.length < 2) { vus.add(a.genre); faits.push(dire[a.genre](a)); }
  if (faits.length) morceaux.push(`${majuscule(faits.map((f) => `${f.sujet} ${f.suite}`).join(", et "))}.`);
  else morceaux.push("Rien ne presse : tes livres sont à jour.");
  return morceaux;
}
// Au téléphone : « 7 choses à faire, dont 2 qui pressent »
export function ligneCompta(liste) {
  const n = liste.filter((a) => a.groupe !== "TARD").length, presse = liste.filter((a) => a.groupe === "PRESSE").length;
  return { n, presse, texte: n ? pluriel(n, "chose", "choses") : "Tout est à jour", suite: !n ? "dans tes livres" : presse ? "à faire, dont" : "à faire, rien ne presse", gras: presse ? pluriel(presse, "qui presse", "qui pressent") : "" };
}

// ---------- La banque ----------
// Ce que l'appli propose pour une transaction importée (calculerSuggestions,
// lib/transactionsBancaires.js) : { titre, sous, sure }
export function propositionBanque(s) {
  if (!s) return null;
  const nom = texteEcriture(s.description || "").replace(/ · /g, ", "), sure = s.certitude === "SURE" || s.type === "REGLE";
  if (s.type === "REGLE") return { titre: nom.replace(/^\d{4}, /, ""), sous: "Comme la dernière fois", sure };
  const verifier = sure ? "" : ". À vérifier";
  if (s.type === "FACTURE") return { titre: `Facture ${s.numero}${nom ? `, ${nom}` : ""}`, sous: `Même montant, émise le ${jourEcrit(s.date)}${verifier}`, sure };
  if (s.type === "DEPENSE") return { titre: nom, sous: `Facture à payer du même montant${verifier}`, sure };
  return { titre: nom, sous: `Déjà aux livres le ${jourEcrit(s.date)}, même montant${verifier}`, sure };
}

// ---------- Les écritures ----------
// Une description sans ses petites images ni ce que la source dit déjà :
// « Paiement — Hydro-Québec — 🏦 Virement » → « Hydro-Québec, virement »
export function texteEcriture(description) {
  const morceaux = String(description).replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "").split(" — ").map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
  if (morceaux.length > 1 && ["Paiement", "Dépense"].includes(morceaux[0])) morceaux.shift();
  const dernier = morceaux.at(-1);
  if (morceaux.length > 1 && /^(Virement|Comptant|Chèque|Carte de (débit|crédit)|Autre)$/.test(dernier)) morceaux[morceaux.length - 1] = dernier.toLowerCase();
  return morceaux.join(", ");
}
// D'où vient une écriture : sa source sans « _CORRECTION »
export const SOURCES = {
  FACTURE_EMISE: ["Facture", "document", VERT], FACTURE_PAYEE: ["Paiement d'un client", "banque", BLEU], DEPENSE_RECUE: ["Dépense", "boite", ORANGE], DEPENSE_PAYEE: ["Paiement d'un fournisseur", "banque", BLEU],
  PAIE: ["Paie", "calculatrice", MAUVE], REMISE_GOUVERNEMENTALE: ["Remise", "banque", MAUVE], TRANSACTION_BANCAIRE: ["Banque", "echange", BLEU], MANUEL: ["À la main", "crayon", "#7b8494"], OUVERTURE: ["Solde d'ouverture", "drapeau", "#7b8494"],
  AMORTISSEMENT: ["Amortissement", "tendance", "#7b8494"], IMMOBILISATION_ACQUISE: ["Équipement", "outils", ORANGE], VENTE_VEHICULE_EMISE: ["Vente de véhicule", "vehicule", VERT], VENTE_VEHICULE_PAYEE: ["Paiement d'un client", "banque", BLEU],
  DEPOT_CLIENT: ["Dépôt d'un client", "banque", BLEU], CREDIT_CLIENT: ["Crédit d'un client", "cadeau", VERT], FRAIS_STRIPE: ["Frais de carte", "etiquette", ORANGE], ALIGNEMENT_INVENTAIRE: ["Ajustement d'inventaire", "boite", "#7b8494"], ALIGNEMENT_VEHICULES: ["Ajustement des véhicules", "vehicule", "#7b8494"],
};
export function sourceEcriture(source) {
  const cle = String(source || "MANUEL").replace(/_CORRECTION$/, ""), corrigee = cle !== (source || "MANUEL");
  const [nom, icone, couleur] = SOURCES[cle] || [/PAIEMENT$/.test(cle) ? "Paiement" : "Facturation", /PAIEMENT$/.test(cle) ? "banque" : "document", /PAIEMENT$/.test(cle) ? BLEU : VERT];
  return { cle, nom: corrigee ? `Correction, ${nom.toLowerCase()}` : nom, icone: corrigee ? "echange" : icone, couleur, corrigee, main: cle === "MANUEL" };
}

// Le calendrier comptable d'une petite entreprise au Québec : un rappel par
// mois (exercice qui suit l'année civile ; TPS et TVQ produites par
// trimestre : déclaration due un mois après la fin du trimestre)
export const CONSEILS_MOIS_COMPTA = [
  { texte: "Avant de fermer décembre : entre les dernières factures de l'an dernier et concilie le relevé du 31 décembre.", href: `${C}/procedure`, lien: "Procédure de fermeture" },
  { texte: "Les T4 et les relevés 1 se remettent au plus tard le dernier jour de février : les retenues de l'an dernier doivent toutes être remises.", href: `${C}/remise-gouvernementale`, lien: "Remises à payer" },
  { texte: "Classe tes dépenses en fixes ou variables, dans tes comptes : le seuil de rentabilité en dépend.", href: `${C}?vue=comptes`, lien: "Mes comptes" },
  { texte: "TPS et TVQ du premier trimestre : la déclaration est due au plus tard le 30 avril si tu les produis par trimestre.", href: `${C}/remise-gouvernementale`, lien: "Remises à payer" },
  { texte: "Concilie chaque compte de banque tous les mois : un écart repéré tôt se règle en cinq minutes.", href: `${C}/rapprochement`, lien: "Conciliation bancaire" },
  { texte: "Mi-année : compare l'état des résultats à celui de l'an dernier et ajuste tes prévisions pour l'automne.", href: `${C}/previsions`, lien: "Prévisions de trésorerie" },
  { texte: "TPS et TVQ du deuxième trimestre : la déclaration est due au plus tard le 31 juillet si tu les produis par trimestre.", href: `${C}/remise-gouvernementale`, lien: "Remises à payer" },
  { texte: "Même en vacances, les retenues sur la paie se remettent en général au plus tard le 15 du mois qui suit la paie.", href: `${C}/remise-gouvernementale`, lien: "Remises à payer" },
  { texte: "Rentrée : passe en revue les comptes à payer et les échéances de l'automne.", href: `${C}/comptes-a-payer`, lien: "Comptes à payer" },
  { texte: "TPS et TVQ du troisième trimestre : la déclaration est due au plus tard le 31 octobre si tu les produis par trimestre.", href: `${C}/remise-gouvernementale`, lien: "Remises à payer" },
  { texte: "Prépare la fin d'année : équipement acheté cette année inscrit aux immobilisations, amortissement à jour.", href: `${C}/immobilisations`, lien: "Immobilisations" },
  { texte: "Fin d'année : concilie chaque compte au 31 décembre et garde les relevés ; la fermeture viendra avec les dernières factures.", href: `${C}/rapprochement`, lien: "Conciliation bancaire" },
];

// ---------- L'adresse ----------

const VUES_ADRESSE = { mois: "MOIS", comptes: "COMPTES", ecritures: "ECRITURES" };

// Ce que demande l'adresse. params : URLSearchParams. precis : elle nomme une
// chose en particulier, son aperçu s'ouvre
export function departCompta(params) {
  const lire = (cle) => params.get(cle) || null, vue = VUES_ADRESSE[lire("vue")] || "AFAIRE";
  const d = { vue, voir: lire("voir"), mois: lire("mois"), annee: lire("annee"), compte: lire("compte"), ecriture: lire("ecriture") };
  return { ...d, precis: !!{ AFAIRE: d.voir, MOIS: d.mois, COMPTES: d.compte, ECRITURES: d.ecriture }[vue] };
}

// L'adresse de ce qu'on regarde : choisi ne s'y met que si son aperçu est
// ouvert, pour qu'au téléphone « Retour » ne le rouvre pas par-dessus la page
export function adresseCompta({ vue, ouvert, voir, mois, annee, compte, ecriture }) {
  const o = (v) => (ouvert ? v : null);
  const params = { AFAIRE: { voir: o(voir) }, MOIS: { vue: "mois", mois: o(mois), annee: ouvert ? null : annee }, COMPTES: { vue: "comptes", compte: o(compte), mois }, ECRITURES: { vue: "ecritures", mois, ecriture: o(ecriture) } }[vue];
  return new URLSearchParams(Object.entries(params).filter(([, v]) => v).map(([cle, v]) => [cle, String(v)])).toString();
}
