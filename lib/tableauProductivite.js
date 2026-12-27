// Productivité par employés (module Productivité) : une journée
// (/gerant/rapports : les poinçons de chacun, ses chiffres, ses poinçons à
// vérifier et les six jours d'avant) et une période (/gerant/rapports/
// rentabilite : ce que rapporte et coûte chacun, morceau par morceau). Rien de
// la fiche des employés (salaire, date de naissance, adresse…) n'en sort. Les
// règles et les textes sont dans lib/productiviteVisuel.js et
// lib/rentabiliteVisuel.js. Serveur seulement.
import { aAccesSection, estGerantOuDev, ROLES_VALIDES } from "./auth";
import { heuresDuJour } from "./calendrierVisuel";
import { estVr } from "./client";
import { nomCourtVehicule } from "./clientsVisuel";
import { chargerReglagesDisponibilites } from "./disponibilites";
import { chargerHeuresJour, heuresJoursTravailles } from "./heuresJour";
import { nomClientBon } from "./nomClient";
import { ORDRE_TACHES } from "./ordreTaches";
import { chargerHoraireOuverture } from "./paie";
import { prisma } from "./prisma";
import { estPoinconSuspect, JOURS_POINCONS_OUBLIES } from "./productivite";
import { finComptee, heuresAVenir, resumeEquipe, statsEmploye } from "./productiviteVisuel";
import { cleJourQuebec, decalerCle } from "./regroupementDates";
import { tranchesPeriode } from "./rentabiliteVisuel";
import { dateAujourdhuiQuebec, dateQuebecStr, limitesJourQuebec } from "./temps";

const HEURE_MS = 3600000;
const JOURS_AVANT = 6; // les petites barres des chiffres : la semaine qui finit ce jour-là
const CLES_JOURS = ["dim", "lun", "mar", "mer", "jeu", "ven", "sam"];
const cleSemaine = (cle) => CLES_JOURS[new Date(`${cle}T12:00:00Z`).getUTCDay()];
const heuresEntre = (a, b) => Math.max(0, new Date(b) - new Date(a)) / HEURE_MS;
const somme = (l) => l.reduce((t, x) => t + x, 0);

// Ceux dont la journée compte : les mécaniciens et les gérants, qui
// poinçonnent aussi (sans eux, leurs heures manqueraient au revenu), et
// quiconque a poinçonné sur un bon ce jour-là
const ROLES_COMPTES = ["MECANICIEN", "GERANT"];

export async function chargerJour(session, jour) {
  const maintenant = new Date(), aujourdhui = dateAujourdhuiQuebec(), ceJour = jour === aujourdhui;
  const jours = Array.from({ length: JOURS_AVANT + 1 }, (_, i) => decalerCle(jour, i - JOURS_AVANT));
  const { debut, fin } = limitesJourQuebec(jour), semaine = { gte: limitesJourQuebec(jours[0]).debut, lte: fin };
  // Poinçons à vérifier (lib/poinconsOublies.js) : ceux encore ouverts, et ceux
  // des derniers jours, peu importe le jour montré, pour les corriger avant
  // qu'ils faussent la paie et les rapports. Un bon facturé est figé.
  const aVerifier = { OR: [{ fin: null }, { debut: { gte: new Date(maintenant.getTime() - JOURS_POINCONS_OUBLIES * 24 * HEURE_MS) } }] };
  const temps = { id: true, employeId: true, debut: true, fin: true }, verifie = { accepteDebut: true, accepteFin: true, acceptePar: true, accepteLe: true };
  const vehicule = { select: { marque: true, modele: true, plaque: true } };
  const [parametres, comptes, { heures, diner }, surBons, internes, detail, detailInternes, candidats, candidatsInternes, heuresJour, saisies, tachesInternes, photos] = await Promise.all([
    prisma.parametre.findMany(),
    prisma.user.findMany({ select: { id: true, nom: true, role: true, actif: true, photo: { select: { ajouteLe: true } } }, orderBy: { nom: "asc" } }),
    chargerReglagesDisponibilites(),
    prisma.entreeTemps.findMany({ where: { debut: semaine }, select: temps }),
    prisma.entreeTempsInterne.findMany({ where: { debut: semaine }, select: temps }),
    prisma.entreeTemps.findMany({
      where: { debut: { gte: debut, lte: fin } }, orderBy: { debut: "asc" },
      select: { ...temps, ...verifie, probleme: { select: { id: true, description: true, bon: { select: { id: true, numero: true, clientNomAffiche: true, client: { select: { nom: true } }, vehicule, vehiculeVente: { select: { vehicule } }, problemes: { select: { id: true }, orderBy: ORDRE_TACHES } } } } } },
    }),
    prisma.entreeTempsInterne.findMany({ where: { debut: { gte: debut, lte: fin } }, orderBy: { debut: "asc" }, select: { ...temps, ...verifie, ajoutePar: true, ajouteLe: true, modifiePar: true, modifieLe: true, tacheInterne: { select: { id: true, nom: true } } } }),
    prisma.entreeTemps.findMany({ where: { ...aVerifier, probleme: { bon: { facture: { is: null } } } }, select: { ...temps, ...verifie, probleme: { select: { description: true, bon: { select: { numero: true } } } } } }),
    prisma.entreeTempsInterne.findMany({ where: aVerifier, select: { ...temps, ...verifie, tacheInterne: { select: { nom: true } } } }),
    chargerHeuresJour(jours[0], jour),
    prisma.heuresJourEmploye.findMany({ where: { date: jour }, select: { employeId: true } }),
    // Pour les poinçons ajoutés à la main (tâches internes seulement)
    prisma.tacheInterne.findMany({ where: { actif: true }, select: { id: true, nom: true }, orderBy: { nom: "asc" } }),
    aAccesSection(session, "employes"), // les photos se servent à ceux qui voient les Employés
  ]);

  const dict = Object.fromEntries(parametres.map((p) => [p.cle, p.valeur]));
  const taux = { cout: Number(dict.cout_horaire_mecanicien || 95), client: Number(dict.taux_horaire_client || 195) };
  const prevues = (cle) => Number(dict[`heures_${cleSemaine(cle)}`] ?? 8);
  const compter = { heures, aujourdhui, maintenant }, jusqua = (p) => finComptee(p, compter), duree = (p) => heuresEntre(p.debut, jusqua(p));
  const reste = heuresAVenir(jour, { ...compter, diner });
  const saisis = new Set(saisies.map((s) => s.employeId));

  // Les chiffres de quelqu'un, un jour donné. null : ce jour-là, il ne compte pas
  const deCeJour = new Map(jours.map((cle) => [cle, { bons: [], internes: [] }]));
  for (const p of surBons) deCeJour.get(cleJourQuebec(p.debut))?.bons.push(p);
  for (const p of internes) deCeJour.get(cleJourQuebec(p.debut))?.internes.push(p);
  const chiffres = (e, cle) => {
    const siens = deCeJour.get(cle).bons.filter((p) => p.employeId === e.id), siennes = deCeJour.get(cle).internes.filter((p) => p.employeId === e.id), reelles = heuresJour.get(`${e.id}|${cle}`) ?? null;
    if (!siens.length && !(ROLES_COMPTES.includes(e.role) && (e.actif || siennes.length || reelles !== null))) return null;
    return statsEmploye({ entrees: siens, entreesInternes: siennes, heuresPoinconnees: somme(siens.map(duree)), heuresInternes: somme(siennes.map(duree)), heuresReelles: reelles }, { heuresAttendues: prevues(cle), coutHoraire: taux.cout, tauxHoraireClient: taux.client, reste: cle === jour ? reste : 0 });
  };

  const iso = (d) => d?.toISOString() || null;
  const segment = (p, plus) => ({
    id: p.id, debut: iso(p.debut), fin: iso(p.fin), jusqua: iso(jusqua(p)), heures: duree(p), marche: !p.fin && ceJour, suspect: estPoinconSuspect(p, maintenant),
    verifie: p.accepteLe ? { par: p.acceptePar, le: iso(p.accepteLe) } : null, ...plus,
  });
  const enBon = (p) => {
    const { probleme: t } = p, b = t.bon;
    return segment(p, {
      genre: "bon", travail: t.description, rang: b.problemes.findIndex((x) => x.id === t.id) + 1, nbTaches: b.problemes.length,
      bon: { id: b.id, numero: b.numero, client: nomClientBon(b) || null, vehicule: nomCourtVehicule(b.vehicule || b.vehiculeVente?.vehicule, estVr) || null },
    });
  };
  const enInterne = (p) => segment(p, { genre: "interne", travail: p.tacheInterne.nom, tacheId: p.tacheInterne.id, ajoute: p.ajouteLe ? { par: p.ajoutePar, le: iso(p.ajouteLe) } : null, ajuste: p.modifieLe ? { par: p.modifiePar, le: iso(p.modifieLe) } : null });
  const oubli = (genre) => (p) => {
    const cle = cleJourQuebec(p.debut);
    return { employeId: p.employeId, genre, id: p.id, jour: cle, debut: iso(p.debut), fin: iso(p.fin), ferme: heuresDuJour(heures, cle)?.fermeture || null, travail: p.probleme?.description || p.tacheInterne?.nom, numero: p.probleme?.bon.numero, poincons: [] };
  };
  const suspects = [...candidats.filter((p) => estPoinconSuspect(p, maintenant)).map(oubli("bon")), ...candidatsInternes.filter((p) => estPoinconSuspect(p, maintenant)).map(oubli("interne"))].sort((a, b) => b.debut.localeCompare(a.debut));

  const personnes = comptes.map((e) => {
    const c = chiffres(e, jour), siens = (l) => (c ? l.filter((p) => p.employeId === e.id) : []);
    const entrees = siens(detail).map(enBon), siennes = siens(detailInternes).map(enInterne);
    return {
      id: e.id, nom: e.nom, role: e.role, actif: e.actif, photoLe: photos ? iso(e.photo?.ajouteLe) : null, compte: !!c,
      ...(c || statsEmploye({ entrees: [], entreesInternes: [], heuresPoinconnees: 0, heuresInternes: 0, heuresReelles: null })),
      // D'où viennent ses heures du jour : entrées à la main, pointées, ou l'horaire
      source: saisis.has(e.id) ? "SAISIE" : c && c.heuresReelles !== null ? "POSTE" : "HORAIRE",
      auTravail: [...entrees, ...siennes].some((p) => p.marche), entrees, taches: siennes,
      oublis: suspects.filter((o) => o.employeId === e.id),
    };
  }).filter((p) => p.compte || p.oublis.length);

  return {
    jour, aujourdhui, charge: maintenant.toISOString(), heures, prevues: prevues(jour), taux, personnes, tachesInternes,
    semaine: jours.map((cle) => ({ cle, ouvert: !!heuresDuJour(heures, cle), ...resumeEquipe(comptes.map((e) => chiffres(e, cle)).filter(Boolean)) })),
    acces: { rentabilite: estGerantOuDev(session), employes: photos },
  };
}

// La rentabilité de chacun sur une période (journées du Québec, bornes
// comprises) : seulement ceux qui ont poinçonné sur un bon
export async function chargerRentabilite(session, debutStr, finStr) {
  const debut = limitesJourQuebec(debutStr).debut, fin = limitesJourQuebec(finStr).fin, periode = { fin: { not: null }, debut: { gte: debut, lte: fin } };
  const [employes, entreesBon, entreesInternes, parametres, horaire, heuresJour, photos] = await Promise.all([
    prisma.user.findMany({ where: { actif: true, role: { in: ROLES_VALIDES } }, orderBy: { nom: "asc" }, select: { id: true, nom: true, role: true, photo: { select: { ajouteLe: true } } } }),
    // Avec le taux réel de la facture du bon, s'il est facturé
    prisma.entreeTemps.findMany({ where: periode, select: { employeId: true, debut: true, fin: true, probleme: { select: { bon: { select: { facture: { select: { tauxHoraireUtilise: true } } } } } } } }),
    prisma.entreeTempsInterne.findMany({ where: periode, select: { employeId: true, debut: true, fin: true } }),
    prisma.parametre.findMany({ where: { cle: { in: ["cout_horaire_mecanicien", "taux_horaire_client"] } } }),
    chargerHoraireOuverture(),
    chargerHeuresJour(debutStr, finStr),
    aAccesSection(session, "employes"),
  ]);
  // Coût : toujours le coût horaire des Paramètres, pas le salaire de chacun
  const parametre = (cle) => parametres.find((p) => p.cle === cle)?.valeur, taux = { cout: Number(parametre("cout_horaire_mecanicien") || 95), client: Number(parametre("taux_horaire_client") || 195) };
  const duree = (t) => heuresEntre(t.debut, t.fin), total = (l) => somme(l.map(duree));
  // Un bon facturé rapporte au taux de sa facture ; les autres, au taux client en
  // attendant (le montant se corrige tout seul une fois facturé)
  const revenu = (l) => somme(l.map((t) => duree(t) * (t.probleme.bon.facture?.tauxHoraireUtilise ?? taux.client)));
  const tranches = tranchesPeriode(debutStr, finStr).map((t) => ({ ...t, de: limitesJourQuebec(t.debut).debut, a: limitesJourQuebec(t.fin).fin }));

  const donnees = employes.map((e) => {
    const siennes = entreesBon.filter((t) => t.employeId === e.id), siennesInternes = entreesInternes.filter((t) => t.employeId === e.id), toutes = [...siennes, ...siennesInternes];
    // Heures payées : les jours où il a poinçonné, chacun pour l'horaire prévu
    // ce jour-là, ou pour ses heures réelles si on les a (lib/heuresJour.js). La
    // même règle pour tous les rôles, contrairement à la paie
    const payees = (de, a) => heuresJoursTravailles(e.id, toutes, de, a, horaire, heuresJour);
    const heuresPayees = payees(debut, fin), heuresInternes = total(siennesInternes), revenuGenere = revenu(siennes), coutReel = heuresPayees * taux.cout;
    return {
      employe: { id: e.id, nom: e.nom, role: e.role, photoLe: photos ? e.photo?.ajouteLe.toISOString() || null : null },
      heuresPayees, heuresFacturables: total(siennes), heuresEstimees: total(siennes.filter((t) => !t.probleme.bon.facture)), heuresInternes, coutInternes: heuresInternes * taux.cout,
      revenuGenere, coutReel, marge: revenuGenere - coutReel, jours: new Set(toutes.map((t) => dateQuebecStr(t.debut))).size,
      tranches: tranches.map(({ cle, de, a }) => ({ cle, revenu: revenu(siennes.filter((t) => t.debut >= de && t.debut <= a)), cout: payees(de, a) * taux.cout })),
    };
  }).filter((d) => d.heuresFacturables > 0).sort((x, y) => y.marge - x.marge);

  return { donnees, taux, tranches: tranches.map(({ cle, genre, debut: d, fin: f, nom }) => ({ cle, genre, debut: d, fin: f, nom })), acces: { employes: photos } };
}
