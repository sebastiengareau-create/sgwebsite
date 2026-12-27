// Page Paie (app/gerant/paie), côté serveur : la paie affichée avec ce qu'il
// reste à y régler, une paie à préparer, les dernières paies, l'année de chacun
// et ce qui est dû aux gouvernements. Les textes et les couleurs :
// lib/paieVisuel.js. Tout ce qui sort d'ici est du JSON.

import { aAccesSection, nomAffichageRole, ROLES_VALIDES } from "./auth";
import { obtenirChecklistLot } from "./checklistLot";
import { moduleComptabiliteActif } from "./comptabilite";
import { obtenirInfosEntreprise } from "./config";
import { echeanceFeuillets, verifierPreparation } from "./finAnnee";
import { joursFeriesEntre } from "./joursFeries";
import { nasValide } from "./nas";
import { calculerPaiePourEmploye, lireTauxEmployeur, tauxPourAnnee, CLE_CONGE_PAQUES } from "./paie";
import { anneeParEmploye, comptees, etatPaie, heuresPayees, jourReel, periodeValide, prochainePeriode, totaliserPaies } from "./paieVisuel";
import { preparerPaie, soldesVacances } from "./preparationPaie";
import { prisma } from "./prisma";
import { chargerJoursParEmploye, quartsActif } from "./quarts";
import { COMPTES_REMISE } from "./remisesGouvernementales";
import { dateAujourdhuiQuebec, limitesJourQuebec, limitesMoisQuebec } from "./temps";

const LOTS_MAX = 110; // deux ans de paies à la semaine, et les vacances
const ECART_HEURES = 0.02; // sous ce seuil, ses heures n'ont pas changé
const r2 = (n) => Math.round((n || 0) * 100) / 100;
const cleJour = (d) => new Date(d).toISOString().slice(0, 10); // journées civiles, ancrées à midi UTC

const MONTANTS = Object.fromEntries([
  "salaireBrut", "salaireNet", "impotFederal", "impotQuebec", "rrqEmploye", "rrq2Employe", "rqapEmploye", "aeEmploye", "retenuesDeductibles", "retenuesApresImpot",
  "rrqEmployeur", "rrq2Employeur", "rqapEmployeur", "aeEmployeur", "fssEmployeur", "cnesstEmployeur", "cntEmployeur", "vacancesAccumulees",
].map((c) => [c, true]));
const DETAIL = { ...MONTANTS, heuresTravaillees: true, heuresHorodateur: true, heuresSupplementaires: true, indemniteFeries: true, boni: true, vacancesForfaitaire: true, retenuesDetail: true, referencePaiement: true };
const PERSONNE = { id: true, nom: true, role: true, actif: true, assignation: true, numeroEmploye: true, typeRemuneration: true, tauxHoraireEmploye: true, salaireAnnuel: true, frequencePaie: true, photo: { select: { ajouteLe: true } } };

// Heures de la période, aujourd'hui, telles que la paie les lit : présence des
// quarts, ou durée des poinçons. Map employeId → heures
async function heuresDuJour(debut, fin, quarts) {
  const bornes = { debut: limitesJourQuebec(debut).debut, fin: limitesJourQuebec(fin).fin };
  if (quarts) {
    const { parEmploye } = await chargerJoursParEmploye(bornes.debut, bornes.fin);
    return new Map([...parEmploye].map(([id, jours]) => [id, [...jours.values()].filter((j) => !j.enCours && j.dateStr >= debut && j.dateStr <= fin).reduce((t, j) => t + j.payees, 0)]));
  }
  const requete = { where: { fin: { not: null }, debut: { gte: bornes.debut, lte: bornes.fin } }, select: { employeId: true, debut: true, fin: true } };
  const heures = new Map();
  for (const e of (await Promise.all([prisma.entreeTemps.findMany(requete), prisma.entreeTempsInterne.findMany(requete)])).flat()) heures.set(e.employeId, (heures.get(e.employeId) || 0) + (e.fin - e.debut) / 3600000);
  return heures;
}

// Ce qu'il reste à régler dans une paie pas encore traitée, par personne, et
// les points à lire avant de traiter. lot : la ligne complète de la base
async function verifierLot(lot, quarts) {
  const brouillons = lot.paies.filter((p) => p.statut === "BROUILLON");
  const [checklist, heures] = await Promise.all([
    obtenirChecklistLot(lot.paies),
    lot.typePaie === "VACANCES" ? null : heuresDuJour(cleJour(lot.periodeDebut), cleJour(lot.periodeFin), quarts),
  ]);
  const item = (cle) => [...checklist.blocages, ...checklist.informatifs].find((x) => x.cle === cle);
  const vise = (cle, p) => !!item(cle)?.ids?.includes(p.id);
  const parPaie = new Map();
  for (const p of brouillons) {
    const soucis = [], remarques = [];
    if (vise("sans_remuneration", p)) soucis.push({ code: "RIEN", bloquant: true });
    if (vise("salaire_net_negatif", p)) soucis.push({ code: "NET_NEGATIF", bloquant: true });
    if (vise("vacances_insuffisantes", p) && p.salaireBrut > 0) soucis.push({ code: "VACANCES_SOLDE", bloquant: true, solde: item("vacances_insuffisantes").details[p.id] });
    // Ses pointages ont bougé après le calcul (corrigés, ajoutés) : ce que la
    // paie donnerait maintenant. Des heures changées à la main dans la paie
    // n'en font pas partie : heuresHorodateur est relu à chaque calcul
    const maintenant = heures?.get(p.employeId) || 0;
    if (heures && p.employe.typeRemuneration !== "SALAIRE" && p.heuresHorodateur != null && Math.abs(maintenant - p.heuresHorodateur) > ECART_HEURES) {
      const r = await calculerPaiePourEmploye(p.employeId, { periodeDebut: lot.periodeDebut, periodeFin: lot.periodeFin, dateVersement: p.dateVersement || lot.dateVersementPrevue || lot.periodeFin, typePaie: lot.typePaie });
      if (!r.erreur) {
        const hFeries = (r.feries || []).reduce((t, f) => t + f.heures, 0);
        const avant = heuresPayees(p), apres = r2(r.heuresTravaillees + r.heuresSupplementaires + hFeries);
        if (Math.abs(apres - avant) > ECART_HEURES) soucis.push({ code: "HEURES", quarts, avant, maintenant: apres });
      }
    }
    if (vise("taux_global", p)) soucis.push({ code: "TAUX", taux: item("taux_global").details.taux });
    if (vise("ecart_important", p)) { const avant = item("ecart_important").details[p.id]; remarques.push({ code: "ECART", avant, pourcent: Math.round(((p.salaireNet - avant) / avant) * 100) }); }
    if (vise("heures_inhabituelles", p)) remarques.push({ code: "HEURES_RARES", heures: p.heuresTravaillees });
    if (vise("vacances_en_plus", p)) remarques.push({ code: "VACANCES_DOUBLE" });
    const exemptions = item(`exemptions_${p.id}`);
    if (exemptions) remarques.push({ code: "EXEMPTIONS", texte: exemptions.valeur });
    parPaie.set(p.id, { soucis, remarques });
  }
  return { checklist, parPaie };
}

// Ce qui est dû à l'ARC et à Revenu Québec sur les paies (mêmes comptes que
// Remises à payer) ; null sans le module Comptabilité
async function remisesDues() {
  if (!(await moduleComptabiliteActif())) return null;
  const numeros = (groupe) => COMPTES_REMISE.filter((c) => c.groupe === groupe).map((c) => c.numero);
  const du = async (groupe) => { const { _sum } = await prisma.ligneEcriture.aggregate({ where: { compte: { numero: { in: numeros(groupe) } } }, _sum: { debit: true, credit: true } }); return Math.max(0, r2((_sum.credit || 0) - (_sum.debit || 0))); };
  const [arc, rq] = await Promise.all([du("ARC"), du("Revenu Québec")]);
  return { arc, rq };
}

// Les paies versées dans l'année, par employé, et ce qui manque aux feuillets
async function chargerAnnee(demandee, aujourdhui) {
  const courante = Number(aujourdhui.slice(0, 4));
  const bornes = await prisma.paie.aggregate({ where: { statut: "VERSEE" }, _min: { periodeFin: true, dateVersement: true }, _max: { periodeFin: true, dateVersement: true } });
  const an = (d) => (d ? Number(cleJour(d).slice(0, 4)) : null);
  const premiere = an(bornes._min.dateVersement || bornes._min.periodeFin) || courante, derniere = Math.max(an(bornes._max.dateVersement || bornes._max.periodeFin) || courante, premiere);
  const annee = demandee || Math.min(courante, derniere); // sans paie encore cette année : la dernière
  const debut = limitesMoisQuebec(annee, 1).debut, fin = limitesMoisQuebec(annee, 12).fin;
  const paies = await prisma.paie.findMany({
    where: { statut: "VERSEE", OR: [{ dateVersement: { gte: debut, lte: fin } }, { dateVersement: null, periodeFin: { gte: debut, lte: fin } }] },
    select: { ...MONTANTS, id: true, typePaie: true, statut: true, dateVersement: true, periodeFin: true, employe: { select: { id: true, nom: true } } },
    orderBy: [{ dateVersement: "desc" }, { periodeFin: "desc" }],
  });
  const lignes = anneeParEmploye(paies.map((p) => ({ ...p, vacances: p.typePaie === "VACANCES" })))
    .map(({ employe, paies: l, ...x }) => ({ ...x, employeId: employe.id, paies: l.map((p) => ({ id: p.id, versement: cleJour(p.dateVersement || p.periodeFin), net: p.salaireNet, vacances: p.vacances })) }));

  // T4 et RL-1 : les mêmes vérifications que la page Fin d'année
  let feuillets = null;
  if (lignes.length) {
    const [entreprise, gens] = await Promise.all([obtenirInfosEntreprise(), prisma.user.findMany({ where: { id: { in: lignes.map((l) => l.employeId) } }, omit: { nas: false } })]);
    const { bloquants } = verifierPreparation({ entreprise, feuillets: gens.map((employe) => ({ employe })) });
    feuillets = { nb: lignes.length, echeance: echeanceFeuillets(annee), manques: bloquants.length, sansNas: gens.filter((g) => !nasValide(g.nas)).map((g) => g.nom) };
  }
  const annees = []; for (let a = Math.max(derniere, courante); a >= premiere; a--) annees.push(a);
  return { annee, annees, lignes, feuillets };
}

// recherche : { lot, paie, nouveau, debut, fin, versement, seul, genre, annee }
export async function chargerPaie(session, recherche = {}) {
  const aujourdhui = dateAujourdhuiQuebec();
  const quarts = await quartsActif();
  const [lignesLots, actifs, soldes, approuvee, remises, taux, paques, annee, accesEmployes, accesCompta, noms] = await Promise.all([
    prisma.lotPaie.findMany({ include: { paies: { select: { ...MONTANTS, id: true, employeId: true, statut: true, modePaiement: true } } }, orderBy: [{ dateVersementPrevue: { sort: "desc", nulls: "last" } }, { creeLe: "desc" }], take: LOTS_MAX }),
    prisma.user.findMany({ where: { actif: true, role: { in: ROLES_VALIDES } }, select: PERSONNE, orderBy: { nom: "asc" } }),
    soldesVacances(),
    quarts ? prisma.periodeTemps.findFirst({ where: { statut: "VERROUILLEE" }, orderBy: { fin: "desc" }, select: { debut: true, fin: true } }) : null,
    remisesDues(),
    lireTauxEmployeur(),
    prisma.parametre.findUnique({ where: { cle: CLE_CONGE_PAQUES } }),
    chargerAnnee(/^20\d{2}$/.test(recherche.annee || "") ? Number(recherche.annee) : null, aujourdhui),
    aAccesSection(session, "employes"),
    aAccesSection(session, "comptabilite"),
    Promise.all(ROLES_VALIDES.map(async (r) => [r, await nomAffichageRole(r)])),
  ]);

  // Les dernières paies, la plus récente d'abord
  const lots = lignesLots.map((l) => ({
    id: l.id, numero: l.numero, debut: cleJour(l.periodeDebut), fin: cleJour(l.periodeFin), versement: cleJour(l.dateVersementPrevue || l.periodeFin), vacances: l.typePaie === "VACANCES", statut: l.statut,
    creePar: l.creePar, creeLe: l.creeLe.toISOString(), traiteeLe: l.comptabiliseLe?.toISOString() || null, nb: comptees(l.paies).length, ...totaliserPaies(l.paies),
    noter: l.paies.filter((p) => etatPaie(p) === "NOTER").length, gens: l.paies.map((p) => ({ id: p.id, employeId: p.employeId, net: p.salaireNet, statut: p.statut, modePaiement: p.modePaiement })),
  }));
  const prochaine = prochainePeriode(lots, { aujourdhui, approuvee });

  // La paie demandée ; sinon celle qui n'est pas finie, puis la prochaine si sa
  // période est terminée, puis la dernière
  let choisi = lots.find((l) => l.id === recherche.lot)?.id || null;
  const horsListe = recherche.lot && !choisi && (await prisma.lotPaie.findUnique({ where: { id: String(recherche.lot) }, select: { id: true } }));
  if (horsListe) choisi = horsListe.id;
  if (!choisi && recherche.nouveau !== "1") choisi = lots.find((l) => l.statut === "BROUILLON")?.id || (prochaine.terminee ? null : lots[0]?.id) || null;

  let lot = null, checklist = null;
  if (choisi) {
    const l = await prisma.lotPaie.findUnique({ where: { id: choisi }, include: { paies: { include: { employe: { include: { photo: { select: { ajouteLe: true } } } } }, orderBy: { creeLe: "asc" } } } });
    const verifie = l.statut === "BROUILLON" ? await verifierLot(l, quarts) : null;
    checklist = verifie && { blocages: verifie.checklist.blocages, informatifs: verifie.checklist.informatifs, pret: verifie.checklist.peutComptabiliser };
    // Une paie corrigée est-elle déjà refaite dans une autre ?
    const annulees = l.paies.filter((p) => p.statut === "CORRIGEE");
    const refaites = annulees.length ? await prisma.paie.findMany({ where: { employeId: { in: annulees.map((p) => p.employeId) }, typePaie: l.typePaie, statut: { not: "CORRIGEE" }, periodeDebut: l.periodeDebut, periodeFin: l.periodeFin }, select: { employeId: true, lotId: true } }) : [];
    lot = {
      feries: joursFeriesEntre(cleJour(l.periodeDebut), cleJour(l.periodeFin), { paques: paques?.valeur === "LUNDI" ? "LUNDI" : "VENDREDI" }).map((f) => f.nom),
      id: l.id, numero: l.numero, debut: cleJour(l.periodeDebut), fin: cleJour(l.periodeFin), versement: cleJour(l.dateVersementPrevue || l.periodeFin), vacances: l.typePaie === "VACANCES", statut: l.statut,
      creePar: l.creePar, creeLe: l.creeLe.toISOString(), traiteeLe: l.comptabiliseLe?.toISOString() || null,
      paies: l.paies.map((p) => ({
        ...Object.fromEntries(Object.keys(DETAIL).map((c) => [c, p[c]])), id: p.id, employeId: p.employeId, typePaie: p.typePaie, statut: p.statut, modePaiement: p.modePaiement,
        ...(verifie?.parPaie.get(p.id) || { soucis: [], remarques: [] }), refaite: p.statut === "CORRIGEE" ? refaites.find((r) => r.employeId === p.employeId)?.lotId || null : null,
      })),
    };
    for (const p of l.paies) if (!actifs.some((e) => e.id === p.employeId)) actifs.push(p.employe); // parti depuis
  }

  let preparation = null;
  if (!lot) {
    const demandee = periodeValide(recherche.debut, recherche.fin);
    const periode = demandee ? { debut: recherche.debut, fin: recherche.fin } : { debut: prochaine.debut, fin: prochaine.fin };
    const versement = jourReel(recherche.versement) ? recherche.versement : demandee && periode.fin !== prochaine.fin ? (periode.fin > aujourdhui ? periode.fin : aujourdhui) : prochaine.versement;
    preparation = { ...periode, versement, vacances: recherche.genre === "vacances", seul: recherche.seul || null, lignes: await preparerPaie({ ...periode, versement }) };
  }

  // Chaque personne une seule fois ; les paies n'en gardent que l'identifiant
  const connus = new Set(actifs.map((e) => e.id)), autres = [...new Set([...lots.flatMap((l) => l.gens.map((g) => g.employeId)), ...annee.lignes.map((l) => l.employeId)])].filter((id) => !connus.has(id));
  const partis = autres.length ? await prisma.user.findMany({ where: { id: { in: autres } }, select: PERSONNE }) : [];
  const personnes = Object.fromEntries([...actifs, ...partis].map(({ photo, ...e }) => [e.id, {
    ...Object.fromEntries(Object.keys(PERSONNE).filter((c) => c !== "photo").map((c) => [c, e[c]])), photoLe: photo?.ajouteLe?.toISOString() || null, solde: soldes.get(e.id) || 0,
  }]));

  return JSON.parse(JSON.stringify({
    aujourdhui, lots, plusAnciennes: lignesLots.length === LOTS_MAX, prochaine, lot, checklist, preparation, annee, personnes, remises, nomsRoles: Object.fromEntries(noms),
    actifs: actifs.filter((e) => e.actif).map((e) => e.id),
    reglages: { fss: taux.fss, cnesst: taux.cnesst, fssParDefaut: tauxPourAnnee(Number(aujourdhui.slice(0, 4))).FSS.tauxParDefaut, paques: paques?.valeur === "LUNDI" ? "LUNDI" : "VENDREDI" },
    acces: { employes: accesEmployes, compta: !!remises && accesCompta, feuilles: quarts && accesEmployes, quarts },
  }));
}
