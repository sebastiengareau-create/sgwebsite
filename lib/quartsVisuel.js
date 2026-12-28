// Visuel des feuilles de temps (module Pointage de quart), sans base de
// données : l'état de la période et de chaque feuille, ce qu'il reste à
// corriger ou à vérifier, les heures à payer, les jours montrés, la phrase de
// l'en-tête, la journée heure par heure et les corrections en clair. Les
// feuilles viennent de chargerFeuillesTemps (lib/quarts.js). Client et
// serveur. Vérifié par npm run test:garage.

import { pluriel } from "./bonsVisuel";
import { enHeures, heureDecimale, heuresDuJour, libelleHeure } from "./calendrierVisuel";
import { heureDe, texteHeures } from "./employesVisuel";
import { prenomDe } from "./equipeVisuel";
import { decalerCle } from "./regroupementDates";

const FUSEAU = "America/Toronto";
export const SEMAINE_NORMALE = 40;
export const COULEURS_QUART = { TRAVAIL: "#2f8f4f", DINER: "#d9a441", PAUSE: "#3b74c9" };
export const LIBELLES_QUART = { TRAVAIL: "Travail", DINER: "Dîner", PAUSE: "Pause" };

const r2 = (n) => Math.round(n * 100) / 100;
const somme = (l) => l.reduce((t, x) => t + x, 0);
const espace = (texte) => texte.replace(/ /g, "\u00a0");
const majuscule = (texte) => texte.charAt(0).toUpperCase() + texte.slice(1);
const enDate = (cle) => new Date(`${cle}T12:00:00Z`);
const jourSemaine = (cle) => enDate(cle).getUTCDay();
const format = (options) => { const f = new Intl.DateTimeFormat("fr-CA", { timeZone: "UTC", ...options }); return (cle) => f.format(enDate(cle)); };
const NOM_JOUR = format({ weekday: "long" }), MOIS = format({ month: "long" }), MOIS_COURT = format({ month: "short" });

// ---------- Dates ----------
export const quantieme = (cle) => (Number(cle.slice(8)) === 1 ? "1er" : String(Number(cle.slice(8))));
export const jourDit = (cle) => espace(`${NOM_JOUR(cle)} ${quantieme(cle)}`); // « jeudi 7 »
export const jourComplet = (cle) => `${jourDit(cle)}\u00a0${MOIS(cle)}`; // « jeudi 7 janvier »
export const dateDite = (cle) => espace(`${quantieme(cle)} ${MOIS(cle)}`); // « 7 janvier »
// « 27 déc. au 9 janv. », « 3 au 9 janvier »
// court : le mois abrégé même quand il n'est écrit qu'une fois
export function periodeCourte({ debut, fin }, court = false) {
  if (debut === fin) return jourComplet(debut);
  return espace(debut.slice(0, 7) === fin.slice(0, 7) ? `${quantieme(debut)} au ${quantieme(fin)} ${court ? MOIS_COURT(fin) : MOIS(fin)}` : `${quantieme(debut)} ${MOIS_COURT(debut)} au ${quantieme(fin)} ${MOIS_COURT(fin)}`);
}
export const joursDeLaPeriode = (debut, fin) => {
  const jours = [];
  for (let d = debut; d <= fin; d = decalerCle(d, 1)) jours.push(d);
  return jours;
};
const dimancheDe = (cle) => decalerCle(cle, -jourSemaine(cle));

// ---------- Où en est la période ----------
// Approuvée (verrouillée), à corriger ou à approuver (terminée), ou en cours
export function etatPeriode({ verrou = null, terminee = false, bloquantes = 0 }) {
  if (verrou) return { code: "VERROUILLEE", libelle: "Approuvée", couleur: "#2f8f4f" };
  if (terminee && bloquantes > 0) return { code: "A_CORRIGER", libelle: "Terminée, à corriger", couleur: "#d64545" };
  if (terminee) return { code: "A_APPROUVER", libelle: "Terminée, à approuver", couleur: "#c98a0c" };
  return { code: "EN_COURS", libelle: "En cours", couleur: "#3b74c9" };
}

// ---------- Où en est chaque feuille ----------
// CORRIGER : un oubli empêche d'approuver ; VERIFIER : à regarder ; REVOIR : sa
// paie ne correspond plus (signerFeuilles, plus bas) ; COURS : en ordre, la
// période n'est pas finie ; PAYEE : approuvée, et sa paie est faite. classe :
// .facture-statut ; etampe, encre : sur la feuille du bandeau
export const ETATS_FEUILLE = {
  CORRIGER: { nom: "À corriger", groupe: "À corriger avant d'approuver", icone: "alerte", couleur: "#d64545", classe: "retard", etampe: "À CORRIGER", encre: "#c23a32" },
  VERIFIER: { nom: "À vérifier", groupe: "À vérifier", icone: "oeil", couleur: "#c98a0c", classe: "attente", etampe: "À VÉRIFIER", encre: "#a86f05" },
  REVOIR: { nom: "À revoir", groupe: "À revoir dans la paie", icone: "alerte", couleur: "#c98a0c", classe: "attente", etampe: "À REVOIR", encre: "#a86f05" },
  PRETE: { nom: "Prête", groupe: "Prêtes", icone: "crochet", couleur: "#2f8f4f", classe: "payee", etampe: "PRÊTE", encre: "#2b7a45" },
  COURS: { nom: "En ordre", groupe: "En ordre", icone: "crochet", couleur: "#2f8f4f", classe: "payee", etampe: "EN COURS", encre: "#2c5f9e" },
  APPROUVEE: { nom: "Approuvée", groupe: "Approuvées", icone: "cadenas", couleur: "#2f8f4f", classe: "payee", etampe: "APPROUVÉE", encre: "#2b7a45" },
  PAYEE: { nom: "Payée", groupe: "Payées", icone: "crochet", couleur: "#2f8f4f", classe: "payee", etampe: "PAYÉE", encre: "#2b7a45" },
};
export const ORDRE_FEUILLES = ["CORRIGER", "VERIFIER", "REVOIR", "PRETE", "COURS", "APPROUVEE", "PAYEE"];
// periode : etatPeriode
export function etatFeuille(f, periode) {
  const revoir = A_REVOIR.includes(f.paie?.code);
  if (periode.code === "VERROUILLEE") return revoir ? "REVOIR" : f.paie?.code === "PAYEE" ? "PAYEE" : "APPROUVEE";
  return f.nbBloquantes > 0 ? "CORRIGER" : f.nbAnomalies > 0 ? "VERIFIER" : revoir ? "REVOIR" : periode.code === "EN_COURS" ? "COURS" : "PRETE";
}
export function ordonnerFeuilles(feuilles, periode) {
  const rang = (f) => ORDRE_FEUILLES.indexOf(etatFeuille(f, periode));
  return [...feuilles].sort((a, b) => rang(a) - rang(b) || b.heuresSupplementaires - a.heuresSupplementaires || a.employe.nom.localeCompare(b.employe.nom, "fr"));
}

// ---------- Ce qu'il reste à régler ----------
// Les codes d'anomalie de lib/quartsCalculs.js, en clair. geste : SORTIE (la
// sortie à mettre), RETOUR (la fin du dîner), VOIR (accepter ou corriger)
const nomCoupure = (p) => (p?.type === "PAUSE" ? "pause" : "dîner");
const sansFin = (j, p) => `${majuscule(nomCoupure(p))} de ${jourDit(j)} jamais terminé${p?.type === "PAUSE" ? "e" : ""}`;
const PROBLEMES = {
  DEPART_OUBLIE: (j) => ({ geste: "SORTIE", court: `Sortie de ${jourDit(j)} oubliée` }),
  FERME_AUTO: (j) => ({ geste: "SORTIE", court: `Sortie de ${jourDit(j)} oubliée` }),
  COUPURE_OUVERTE: (j, p) => ({ geste: "RETOUR", court: sansFin(j, p) }),
  COUPURE_FERMEE_AUTO: (j, p) => ({ geste: "RETOUR", court: sansFin(j, p) }),
  CHEVAUCHEMENT: (j) => ({ court: `Deux entrées se chevauchent ${jourDit(j)}` }),
  SANS_QUART: (j) => ({ court: `Arrivée de ${jourDit(j)} manquante`, titre: `Son arrivée de ${jourDit(j)} n'est pas poinçonnée`, texte: "Il est payé selon ses travaux, sans le temps entre les deux.", action: `Mettre ses heures de ${NOM_JOUR(j)}`, bouton: "Mettre ses heures" }),
  QUART_LONG: (j) => ({ court: `Plus de 12 heures ${jourDit(j)}`, titre: `Plus de 12 heures de suite ${jourDit(j)}` }),
  TACHE_HORS_QUART: (j) => ({ court: `Travail hors de ses heures ${jourDit(j)}`, titre: `Un travail est poinçonné hors de ses heures ${jourDit(j)}`, texte: "Ce temps-là n'est pas payé." }),
  COUPURE_HORS_QUART: (j, p) => ({ court: `${majuscule(nomCoupure(p))} hors de ses heures ${jourDit(j)}`, titre: `${p?.type === "PAUSE" ? "Sa pause" : "Son dîner"} de ${jourDit(j)} est hors de ses heures` }),
};
// D'abord ce qui bloque l'approbation, puis du plus vieux au plus récent ; dans
// une même journée, le dîner avant la sortie. → [{ cle, jour, code, bloquante,
// geste, court, titre, texte, action, bouton, pointage, j }]
export function problemesFeuille(f) {
  const liste = f.jours.flatMap((j) => j.anomalies.filter((a) => !a.verifie).map((a, i) => {
    const pointage = [...j.quarts, ...j.segments].find((x) => x.id === a.id) || null;
    const texte = PROBLEMES[a.code]?.(j.dateStr, pointage) || { court: a.texte };
    return { cle: `${j.dateStr} ${a.code} ${a.id || i}`, jour: j.dateStr, code: a.code, bloquante: a.bloquante, pointage, j, geste: "VOIR", titre: texte.court, action: `Corriger ses heures de ${NOM_JOUR(j.dateStr)}`, bouton: "Corriger ses heures", ...texte };
  }));
  const debut = (p) => (p.pointage ? +new Date(p.pointage.debut) + (p.geste === "SORTIE" ? 0.5 : 0) : 0);
  const rang = (p) => (p.geste === "RETOUR" ? 0 : 1);
  return liste.sort((a, b) => b.bloquante - a.bloquante || a.jour.localeCompare(b.jour) || rang(a) - rang(b) || debut(a) - debut(b))
    .filter((p, i, l) => l.findIndex((x) => x.jour === p.jour && x.court === p.court) === i);
}
// Sa sortie oubliée, comme à l'accueil des Employés (texteOubli, finProposee) ;
// heures : les heures d'ouverture ; chronos : ses poinçons restés ouverts
export function oubliDeSortie(probleme, heures, chronos = []) {
  const q = probleme.pointage;
  return {
    genre: "quart", id: q.id, jour: probleme.jour, debut: q.debut, fin: q.fin || null, ferme: heuresDuJour(heures || {}, probleme.jour)?.fermeture || null,
    poincons: chronos.filter((c) => c.jour === probleme.jour && new Date(c.debut) >= new Date(q.debut)).map(({ genre, id, debut }) => ({ genre, id, debut })),
  };
}
// Les heures de retour à offrir d'un clic, « HH:MM » : la fin du dîner du
// commerce (Paramètres), et la durée du dîner déduite
const enChamp = (h) => { const m = Math.round(h * 60); return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
export function retoursProposes(coupure, { diner, minutes = 30 } = {}) {
  const debut = heureDecimale(coupure.debut), fins = [];
  if (coupure.type === "DINER" && diner && enHeures(diner.fin) > debut + 0.2 && enHeures(diner.fin) - debut <= 2) fins.push(enHeures(diner.fin));
  const apres = Math.round((debut + (coupure.type === "PAUSE" ? 15 : minutes || 30) / 60) * 12) / 12;
  if (!fins.some((f) => Math.abs(f - apres) < 0.1)) fins.push(apres);
  return fins.filter((f) => f < 24).sort((a, b) => a - b).map(enChamp);
}

// ---------- Heures ----------
export const ferieDuJour = (f, cle) => (f.feries || []).find((x) => x.dateStr === cle) || null;
// Ce qui se paie ce jour-là : le travail, et l'indemnité d'un jour férié
export const heuresDuJourAPayer = (f, j) => j.payees + (ferieDuJour(f, j.dateStr)?.heures || 0);
export const heuresAPayer = (f) => r2(f.total.payees + (f.heuresFeries || 0));
// Heures régulières montrées : tout le travail sauf ce qui est en plus. Une
// journée encore en marche y est déjà (la paie, elle, attend qu'elle finisse).
export const heuresNormalesFaites = (f) => r2(Math.max(0, f.total.payees - f.heuresSupplementaires));

// La part du temps passée sur les bons — sans bons, sur les tâches —, chez ceux
// qui y travaillent. → { part (en %, null : personne), siens : [{ id, nom, part }] }
export function partDuTravail(feuilles, bons = true) {
  const siens = feuilles.map((f) => ({ id: f.employe.id, nom: f.employe.nom, fait: bons ? f.total.bons : f.total.internes, base: Math.max(f.total.payees, f.total.bons + f.total.internes) })).filter((x) => x.fait > 0);
  const base = somme(siens.map((x) => x.base));
  return { part: base ? Math.round((somme(siens.map((x) => x.fait)) / base) * 100) : null, siens: siens.map(({ id, nom, fait, base: b }) => ({ id, nom, part: Math.round((fait / b) * 100) })) };
}
export function totauxFeuilles(feuilles) {
  const t = {
    aPayer: r2(somme(feuilles.map(heuresAPayer))), payees: r2(somme(feuilles.map((f) => f.total.payees))), feries: r2(somme(feuilles.map((f) => f.heuresFeries || 0))),
    sup: r2(somme(feuilles.map((f) => f.heuresSupplementaires))), anomalies: somme(feuilles.map((f) => f.nbAnomalies)), bloquantes: somme(feuilles.map((f) => f.nbBloquantes)),
    corriger: feuilles.filter((f) => f.nbBloquantes > 0), verifier: feuilles.filter((f) => !f.nbBloquantes && f.nbAnomalies > 0),
    enCours: feuilles.filter((f) => f.jours.some((j) => j.enCours)),
  };
  return t;
}

// ---------- Les jours montrés ----------
// Ceux où le commerce ouvre (rien de réglé : du lundi au vendredi) et ceux où
// quelqu'un a pointé ou est payé, par semaine du dimanche au samedi.
// → [{ dimanche, titre, court, jours : [clés] }]
export function semainesMontrees(feuilles, { debut, fin }, heures = {}) {
  const jours = joursDeLaPeriode(debut, fin), ouverts = new Set(jours.filter((j) => heuresDuJour(heures || {}, j)));
  const servi = new Set(feuilles.flatMap((f) => [...f.jours.filter((j) => j.quarts.length || j.segments.length || j.payees > 0 || j.anomalies.length).map((j) => j.dateStr), ...(f.feries || []).filter((x) => x.heures > 0).map((x) => x.dateStr)]));
  const semaines = new Map();
  for (const j of jours) {
    const dimanche = dimancheDe(j);
    if (!semaines.has(dimanche)) semaines.set(dimanche, []);
    if (servi.has(j) || (ouverts.size ? ouverts.has(j) : ![0, 6].includes(jourSemaine(j)))) semaines.get(dimanche).push(j);
  }
  return [...semaines].filter(([, l]) => l.length).map(([dimanche, l]) => {
    const du = dimanche < debut ? debut : dimanche, samedi = decalerCle(dimanche, 6), au = samedi > fin ? fin : samedi;
    return { dimanche, titre: `Semaine du ${dateDite(du)}`, court: periodeCourte({ debut: du, fin: au }), jours: l };
  });
}
// Ce qu'une case de jour montre : ton, une classe CSS ; dit, ce qu'on y lit
export function caseDuJour(f, cle, { verrou = false, aujourdhui } = {}) {
  const j = f.jours.find((x) => x.dateStr === cle), ferie = ferieDuJour(f, cle), heures = j ? heuresDuJourAPayer(f, j) : 0;
  const aRegler = verrou || !j ? [] : j.anomalies.filter((a) => !a.verifie);
  const ton = aRegler.some((a) => a.bloquante) ? "rouge" : aRegler.length ? "jaune" : j?.enCours ? "vif" : ferie?.heures > 0 ? "ferie" : heures > 0 ? "" : cle > aujourdhui ? "futur" : "libre";
  return { cle, j, ferie, heures, ton, dit: heures > 0 ? texteHeures(heures) : ton === "rouge" ? "Oubli" : j?.enCours ? "En cours" : aRegler.length ? "À voir" : "–" };
}

// Les petits carrés de sa feuille, dans le bandeau : une rangée par semaine, une
// colonne par jour de la semaine montré. → { colonnes, cases : [{ cle, ton }] }
export function carresFeuille(f, semaines, options) {
  const colonnes = [...new Set(semaines.flatMap((s) => s.jours.map(jourSemaine)))].sort((a, b) => a - b);
  const cases = semaines.flatMap((s) => colonnes.map((n) => {
    const cle = decalerCle(s.dimanche, n), c = s.jours.includes(cle) ? caseDuJour(f, cle, options) : null;
    return { cle, ton: !c || ["libre", "futur"].includes(c.ton) ? "vide" : c.ton || (c.j?.payees > 8.01 ? "plus" : "") };
  }));
  return { colonnes: colonnes.length, cases };
}
export const nomCourt = (complet) => { const nom = complet.replace(/\s*\(.*\)\s*$/, "").trim() || complet, m = nom.split(/\s+/); return nom.length <= 14 || m.length < 2 ? nom : `${m[0]} ${m[m.length - 1][0]}.`; };

// ---------- Le signe de la paie ----------
// paie : où en est la paie de ces dates (lib/paieDesFeuilles.js), ou null.
// { etat : "FAITE" | "PREPARATION" | null, numero, le, versement ; payes,
// traiter, refaire, oublies : [employeId] ; ecarts : [{ employeId, paye,
// maintenant, prime }] }. Chaque feuille reçoit le sien : f.paie = { code, … }
const A_REVOIR = ["ECART", "OUBLIEE", "REFAIRE"];
export function signerFeuilles(feuilles, paie) {
  if (!paie) return feuilles;
  const signe = (id) => {
    if (paie.refaire.includes(id)) return { code: "REFAIRE" };
    const ecart = paie.ecarts.find((e) => e.employeId === id);
    if (ecart) return { code: "ECART", ...ecart };
    return paie.oublies.includes(id) ? { code: "OUBLIEE" } : paie.traiter.includes(id) ? { code: "TRAITER" } : paie.payes.includes(id) ? { code: "PAYEE" } : null;
  };
  return feuilles.map((f) => ({ ...f, paie: signe(f.employe.id) }));
}
const bouge = (e) => Math.abs(e.maintenant - e.paye) > 0.005;
// « 1 h 30 de plus que sa paie »
export const ecartHeures = (e) => `${texteHeures(Math.abs(e.maintenant - e.paye))} de ${e.maintenant > e.paye ? "plus" : "moins"} que sa paie`;
// Des heures (ou une prime) changées après la paie. → { court, titre, texte }
export function ecartEnClair(e) {
  const heures = bouge(e), prime = !!e.prime, montants = prime && e.prime.maintenant !== undefined;
  const dire = (n) => (n > 0 ? dollars(n) : "aucune");
  return {
    court: heures ? ecartHeures(e) : "Sa prime a changé depuis sa paie",
    titre: `${heures ? "Ses heures ont" : "Sa prime a"} changé depuis sa paie`,
    texte: [
      heures && `Sa feuille de temps dit ${texteHeures(e.maintenant)}, sa paie ${texteHeures(e.paye)}.`,
      heures && prime && "Sa prime aussi a changé.",
      montants && `Prime inscrite à sa feuille : ${dire(e.prime.maintenant)} ; dans sa paie : ${dire(e.prime.avant)}.`,
    ].filter(Boolean).join(" "),
  };
}
// Ce qui se lit sous son nom ; null : rien à dire
export function paieEnClair(paie) {
  if (!paie || paie.code === "PAYEE") return null;
  return { ECART: () => ecartEnClair(paie).court, OUBLIEE: () => "Pas dans la paie de cette période", REFAIRE: () => "Sa paie est annulée, à refaire", TRAITER: () => "Sa paie reste à traiter" }[paie.code]();
}
// Ce qui ne va plus entre les feuilles et la paie, en une phrase ; "" sinon
export function phraseARevoir(feuilles) {
  const de = (code) => feuilles.filter((f) => f.paie?.code === code);
  const noms = (l) => enListe(l.slice(0, 3).map((f) => prenomDe(f.employe.nom)).concat(l.length > 3 ? [`${l.length - 3} de plus`] : []));
  const heures = de("ECART").filter((f) => bouge(f.paie)), primes = de("ECART").filter((f) => !bouge(f.paie)), oubliees = de("OUBLIEE"), refaire = de("REFAIRE");
  return [
    heures.length > 0 && `Les heures ${deQui(noms(heures))} ont changé depuis${heures.length === 1 ? ` : ${ecartHeures(heures[0].paie)}` : ""}.`,
    primes.length > 0 && `La prime ${deQui(noms(primes))} a changé${heures.length ? " aussi" : " depuis"}.`,
    oubliees.length > 0 && `${noms(oubliees)} ${oubliees.length > 1 ? "ne sont" : "n'est"} pas dans cette paie.`,
    refaire.length > 0 && `La paie ${deQui(noms(refaire))} est annulée, elle reste à refaire.`,
  ].filter(Boolean).join(" ");
}
// Au journal, quand l'écart est réglé sans refaire la paie : il ne revient que
// si les heures changent encore
export const texteReglee = (e) => [bouge(e) && `${texteHeures(e.maintenant)} à sa feuille, ${texteHeures(e.paye)} dans sa paie`, e.prime && `prime de ${dollars(e.prime.maintenant)}, ${dollars(e.prime.avant)} dans sa paie`].filter(Boolean).join(" ; ");

// ---------- La phrase de l'en-tête ----------
export const enListe = (noms) => (noms.length > 1 ? `${noms.slice(0, -1).join(", ")} et ${noms[noms.length - 1]}` : noms[0]);
export const deQui = (nom) => (/^[aeiouyhàâäéèêëîïôöùûü]/i.test(nom) ? `d'${nom}` : `de ${nom}`);
export const celles = (feuilles) => { const noms = feuilles.map((f) => prenomDe(f.employe.nom)); return noms.length > 3 ? "" : `, ${noms.length > 1 ? "celles" : "celle"} ${enListe(noms.map(deQui))}`; };
const personnes = (n) => pluriel(n, "personne");
// feuilles : signées (signerFeuilles) ; paie : l'accès à la page Paie ; signe :
// où en est la paie de ces dates
export function phraseFeuilles(feuilles, periode, etat, { paie = false, signe = null } = {}) {
  if (!feuilles.length) return `Aucun pointage du ${dateDite(periode.debut)} au ${dateDite(periode.fin)}.`;
  const t = totauxFeuilles(feuilles), total = texteHeures(t.aPayer), aVoir = t.corriger.length ? t.corriger : t.verifier;
  const reste = `${pluriel(aVoir.length, "feuille")} ${t.corriger.length ? `à corriger${etat.code === "EN_COURS" ? "" : " avant d'approuver"}` : "à vérifier"}${celles(aVoir)}`;
  const aRevoir = feuilles.filter((f) => etatFeuille(f, etat) === "REVOIR"), revoir = aRevoir.length > 0 && (etat.code === "VERROUILLEE" || !aVoir.length) && `Il y a ${pluriel(aRevoir.length, "feuille")} à revoir${celles(aRevoir)}.`;
  if (signe?.etat === "FAITE") {
    const faite = `Paie faite le ${dateDite(signe.le)}`;
    if (revoir) return `${faite}. ${revoir}`;
    if (etat.code === "VERROUILLEE") return `${faite} : ${total}, à ${personnes(feuilles.length)}. Elle suit les feuilles approuvées.`;
    return `${faite}. ${aVoir.length ? `Il reste ${reste}.` : etat.code === "EN_COURS" ? `La période finit ${jourComplet(periode.fin)}.` : "Il ne reste qu'à approuver la période."}`;
  }
  if (signe?.etat === "PREPARATION" && etat.code === "VERROUILLEE") return `Période approuvée : ${total} à payer à ${personnes(feuilles.length)}. ${revoir || "La paie est en préparation, il reste à la traiter."}`;
  if (etat.code === "VERROUILLEE") return `Période approuvée : ${total} à payer à ${personnes(feuilles.length)}. Les heures ne bougent plus${paie ? ", la paie peut se faire" : ""}.`;
  if (etat.code === "EN_COURS") return `${total} à payer pour l'instant, à ${personnes(feuilles.length)}. ${aVoir.length ? `Il y a ${reste}.` : `La période finit ${jourComplet(periode.fin)}.`}`;
  if (aVoir.length) return `La période est finie : ${total} à payer. Il reste ${reste}.`;
  return `Tout est en ordre : ${total} à payer à ${personnes(feuilles.length)}${t.sup > 0 ? `, dont ${texteHeures(t.sup)} en plus` : ""}. Il ne reste qu'à approuver.`;
}
// Le téléphone : [la quantité, la suite], en une ligne
export function ligneFeuilles(feuilles, etat, signe = null) {
  if (!feuilles.length) return ["Aucun pointage", "dans cette période"];
  const t = totauxFeuilles(feuilles), n = etat.code === "VERROUILLEE" ? 0 : t.corriger.length || t.verifier.length, revoir = feuilles.filter((f) => etatFeuille(f, etat) === "REVOIR").length;
  if (signe?.etat && !n) return [texteHeures(t.aPayer), `${signe.etat === "FAITE" ? "paie faite" : "à payer, paie en préparation"}${revoir ? `, ${pluriel(revoir, "feuille")} à revoir` : signe.etat === "FAITE" ? ` le ${dateDite(signe.le)}` : ""}`];
  return [texteHeures(t.aPayer), `à payer, ${etat.code === "VERROUILLEE" ? "période approuvée" : n ? `${pluriel(n, "feuille")} à ${t.corriger.length ? "corriger" : "vérifier"}` : etat.code === "EN_COURS" ? "période en cours" : "tout est en ordre"}`];
}

// ---------- Une journée, heure par heure ----------
// Minutes depuis minuit, heure du Québec
const HEURE = new Intl.DateTimeFormat("en-CA", { timeZone: FUSEAU, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export function minutesQuebec(instant) {
  const [h, m] = HEURE.format(new Date(instant)).split(":").map(Number);
  return (h % 24) * 60 + m;
}
// [{ id, type, debut, fin, ouvert, taches }] en minutes ; un quart encore
// ouvert va jusqu'à maintenant s'il est en cours, sinon il est marqué ouvert
// (sortie oubliée) ; sans quart pointé, ses poinçons de tâche (taches). Une fin
// le lendemain s'arrête à minuit.
export function segmentsJour(jour, maintenant = new Date()) {
  const fin = (x, d) => { const f = x.fin ? minutesQuebec(x.fin) : jour.enCours ? minutesQuebec(maintenant) : null; return f == null ? Math.min(d + 45, 24 * 60) : f < d ? 24 * 60 : f; };
  const taches = jour.selonTaches ? (jour.tranchesTaches || []).map((t, i) => ({ id: `t${i}`, type: "TRAVAIL", taches: true, ...t })) : [];
  return [...(jour.quarts || []), ...(jour.segments || []), ...taches]
    .map((x) => { const d = minutesQuebec(x.debut); return { id: x.id, type: x.type, debut: d, fin: fin(x, d), ouvert: !x.fin, taches: !!x.taches }; })
    .sort((a, b) => (a.type === "TRAVAIL" ? 0 : 1) - (b.type === "TRAVAIL" ? 0 : 1) || a.debut - b.debut);
}
// Fenêtre commune de ses journées, en heures pleines : une heure autour des
// heures ouvertes (rien de réglé : de 7 h à 18 h), resserrée pour qui ne
// travaille que le soir, élargie à ses pointages
export function fenetreChronologie(jours, { heures = {}, maintenant = new Date() } = {}) {
  const segments = jours.flatMap((j) => segmentsJour(j, maintenant)), ouvertures = Object.values(heures || {}).filter(Boolean);
  let min = ouvertures.length ? Math.min(...ouvertures.map((h) => enHeures(h.ouverture))) * 60 - 60 : 7 * 60;
  let max = ouvertures.length ? Math.max(...ouvertures.map((h) => enHeures(h.fermeture))) * 60 + 60 : 18 * 60;
  if (segments.length) {
    const premier = Math.min(...segments.map((s) => s.debut)), dernier = Math.max(...segments.map((s) => s.fin));
    if (premier > min + 4 * 60) min = premier - 60;
    min = Math.min(min, premier);
    max = Math.max(max, dernier);
  }
  return { min: Math.max(0, Math.floor(min / 60) * 60), max: Math.min(24 * 60, Math.ceil(max / 60) * 60) };
}

// ---------- Les corrections, en clair ----------
// Le journal garde « Travail · 2026-11-12 07:58 – 16:42 » (decrireQuart,
// decrirePaye, lib/quarts.js). → { type, jour, debut, fin } en texte, ou null
const TYPES = { Travail: "TRAVAIL", Dîner: "DINER", Pause: "PAUSE", "Temps payé": "PAYE" };
const heureEcrite = (h) => (h ? libelleHeure(enHeures(h)) : null);
export function lirePointage(texte) {
  const m = String(texte || "").match(/^(Travail|Dîner|Pause|Temps payé) · (\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}) – (\d{2}:\d{2}|en cours)/);
  return m ? { type: TYPES[m[1]], jour: m[2], debut: heureEcrite(m[3]), fin: m[4] === "en cours" ? null : heureEcrite(m[4]) } : null;
}
const NOMS = { TRAVAIL: ["Travail", "Arrivée", "Sortie"], DINER: ["Dîner", "Début du dîner", "Fin du dîner"], PAUSE: ["Pause", "Début de la pause", "Fin de la pause"], PAYE: ["Temps payé", "Temps payé", "Temps payé"] };
const plage = (p) => `${p.debut} à ${p.fin || "?"}`;
const dollars = (n) => argent(`${n.toFixed(2)} $`);
const argent = (texte) => String(texte || "").replace(/\.00(?= \$)/, "").replace(".", ",").replace(/ /g, "\u00a0");
// Une ligne du journal. → { quoi, avant (biffé), apres, ton : « danger » pour
// ce qui est enlevé, raison }
export function correctionEnClair(c) {
  const a = lirePointage(c.ancienne), n = lirePointage(c.nouvelle), jour = jourComplet(c.jour), raison = c.raison || "";
  const base = { avant: null, apres: null, raison };
  if (c.action === "MODIFICATION" && a && n) {
    const [tout, entree, sortie] = NOMS[n.type], autreJour = a.jour !== n.jour;
    if (!autreJour && a.debut === n.debut) return { ...base, quoi: `${sortie} de ${jour}`, avant: a.fin || "aucune", apres: n.fin };
    if (!autreJour && a.fin === n.fin) return { ...base, quoi: `${entree} de ${jour}`, avant: a.debut, apres: n.debut };
    return { ...base, quoi: `${tout} de ${jour}`, avant: `${autreJour ? `${jourDit(a.jour)}, ` : ""}${plage(a)}`, apres: plage(n) };
  }
  if (c.action === "AJOUT" && n) return { ...base, quoi: `${NOMS[n.type][0]} de ${jour}`, avant: n.type === "PAUSE" ? "pas poinçonnée" : "pas poinçonné", apres: plage(n) };
  if (c.action === "SUPPRESSION" && a) return { ...base, quoi: `${NOMS[a.type][0]} de ${jour}`, avant: plage(a), apres: a.type === "PAUSE" ? "supprimée" : "supprimé", ton: "danger" };
  if (c.action === "PAYE") return { ...base, quoi: `Temps payé de ${jour}`, avant: a ? plage(a) : null, apres: n ? plage(n) : "selon le pointage" };
  if (c.action === "ACCEPTATION") {
    return c.quartId && n ? { ...base, quoi: `${NOMS[n.type][2]} de ${jour}`, apres: `${n.fin}, confirmée`, raison: raison || "Mise toute seule, puis vérifiée" }
      : { ...base, quoi: `Journée de ${jour}`, apres: "vérifiée, rien de changé", raison: raison || String(c.ancienne || "").replace(/\s*À vérifier\.$/, "") };
  }
  if (c.action === "PRIME") return { ...base, quoi: "Prime", avant: /^0([.,]0+)?\s\$$/.test(c.ancienne || "") ? "aucune" : argent(c.ancienne), apres: /^0([.,]0+)?\s\$$/.test(c.nouvelle || "") ? "retirée" : argent(c.nouvelle) };
  if (c.action === "RETRAIT") return { ...base, quoi: "Sa feuille à 0 h", apres: "retirée du calcul", ton: "danger" };
  if (c.action === "REMISE") return { ...base, quoi: "Sa feuille à 0 h", avant: "retirée du calcul", apres: "remise" };
  if (c.action === "PAIE_REGLEE") return { ...base, quoi: "Sa paie", apres: "écart réglé", raison: c.nouvelle || "" };
  if (c.action === "VERROUILLAGE") return { ...base, quoi: "Période", apres: "approuvée" };
  if (c.action === "REOUVERTURE") return { ...base, quoi: "Période", avant: "approuvée", apres: "rouverte", ton: "danger" };
  return { ...base, quoi: `Pointage de ${jour}`, avant: c.ancienne, apres: c.nouvelle };
}
export const heureCorrection = (c) => heureDe(c.creeLe);
