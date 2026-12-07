// Automatisations du module Copropriété — vérifiées chaque heure par
// lib/planificateurSauvegarde.js, faites une fois par jour (de 8 h à 18 h,
// heure du Québec), chacune activée à part dans Copropriété → Automatisations
// (comme celles de l'Immobilier, lib/immobilierAuto.js) :
//
//   1. Cotisations du mois : générées toutes seules à partir du 1er
//      (genererCotisations, une seule fois par mois — une cotisation retirée
//      à la main n'est pas remise le lendemain). Un bâtiment sans budget pour
//      le mois est retenté chaque jour jusqu'à ce que son budget soit adopté.
//   2. Avis de retard : envoyé par courriel aux copropriétaires d'une unité
//      dont un montant est en retard depuis N jours (envoyerAvisRetard,
//      lib/coproprieteDocuments.js), puis rangé dans les documents de
//      l'unité. Un seul avis par retard : rien de plus tant que la plus
//      ancienne charge impayée est la même (un avis envoyé à la main compte).
//   3. Avis aux gestionnaires (cloche et téléphone, type COPRO_A_SURVEILLER) :
//      unité en retard de plus d'un mois, entretien préventif en retard ou
//      dans 14 jours, budget absent pour le mois, avis de convocation d'une
//      assemblée à envoyer ou procès-verbal à rédiger — chaque situation une
//      seule fois — et le résumé de ce que les automatisations ont fait.
//
// Le délai de paiement et la mention de l'avis de retard servent aussi à
// l'avis envoyé à la main (fiche de l'unité, Comptes à recevoir).
// Réglages et suivi dans la table Parametre (aucune migration).

import { prisma } from "./prisma";
import { coproprieteActive, genererCotisations, comptesDesUnites, plusieursBatiments } from "./copropriete";
import { envoyerAvisRetard, DELAI_AVIS_DEFAUT } from "./coproprieteDocuments";
import { courrielConfigure } from "./courrielDocuments";
import { aFaireDesAssemblees } from "./assemblees";
import { notifier, notificationsActives } from "./notifications";
import {
  argent, dateLisible, periodeLisible, etatEcheance, libelleUnite, nomsProprietaires, groupesRepartition, seulGroupe, budgetDuGroupe,
  JOURS_RETARD_GRAVE, A_PREVOIR_JOURS,
} from "./coproprieteCalculs";

const CLE_REGLAGES = "copro_automatisations"; // JSON, voir REGLAGES_DEFAUT
const CLE_DERNIER_JOUR = "copro_auto_dernier_jour"; // « 2026-12-07 » : vérification du jour faite
const CLE_MOIS_COTISATIONS = "copro_auto_cotisations_mois"; // « 2026-12 » : cotisations de ce mois faites
const CLE_ESSAIS_AVIS = "copro_auto_avis"; // JSON { uniteId: { depuis, essais } } : avis de retard tentés
const CLE_AVISES = "copro_auto_avises"; // situations déjà annoncées, séparées par des virgules
const CLE_RESULTAT = "copro_auto_dernier_resultat"; // JSON { le, forcer, lignes }

export const REGLAGES_DEFAUT = { cotisationsAuto: false, rappelRetard: false, joursRappel: 10, avisGestion: true, delaiPaiement: DELAI_AVIS_DEFAUT, mentionAvis: "" };
const ESSAIS_AVIS = 3; // un avis refusé par le service de courriel est retenté au plus 3 fois
const MENTION_MAX = 600;
const AUTEUR = "Automatisation";

const heureQuebec = () => Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Toronto", hour: "numeric", hourCycle: "h23" }).format(new Date()));
const jourQuebecTexte = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date());
const s = (n) => (n > 1 ? "s" : "");
const nUnites = (n) => `${n} unité${s(n)}`;

async function lire(cle) {
  return (await prisma.parametre.findUnique({ where: { cle } }))?.valeur;
}
async function ecrire(cle, valeur) {
  await prisma.parametre.upsert({ where: { cle }, update: { valeur }, create: { cle, valeur } });
}
function json(texte, defaut) {
  try { return texte ? JSON.parse(texte) : defaut; } catch { return defaut; }
}

export async function lireReglagesCoproAuto() {
  const r = { ...REGLAGES_DEFAUT, ...json(await lire(CLE_REGLAGES), {}) };
  return {
    cotisationsAuto: r.cotisationsAuto === true,
    rappelRetard: r.rappelRetard === true,
    joursRappel: Number(r.joursRappel) || REGLAGES_DEFAUT.joursRappel,
    avisGestion: r.avisGestion !== false,
    delaiPaiement: Number(r.delaiPaiement) || REGLAGES_DEFAUT.delaiPaiement,
    mentionAvis: typeof r.mentionAvis === "string" ? r.mentionAvis : "",
  };
}

export async function enregistrerReglagesCoproAuto(entree) {
  const r = { ...(await lireReglagesCoproAuto()) };
  for (const k of ["cotisationsAuto", "rappelRetard", "avisGestion"]) if (entree[k] !== undefined) r[k] = entree[k] === true;
  if (entree.joursRappel !== undefined) {
    const n = Math.round(Number(entree.joursRappel));
    if (!(n >= 1 && n <= 90)) return { erreur: "L'avis de retard part de 1 à 90 jours après l'échéance." };
    r.joursRappel = n;
  }
  if (entree.delaiPaiement !== undefined) {
    const n = Math.round(Number(entree.delaiPaiement));
    if (!(n >= 1 && n <= 60)) return { erreur: "Le délai de paiement de l'avis va de 1 à 60 jours." };
    r.delaiPaiement = n;
  }
  if (entree.mentionAvis !== undefined) {
    const texte = String(entree.mentionAvis || "").trim();
    if (texte.length > MENTION_MAX) return { erreur: `La mention de l'avis tient en ${MENTION_MAX} caractères au plus.` };
    r.mentionAvis = texte;
  }
  if (r.rappelRetard && !courrielConfigure()) return { erreur: "L'avis de retard par courriel exige l'envoi de courriel configuré (RESEND_API_KEY)." };
  await ecrire(CLE_REGLAGES, JSON.stringify(r));
  return { reglages: r };
}

export async function dernierResultatCoproAuto() {
  return json(await lire(CLE_RESULTAT), null);
}

// Résumé pour le tableau de bord (panneau Automatisations)
export async function etatAutomatisationsCopro() {
  const [reglages, dernier] = await Promise.all([lireReglagesCoproAuto(), dernierResultatCoproAuto()]);
  return { ...reglages, courriel: courrielConfigure(), dernier: dernier?.le || null };
}

const periodeQuebec = () => jourQuebecTexte().slice(0, 7);

// ---------- 1. Cotisations du mois ----------

// journal : [{ texte, aviser }] — aviser : à mettre dans l'avis aux gestionnaires
async function genererCotisationsDuMois(journal) {
  const periode = periodeQuebec();
  if ((await lire(CLE_MOIS_COTISATIONS)) === periode) return;
  const mois = periodeLisible(periode);
  const r = await genererCotisations(periode, AUTEUR);
  if (r.erreur) return journal.push({ texte: `Cotisations de ${mois} : ${r.erreur}`, aviser: true });
  // Tous les bâtiments couverts : le mois est fait. Sinon, on revient demain
  // pour ceux dont le budget manque (les autres ne sont pas refacturés).
  if (r.sansBudget.length === 0) await ecrire(CLE_MOIS_COTISATIONS, periode);
  if (r.creees > 0) journal.push({ texte: `Cotisations de ${mois} générées (${r.creees} charge${s(r.creees)})`, aviser: true });
  else if (r.sansBudget.length === 0) journal.push({ texte: `Cotisations de ${mois} : déjà générées`, aviser: false });
  if (r.sansBudget.length > 0) journal.push({ texte: `Cotisations de ${mois} en attente d'un budget : ${r.sansBudget.join(", ")}`, aviser: false });
}

// ---------- 2. Avis de retard ----------

async function envoyerAvis(reglages, comptes, journal) {
  if (!courrielConfigure()) return journal.push({ texte: "Avis de retard : l'envoi de courriel n'est pas configuré", aviser: false });
  const dus = Object.entries(comptes).filter(([, c]) => c.enRetard > 0.005 && c.joursRetard >= reglages.joursRappel);
  const anciens = json(await lire(CLE_ESSAIS_AVIS), {});
  const essais = {};
  let envoyes = 0;
  const sansCourriel = [];
  let echecs = 0;
  for (const [uniteId, c] of dus) {
    const depuis = new Date(c.depuis).toISOString();
    const suivi = anciens[uniteId]?.depuis === depuis ? anciens[uniteId] : { depuis, essais: 0 };
    essais[uniteId] = suivi;
    // Un avis par retard : déjà envoyé (par l'automatisation ou à la main)
    // depuis l'échéance de la plus ancienne charge impayée ?
    const deja = await prisma.documentCopro.findFirst({ where: { uniteId, titre: { startsWith: "Avis de retard" }, date: { gte: new Date(c.depuis) } }, select: { id: true } });
    if (deja || suivi.essais >= ESSAIS_AVIS) continue;
    const r = await envoyerAvisRetard(uniteId, { delai: reglages.delaiPaiement, mention: reglages.mentionAvis, creePar: AUTEUR });
    if (r.erreur) { sansCourriel.push(uniteId); continue; }
    suivi.essais += 1;
    if (r.envoyes > 0) envoyes += 1;
    else echecs += 1;
    await new Promise((ok) => setTimeout(ok, 600)); // limite de Resend : 2 envois par seconde
  }
  // Seules les unités encore en retard restent suivies : la liste ne grossit pas
  await ecrire(CLE_ESSAIS_AVIS, JSON.stringify(essais));
  if (envoyes > 0) journal.push({ texte: `Avis de retard envoyé par courriel pour ${nUnites(envoyes)}`, aviser: true });
  if (sansCourriel.length > 0) journal.push({ texte: `${nUnites(sansCourriel.length)} en retard sans courriel de propriétaire valide : à relancer autrement`, aviser: false });
  if (echecs > 0) journal.push({ texte: `${echecs} avis de retard refusé${s(echecs)} par le service de courriel`, aviser: true });
}

// ---------- 3. Avis aux gestionnaires ----------

// Situations à annoncer : [{ cle, texte }]
async function situations(comptes) {
  const periode = periodeQuebec();
  const [unites, batiments, budgets, entretiens] = await Promise.all([
    prisma.uniteCopro.findMany({ select: { id: true, numero: true, batimentId: true, batiment: { select: { nom: true } }, proprietes: { where: { dateFin: null }, select: { dateFin: true, coproprietaire: { select: { nom: true } } } } } }),
    prisma.batimentCopro.findMany({ select: { id: true, nom: true }, orderBy: { nom: "asc" } }),
    prisma.budgetCopro.findMany(),
    prisma.entretienCopro.findMany({ where: { actif: true, prochaineDate: { lte: new Date(Date.now() + (A_PREVOIR_JOURS + 1) * 86400000) } }, select: { id: true, titre: true, prochaineDate: true, obligatoire: true, batiment: { select: { nom: true } } } }),
  ]);
  const plusieurs = await plusieursBatiments();
  const out = [];
  for (const u of unites) {
    const c = comptes[u.id];
    if (!c?.grave) continue;
    const qui = nomsProprietaires(u);
    out.push({
      cle: `retard:${u.id}:${new Date(c.depuis).toISOString().slice(0, 10)}`,
      texte: `${argent(c.enRetard)} en retard depuis plus de ${JOURS_RETARD_GRAVE} jours — ${libelleUnite(u, plusieurs)}${qui ? ` (${qui})` : ""}`,
    });
  }
  const seul = seulGroupe(unites);
  for (const g of groupesRepartition(unites, batiments)) {
    if (!budgetDuGroupe(budgets, periode, g.batimentId, seul)) {
      out.push({ cle: `budget:${periode}:${g.batimentId || "copro"}`, texte: `Budget à adopter : aucun ne couvre ${periodeLisible(periode)}${g.nom ? ` — ${g.nom}` : ""}` });
    }
  }
  for (const e of entretiens) {
    const etat = etatEcheance(e.prochaineDate);
    const quoi = etat.code === "RETARD" ? `${e.obligatoire ? "Inspection obligatoire" : "Entretien"} en retard` : "Entretien à prévoir";
    out.push({ cle: `entretien:${e.id}:${e.prochaineDate.toISOString().slice(0, 10)}:${etat.code}`, texte: `${quoi} : ${e.titre}${e.batiment?.nom ? ` — ${e.batiment.nom}` : ""} (${etat.label.toLowerCase()})` });
  }
  // Assemblées : avis de convocation à envoyer (ou en retard), procès-verbal
  // à rédiger (lib/assemblees.js) — annoncé de nouveau s'il devient urgent
  for (const x of await aFaireDesAssemblees()) {
    if (x.niveau > 1) continue;
    out.push({ cle: `assemblee:${x.id}:${x.cle}:${x.niveau}`, texte: `${x.quoi} — ${x.titre} (${dateLisible(x.date)})` });
  }
  return out;
}

async function aviserGestion(comptes, journal) {
  // Module Notifications coupé : rien n'est noté comme annoncé
  if (!(await notificationsActives())) {
    journal.push({ texte: "Avis aux gestionnaires : le module Notifications est désactivé (Administrateur → Modules)", aviser: false });
    return 0;
  }
  const actuelles = await situations(comptes);
  const deja = new Set(((await lire(CLE_AVISES)) || "").split(",").filter(Boolean));
  const nouvelles = actuelles.filter((x) => !deja.has(x.cle));
  // Seules les situations encore actuelles restent dans la liste : elle ne grossit pas
  await ecrire(CLE_AVISES, actuelles.map((x) => x.cle).join(","));
  const textes = [...journal.filter((j) => j.aviser).map((j) => j.texte), ...nouvelles.map((x) => x.texte)];
  if (textes.length === 0) return 0;
  await notifier("COPRO_A_SURVEILLER", {
    titre: nouvelles.length === 0 ? "🏢 Copropriété : automatisations du jour" : nouvelles.length === 1 ? "🏢 Copropriété : une chose à surveiller" : `🏢 Copropriété : ${nouvelles.length} choses à surveiller`,
    corps: textes.slice(0, 6).join(" · ") + (textes.length > 6 ? ` (+${textes.length - 6} autres)` : ""),
    url: "/copropriete",
    tag: "copropriete-auto",
  });
  return nouvelles.length;
}

// ---------- Vérification du jour ----------

// forcer : bouton « Vérifier maintenant » — sans égard à l'heure ni à la
// vérification déjà faite aujourd'hui (rien n'est fait deux fois pour autant)
export async function verifierAutomatisationsCopro({ forcer = false } = {}) {
  if (!(await coproprieteActive())) return { lignes: [] };
  if (!forcer) {
    const heure = heureQuebec();
    if (heure < 8 || heure >= 18) return null;
    const aujourdhui = jourQuebecTexte();
    if ((await lire(CLE_DERNIER_JOUR)) === aujourdhui) return null;
    await ecrire(CLE_DERNIER_JOUR, aujourdhui);
  }
  const reglages = await lireReglagesCoproAuto();
  const journal = [];
  if (reglages.cotisationsAuto) await genererCotisationsDuMois(journal);
  // Comptes lus après les cotisations du mois
  const comptes = await comptesDesUnites();
  if (reglages.rappelRetard) await envoyerAvis(reglages, comptes, journal);
  let avis = 0;
  if (reglages.avisGestion) avis = await aviserGestion(comptes, journal);
  const enRetard = Object.values(comptes).filter((c) => c.enRetard > 0.005);
  const resume = [
    ...journal.map((j) => j.texte),
    ...(reglages.avisGestion ? [avis > 0 ? `${avis} nouvelle${s(avis)} situation${s(avis)} annoncée${s(avis)} aux gestionnaires` : "Aucune nouvelle situation à annoncer aux gestionnaires"] : []),
    enRetard.length > 0 ? `${nUnites(enRetard.length)} en retard, ${argent(enRetard.reduce((t, c) => t + c.enRetard, 0))} au total` : "Aucune cotisation en retard",
  ];
  const resultat = { le: new Date().toISOString(), forcer, lignes: resume };
  await ecrire(CLE_RESULTAT, JSON.stringify(resultat));
  return resultat;
}
