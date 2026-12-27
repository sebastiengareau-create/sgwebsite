// Accueil des Employés (/gerant/employes), sans base de données : où en est
// chacun (au travail, en pause, journée finie, à vérifier), ce qu'il fait, ses
// heures du jour et de la semaine, sa journée heure par heure, sa sortie
// oubliée, les fiches du vestiaire et la phrase de l'en-tête. Les faits
// viennent de lib/tableauEmployes.js. Client et serveur. Vérifié par
// npm run test:garage.

import { pluriel } from "./bonsVisuel";
import { enHeures, heureDecimale, heuresDuJour, dinerDuJour, libelleHeure } from "./calendrierVisuel";
import { roleAuPluriel } from "./equipeVisuel";
import { cleJourQuebec, decalerCle } from "./regroupementDates";
import { vignetteTravail } from "./visuelBon";

// Adresse de sa photo (lib/photoEmploye.js) ; photoLe : sa date, pour recharger
// l'image quand elle change
export const urlPhotoEmploye = (e) => `/api/employes/${e.id}/photo?v=${encodeURIComponent(e.photoLe)}`;

const HEURE_MS = 3600000;
const espace = (texte) => texte.replace(/ /g, "\u00a0");
const majuscule = (texte) => texte.charAt(0).toUpperCase() + texte.slice(1);
const enDate = (cle) => new Date(`${cle}T12:00:00Z`);
const format = (options) => { const f = new Intl.DateTimeFormat("fr-CA", { timeZone: "UTC", ...options }); return (cle) => f.format(enDate(cle)); };
const JOUR = format({ weekday: "long" }), JOUR_COURT = format({ weekday: "short" }), QUANTIEME = format({ day: "numeric", month: "long" });

// ---------- Où en est chacun ----------
// classe : .facture-statut ; casier : la couleur de sa fiche (.papier.casier).
// FINI : sorti, avec le Pointage de quart ; LIBRE : sans lui, plus rien de
// poinçonné, on ne sait pas s'il est parti
export const ETATS_EMPLOYE = {
  VOIR: { nom: "À vérifier", icone: "alerte", couleur: "#d64545", classe: "retard", casier: "voir" },
  LA: { nom: "Au travail", icone: "crochet", couleur: "#2f8f4f", classe: "payee", casier: "" },
  PAUSE: { nom: "En pause", icone: "horloge", couleur: "#c98a0c", classe: "attente", casier: "pause" },
  LIBRE: { nom: "Rien en cours", icone: "horloge", couleur: "#7b8494", classe: "annulee", casier: "pas" },
  FINI: { nom: "Journée finie", icone: "sortie", couleur: "#3b74c9", classe: "retour", casier: "fini" },
  PAS: { nom: "Pas au poste", icone: "horloge", couleur: "#7b8494", classe: "annulee", casier: "pas" },
  SANS: { nom: "Sans poinçon", icone: "personne", couleur: "#7b8494", classe: "annulee", casier: "pas" },
  OFF: { nom: "Désactivé", icone: "bloque", couleur: "#7b8494", classe: "annulee", casier: "pas" },
};
export const ORDRE_ETATS = ["VOIR", "LA", "PAUSE", "LIBRE", "FINI", "PAS", "SANS", "OFF"];

// Ce qui est poinçonné en ce moment : un bon d'abord, puis une tâche interne,
// une pause ou un dîner, son quart. e.journee : [{ genre : bon | interne |
// pause | poste, debut, fin (null : en cours), … }]
const RANG = ["bon", "interne", "pause", "poste"];
export function enCours(e) {
  return (e.journee || []).filter((s) => !s.fin).sort((a, b) => RANG.indexOf(a.genre) - RANG.indexOf(b.genre) || new Date(b.debut) - new Date(a.debut))[0] || null;
}
export function etatEmploye(e, { quarts = false } = {}) {
  if (!e.actif) return "OFF";
  const cours = enCours(e);
  if (cours) return cours.genre === "pause" ? "PAUSE" : "LA";
  if (e.journee?.length) return quarts ? "FINI" : "LIBRE";
  return e.dernier ? "PAS" : "SANS";
}
// Sa place dans la liste : ce qui est à vérifier passe avant tout
export const groupeEmploye = (e, regles) => (e.oublis?.length ? "VOIR" : etatEmploye(e, regles));

// ---------- Heures ----------
// La semaine de la paie, du dimanche au samedi : les heures au-delà de 40 se
// calculent sur elle (lib/heuresPaie.js, Feuilles de temps)
export function semaineDePaie(cle) {
  const dimanche = decalerCle(cle, -enDate(cle).getUTCDay());
  return Array.from({ length: 7 }, (_, i) => decalerCle(dimanche, i));
}
// Les jours à montrer : ceux où le commerce ouvre et ceux où quelqu'un a
// travaillé ; rien de réglé : du lundi au vendredi
export function joursMontres(semaine, heures, employes) {
  const ouverts = semaine.filter((j) => heuresDuJour(heures, j));
  return semaine.filter((j) => (ouverts.length ? ouverts.includes(j) : ![0, 6].includes(enDate(j).getUTCDay())) || employes.some((e) => e.jours?.[j]?.h > 0));
}
// Ses heures d'un jour ; celles qui courent encore avancent depuis le
// chargement de la page (charge)
export function heuresJour(e, cle, { charge, maintenant = new Date() } = {}) {
  const jour = e.jours?.[cle];
  if (!jour) return 0;
  return jour.h + (jour.vif && charge ? Math.max(0, new Date(maintenant) - new Date(charge)) / HEURE_MS : 0);
}
export const heuresJours = (e, cles, temps) => cles.reduce((t, cle) => t + heuresJour(e, cle, temps), 0);
// 2.35 → « 2 h 21 » ; moins d'une heure : « 25 min »
export const texteHeures = (heures) => (heures > 0 && Math.round(heures * 60) < 60 ? espace(`${Math.max(1, Math.round(heures * 60))} min`) : libelleHeure(Math.max(0, heures)));
export const heureDe = (instant) => libelleHeure(Math.floor(heureDecimale(instant) * 60 + 1e-6) / 60);

// La part du temps passée sur les bons, chez ceux qui y travaillent : {
// part (en %, null : personne), siens : [{ id, nom, part }] }
export function partSurLesBons(employes, cles) {
  const siens = employes.map((e) => {
    const jours = cles.map((c) => e.jours?.[c]).filter(Boolean);
    return { id: e.id, nom: e.nom, bons: jours.reduce((t, j) => t + (j.b || 0), 0), total: jours.reduce((t, j) => t + Math.max(j.h, j.b || 0), 0) };
  }).filter((x) => x.bons > 0);
  const total = siens.reduce((t, x) => t + x.total, 0);
  return { part: total ? Math.round((siens.reduce((t, x) => t + x.bons, 0) / total) * 100) : null, siens: siens.map(({ id, nom, bons, total: t }) => ({ id, nom, part: Math.round((bons / t) * 100) })) };
}

// ---------- Sa journée, heure par heure ----------
// De quelle heure à quelle heure la montrer : une heure autour des heures
// ouvertes, élargie à ce qui est poinçonné ou prévu. → { debut, fin, diner }
export function fenetreJournee(cle, { heures, diner }, employes, maintenant = new Date()) {
  const ouvre = heuresDuJour(heures, cle);
  let debut = ouvre ? enHeures(ouvre.ouverture) - 1 : 7, fin = ouvre ? enHeures(ouvre.fermeture) + 1 : 18;
  for (const e of employes) {
    for (const s of e.journee || []) { debut = Math.min(debut, heureDecimale(s.debut)); fin = Math.max(fin, heureDecimale(s.fin || maintenant)); }
    for (const p of e.prevus || []) { const d = heureDecimale(p.debut); debut = Math.min(debut, d); fin = Math.max(fin, d + p.duree); }
  }
  return { debut: Math.max(0, Math.floor(debut)), fin: Math.min(24, Math.ceil(fin)), diner: dinerDuJour(ouvre, diner) };
}

// ---------- Ce qu'il fait ----------
const travailDe = (s) => s.travail || (s.genre === "interne" ? "Tâche interne" : "Travail sur un bon");
const surLeBon = (s) => [s.bon && `Bon ${s.bon.numero}`, s.vehicule].filter(Boolean).join(", ");
// « aujourd'hui », « hier », « lundi », « le 4 janvier »
export function quandJour(cle, aujourdhui) {
  if (cle === aujourdhui) return "aujourd'hui";
  if (cle === decalerCle(aujourdhui, -1)) return "hier";
  return cle > decalerCle(aujourdhui, -7) ? JOUR(cle) : `le ${QUANTIEME(cle)}`;
}
// → { titre, sous, image (vignette du travail) ou icone }
export function texteFait(e, { quarts = false, vr = false, maintenant = new Date() } = {}) {
  const etat = etatEmploye(e, { quarts }), cours = enCours(e);
  if (cours?.genre === "bon") {
    const autres = new Set(e.journee.filter((s) => !s.fin && s.genre === "bon").map((s) => s.bon?.numero)).size - 1;
    return { titre: travailDe(cours), sous: `${surLeBon(cours)}${autres > 0 ? `, et ${pluriel(autres, "autre")}` : ""}`, image: vignetteTravail(cours.travail, vr) };
  }
  if (cours) {
    const [titre, icone] = cours.genre === "interne" ? [travailDe(cours), "outils"] : cours.genre === "pause" ? [cours.diner ? "Au dîner" : "En pause", "horloge"] : ["En poste", "personne"];
    return { titre, sous: `Depuis ${heureDe(cours.debut)}`, icone };
  }
  if (etat === "FINI" || etat === "LIBRE") {
    const fin = e.journee.reduce((t, s) => Math.max(t, +new Date(s.fin)), 0);
    return etat === "FINI" ? { titre: "Journée finie", sous: `Sortie à ${heureDe(fin)}`, icone: "sortie" } : { titre: "Rien en cours", sous: `Dernier poinçon à ${heureDe(fin)}`, icone: "horloge" };
  }
  if (etat === "PAS") {
    const attendu = (e.prevus || []).find((p) => new Date(p.debut) > maintenant);
    return { titre: "Pas au poste", sous: attendu ? `Un travail prévu à ${heureDe(attendu.debut)}` : `Dernier poinçon ${quandJour(e.dernier, cleJourQuebec(maintenant))}`, icone: "sortie" };
  }
  return etat === "OFF" ? { titre: "Compte désactivé", sous: "Ne peut plus se connecter", icone: "bloque" } : { titre: "Aucun poinçon", sous: "Depuis plus d'une semaine", icone: "personne" };
}

// Le travail en cours et le temps prévu : { fait, prevu, reste (négatif : de
// trop), part } en heures, ou null. t : { fait (déjà terminé, tout le monde),
// actifs : [débuts des chronos], prevu }
export function tempsDuTravail(t, maintenant = new Date()) {
  if (!t?.prevu) return null;
  const fait = t.fait + t.actifs.reduce((s, d) => s + Math.max(0, new Date(maintenant) - new Date(d)) / HEURE_MS, 0);
  return { fait, prevu: t.prevu, reste: t.prevu - fait, part: Math.min(100, (fait / t.prevu) * 100) };
}

// ---------- Une sortie oubliée ----------
// oubli : { genre : quart | bon | interne, id, jour, debut, fin (null :
// toujours ouvert ; pour un quart, celle mise toute seule), travail, numero,
// ferme (heure de fermeture ce jour-là), poincons : [{ genre, id, debut }]
// restés ouverts dans le même quart, à fermer avec lui }
const deJour = (cle, aujourdhui) => { const q = quandJour(cle, aujourdhui); return /^(hier|aujourd'hui)$/.test(q) ? `d'${q}` : q.startsWith("le ") ? `du ${q.slice(3)}` : `de ${q}`; };
const dernierDebut = (oubli) => [oubli, ...oubli.poincons].reduce((t, p) => Math.max(t, +new Date(p.debut)), 0);
export function texteOubli(oubli, aujourdhui) {
  const quand = quandJour(oubli.jour, aujourdhui), de = deJour(oubli.jour, aujourdhui), entree = heureDe(oubli.debut), fin = oubli.fin && heureDe(oubli.fin);
  if (oubli.genre === "quart") {
    return {
      court: `Sortie ${de} oubliée`, titre: `Sa sortie ${de} est oubliée`, action: `Corriger sa sortie ${de}`,
      texte: [`Entrée ${quand} à ${entree}.`, fin ? `La sortie a été mise à ${fin}, la fin de son dernier travail.` : "Aucune sortie poinçonnée depuis.", oubli.poincons.length && `Un poinçon commencé à ${heureDe(dernierDebut(oubli))} tourne encore.`].filter(Boolean).join(" "),
    };
  }
  const quoi = [oubli.numero && `Bon ${oubli.numero}`, oubli.travail].filter(Boolean).join(", ") || "Tâche interne";
  const plusTard = fin && cleJourQuebec(oubli.fin) !== oubli.jour ? `${quandJour(cleJourQuebec(oubli.fin), aujourdhui)} ` : "";
  return {
    court: `Poinçon ${de} à vérifier`, titre: `Son poinçon ${de} est à vérifier`, action: `Corriger son poinçon ${de}`,
    texte: `${quoi}. Commencé ${quand} à ${entree}, ${fin ? `terminé ${plusTard}à ${fin}, soit ${texteHeures((new Date(oubli.fin) - new Date(oubli.debut)) / HEURE_MS)}` : "toujours en marche"}.`,
  };
}
// La fin choisie (« 17:00 ») : le même jour, ou le lendemain si elle est avant
// l'entrée (quart de soir). → « AAAA-MM-JJTHH:MM »
export function finChoisie(oubli, heure) {
  const debut = dernierDebut(oubli), jour = cleJourQuebec(debut);
  return `${enHeures(heure) > heureDecimale(debut) ? jour : decalerCle(jour, 1)}T${heure}`;
}
// La fin déjà mise peut être confirmée telle quelle, sauf si un travail a été
// commencé après elle
export const finConfirmable = (oubli) => !!oubli.fin && new Date(oubli.fin) > dernierDebut(oubli);
// L'heure à offrir d'un clic : la fermeture ce jour-là, sauf si elle est avant
// l'entrée ou déjà la fin mise ; sinon null
export function finProposee(oubli) {
  if (!oubli.ferme || enHeures(oubli.ferme) <= heureDecimale(dernierDebut(oubli))) return null;
  const pareille = oubli.fin && cleJourQuebec(oubli.fin) === oubli.jour && Math.abs(heureDecimale(oubli.fin) - enHeures(oubli.ferme)) < 1 / 12;
  return pareille ? null : oubli.ferme;
}

// ---------- L'équipe ----------
// Les rôles présents, dans l'ordre reçu : [{ role, nom : « Mécaniciens », n }]
export function rolesEquipe(employes, nomsRoles) {
  return Object.keys(nomsRoles).map((role) => ({ role, n: employes.filter((e) => e.role === role).length })).filter((r) => r.n > 0)
    .map((r) => ({ ...r, nom: majuscule(roleAuPluriel(nomsRoles[r.role], r.n)) }));
}
// Depuis combien de temps : « 5 ans », « 2 mois », « ce mois-ci » ; null : date
// inconnue ou à venir. embauche, aujourdhui : « AAAA-MM-JJ »
export function anciennete(embauche, aujourdhui) {
  if (!embauche || embauche > aujourdhui) return null;
  const [a, m, j] = embauche.split("-").map(Number), [a2, m2, j2] = aujourdhui.split("-").map(Number);
  const mois = (a2 - a) * 12 + m2 - m - (j2 < j ? 1 : 0);
  return mois >= 12 ? pluriel(Math.floor(mois / 12), "an") : mois > 0 ? espace(`${mois} mois`) : "moins d'un mois";
}

// Le prénom de chacun ; deux pareils gardent l'initiale du nom
export function avecPrenoms(employes) {
  const mots = (e) => e.nom.trim().split(/\s+/), n = {};
  for (const e of employes) if (e.actif) n[mots(e)[0]] = (n[mots(e)[0]] || 0) + 1;
  return employes.map((e) => { const m = mots(e); return { ...e, prenom: n[m[0]] > 1 && m.length > 1 ? `${m[0]} ${m[m.length - 1][0]}.` : m[0] }; });
}

// Les fiches sur les casiers : ce qui est à vérifier, puis ceux qui sont là,
// ceux dont la journée est finie, les autres
const ORDRE_CASIERS = ["VOIR", "PAUSE", "LA", "LIBRE", "FINI", "PAS", "SANS"];
export function ordreCasiers(employes, regles) {
  const rang = (e) => ORDRE_CASIERS.indexOf(groupeEmploye(e, regles)) + (enCours(e)?.genre === "bon" ? 0 : 0.5);
  return employes.filter((e) => e.actif).map((e, i) => [e, i]).sort(([a, i], [b, j]) => rang(a) - rang(b) || i - j).map(([e]) => e);
}
// Ce qui est imprimé sur la fiche d'un casier (Papier, BandeauPhoto.js).
// regles : { pointage, quarts, vr, nomsRoles }
export function ficheCasier(e, { aujourdhui, temps, ...regles }) {
  const long = e.prenom.length > 8 ? " long" : ""; // en plus petit : « Marc-André »
  if (!regles.pointage) return { genre: `casier${long}`, entete: regles.nomsRoles[e.role], nom: e.prenom, detail: e.assignation, note: e.telephone, pied: [e.numero ? `No\u00a0${numeroCourt(e.numero)}` : "", ""] };
  const groupe = groupeEmploye(e, regles), { nom, casier } = ETATS_EMPLOYE[groupe], cours = enCours(e), fait = texteFait(e, { ...regles, maintenant: temps.maintenant });
  const heures = heuresJour(e, aujourdhui, temps);
  const base = { genre: `${`casier ${casier}`.trim()}${long}`, entete: nom, nom: e.prenom, pied: [heures ? texteHeures(heures) : "—", e.assignation || regles.nomsRoles[e.role]] };
  if (groupe === "VOIR") return { ...base, detail: texteOubli(e.oublis[0], aujourdhui).court };
  if (groupe === "PAUSE") {
    const avant = [...e.journee].reverse().find((s) => s.genre === "bon" || s.genre === "interne");
    return { ...base, entete: `${fait.titre}, ${heureDe(cours.debut)}`, detail: avant ? travailDe(avant) : "Retour attendu", note: avant?.vehicule };
  }
  if (groupe === "SANS") return { ...base, detail: fait.sous };
  return cours?.genre === "bon" ? { ...base, detail: fait.titre, note: cours.vehicule || fait.sous } : { ...base, detail: fait.titre === nom ? fait.sous : fait.titre, note: fait.titre === nom ? undefined : fait.sous };
}
// « EMP-0104 » → « 104 »
export const numeroCourt = (numero) => String(numero || "").replace(/^EMP-0*(?=\d)/i, "");

// Phrase de l'en-tête. employes : les actifs ; regles : { pointage, quarts,
// nomsRoles }
const enListe = (noms) => (noms.length > 1 ? `${noms.slice(0, -1).join(", ")} et ${noms[noms.length - 1]}` : noms[0]);
export function phraseEmployes(employes, { aujourdhui, ...regles }) {
  if (!employes.length) return "Aucun employé encore : ajoute le premier compte.";
  if (!regles.pointage) return `${pluriel(employes.length, "employé")} : ${enListe(rolesEquipe(employes, regles.nomsRoles).map((r) => `${r.n}\u00a0${r.nom.toLowerCase()}`))}.`;
  const etats = employes.map((e) => [e, etatEmploye(e, regles)]), noms = (code) => etats.filter(([, x]) => x === code).map(([e]) => e.prenom);
  const la = noms("LA"), pause = noms("PAUSE"), oublis = employes.filter((e) => e.oublis?.length);
  const dit = (l, quoi) => `${l.length > 3 ? `${l.length} personnes` : enListe(l)} ${l.length > 1 ? "sont" : "est"} ${quoi}`;
  const morceaux = [la.length && dit(la, "au travail"), pause.length && dit(pause, "en pause")].filter(Boolean);
  const present = morceaux.length ? `${morceaux.join(", ")}.` : "Personne n'est au travail en ce moment.";
  if (!oublis.length) return present;
  const [e] = oublis, [oubli] = e.oublis, quoi = oubli.genre === "quart" ? "La sortie" : "Le poinçon";
  return `${present} ${oublis.length > 1 ? `${oublis.length} poinçons oubliés sont à vérifier.` : `${quoi} de ${e.prenom}, ${quandJour(oubli.jour, aujourdhui)}, est à vérifier.`}`;
}

// La phrase de sa fiche : ce qu'il fait, sa semaine, ce qui est à corriger
export function phraseFiche(e, { aujourdhui, semaine, temps, ...regles }) {
  if (!e.actif) return "Compte désactivé : cette personne ne peut plus se connecter.";
  if (!regles.pointage) return [regles.nomsRoles[e.role], e.assignation].filter(Boolean).join(", ");
  const fait = texteFait(e, { ...regles, maintenant: temps.maintenant }), heures = heuresJours(e, semaine, temps);
  const sous = fait.sous.charAt(0).toLowerCase() + fait.sous.slice(1);
  return `${majuscule(fait.titre)}, ${sous}. ${heures ? `${majuscule(texteHeures(heures))} cette semaine.` : "Aucune heure cette semaine."}${e.oublis?.length ? ` ${texteOubli(e.oublis[0], aujourdhui).court}.` : ""}`;
}

// ---------- Dates des colonnes ----------
export const jourCourt = JOUR_COURT; // « lun. »
export const jourLong = JOUR; // « lundi »
export const quantieme = (cle) => Number(cle.slice(8));
// « 11 au 15 janvier », « 29 mars au 2 avril »
export function titreSemaine(cles) {
  const [a, b] = [cles[0], cles[cles.length - 1]];
  return `${a.slice(5, 7) === b.slice(5, 7) ? quantieme(a) : QUANTIEME(a)} au ${QUANTIEME(b)}`;
}

// ---------- Prochaine paie ----------
// lots : les paies régulières, la plus récente d'abord : [{ numero, prevue
// (« AAAA-MM-JJ » ou null), brouillon, n (employés), net }]. La prochaine :
// celle d'un lot déjà créé, sinon la suite des deux dernières si elles suivent
// un rythme. → { jour, n, etat : BROUILLON | PRETE | FAIRE }, ou null
export function prochainePaie(lots, aujourdhui) {
  const dates = lots.filter((l) => l.prevue);
  const creee = dates.filter((l) => l.prevue >= aujourdhui).sort((a, b) => a.prevue.localeCompare(b.prevue))[0];
  if (creee) return { jour: creee.prevue, n: creee.n, etat: creee.brouillon ? "BROUILLON" : "PRETE" };
  const [a, b] = dates;
  const ecart = a && b ? Math.round((enDate(a.prevue) - enDate(b.prevue)) / 86400000) : 0;
  if (![7, 14, 15, 16].includes(ecart)) return null;
  const jour = decalerCle(a.prevue, ecart);
  return jour >= aujourdhui ? { jour, n: a.n, etat: "FAIRE" } : null;
}
// « Jeudi 14 », « Aujourd'hui », « Demain »
export function jourDePaie(cle, aujourdhui) {
  if (cle === aujourdhui) return "Aujourd'hui";
  return cle === decalerCle(aujourdhui, 1) ? "Demain" : majuscule(espace(`${JOUR(cle)} ${quantieme(cle)}`));
}
