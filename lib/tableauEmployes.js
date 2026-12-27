// Accueil des Employés (/gerant/employes) : chacun avec sa journée (ce qu'il a
// poinçonné, ce que le calendrier lui réserve), ses heures jour par jour
// depuis la semaine passée, et ses sorties oubliées. Les heures sont celles
// des Feuilles de temps quand le module est actif, sinon ses poinçons réunis
// (ou les heures entrées dans Productivité). Le détail de celui de l'aperçu se
// charge à part. Les règles et les textes sont dans lib/employesVisuel.js.
import { aAccesSection, estNiveauMaxOuDev, niveauRole, peutGererRoles } from "./auth";
import { accesPaieActif } from "./accesPaie";
import { historiqueTemps } from "./baremeTempsDonnees";
import { motifCourt } from "./calendrierVisuel";
import { estVr, sectionRetiree } from "./client";
import { nomCourtVehicule, vehiculeDuRendezVous } from "./clientsVisuel";
import { chargerReglagesDisponibilites } from "./disponibilites";
import { semaineDePaie } from "./employesVisuel";
import { nomClientBon } from "./nomClient";
import { lireParametre } from "./parametres";
import { estPoinconSuspect, JOURS_POINCONS_OUBLIES, productiviteActif } from "./productivite";
import { prisma } from "./prisma";
import { chargerJoursParEmploye, fermerQuartsOublies, quartsActif } from "./quarts";
import { calculerJours } from "./quartsCalculs";
import { cleJourQuebec, decalerCle } from "./regroupementDates";
import { tachesDuBon, tempsPrevus, tempsTache } from "./suiviBon";
import { dateAujourdhuiQuebec, limitesJourQuebec } from "./temps";

const r2 = (n) => Math.round(n * 100) / 100;
const LOTS_MONTRES = 6;
const CLES_SEMAINE = ["dim", "lun", "mar", "mer", "jeu", "ven", "sam"];
const enCarte = (lignes) => {
  const carte = new Map();
  for (const l of lignes) carte.set(l.employeId, [...(carte.get(l.employeId) || []), l]);
  return carte;
};

// Ses poinçons sur les bons et les tâches internes, sans les détails
const chargerPoincons = (depuis, seul) => {
  const requete = { where: { OR: [{ debut: { gte: depuis } }, { fin: null }], ...(seul && { employeId: seul }) }, select: { id: true, employeId: true, debut: true, fin: true, accepteDebut: true, accepteFin: true }, orderBy: { debut: "asc" } };
  return Promise.all([prisma.entreeTemps.findMany(requete), prisma.entreeTempsInterne.findMany(requete)]);
};
// Le détail de ceux à montrer : le travail et le véhicule. → Map id → { … }
async function detaillerPoincons(bons, internes) {
  const vehicule = { select: { marque: true, modele: true, plaque: true } };
  const [b, i] = await Promise.all([
    bons.length ? prisma.entreeTemps.findMany({ where: { id: { in: bons } }, select: { id: true, probleme: { select: { id: true, description: true, bon: { select: { id: true, numero: true, clientNomAffiche: true, client: { select: { nom: true } }, statut: true, vehicule, vehiculeVente: { select: { vehicule } } } } } } } }) : [],
    internes.length ? prisma.entreeTempsInterne.findMany({ where: { id: { in: internes } }, select: { id: true, tacheInterne: { select: { nom: true } } } }) : [],
  ]);
  return new Map([
    ...b.map(({ id, probleme: p }) => [id, { travail: p.description, tacheId: p.id, bon: { id: p.bon.id, numero: p.bon.numero, client: nomClientBon(p.bon) }, facture: p.bon.statut === "TERMINE", vehicule: nomCourtVehicule(p.bon.vehicule || p.bon.vehiculeVente?.vehicule, estVr) || undefined }]),
    ...i.map((x) => [x.id, { travail: x.tacheInterne?.nom }]),
  ]);
}

// Ce que le calendrier lui réserve aujourd'hui et qui n'est pas commencé
async function rendezVousAFaire(jour, seul) {
  const vehicule = { select: { id: true, annee: true, marque: true, modele: true, plaque: true, niv: true } };
  const rdvs = await prisma.rendezVous.findMany({
    where: { statut: { not: "ANNULE" }, employeId: seul || { not: null }, date: { gte: jour.debut, lte: jour.fin } }, orderBy: { date: "asc" },
    select: {
      id: true, employeId: true, date: true, dureeMinutes: true, motif: true, vehiculeInfo: true, vehiculeDetails: true, clientNom: true, client: { select: { vehicules: vehicule } },
      bon: { select: { id: true, numero: true, clientNomAffiche: true, client: { select: { nom: true } }, statut: true, pretLe: true, vehicule, problemes: { select: { _count: { select: { entreesTemps: true } } } } } },
    },
  });
  return rdvs.filter((r) => !r.bon || (r.bon.statut !== "TERMINE" && !r.bon.pretLe && !r.bon.problemes.some((p) => p._count.entreesTemps))).map((r) => {
    const v = r.bon?.vehicule || vehiculeDuRendezVous(r.vehiculeDetails, r.vehiculeInfo, r.client?.vehicules || []) || r.vehiculeDetails;
    return { employeId: r.employeId, id: r.id, bonId: r.bon?.id, numero: r.bon?.numero, client: r.bon ? nomClientBon(r.bon) : undefined, debut: r.date.toISOString(), duree: r.dureeMinutes / 60, travail: motifCourt(r.motif), vehicule: nomCourtVehicule(v, estVr) || r.vehiculeInfo || r.clientNom };
  });
}

// Les paies régulières les plus récentes : ce que coûte chacune et quand elle
// est versée
export async function dernieresPaies() {
  const lots = await prisma.lotPaie.findMany({
    where: { typePaie: "REGULIERE" }, orderBy: { periodeFin: "desc" }, take: LOTS_MONTRES,
    select: { id: true, numero: true, statut: true, dateVersementPrevue: true, periodeFin: true, paies: { where: { statut: { not: "CORRIGEE" } }, select: { salaireNet: true } } },
  });
  return lots.map((l) => ({
    id: l.id, numero: l.numero, brouillon: l.statut === "BROUILLON", prevue: l.dateVersementPrevue?.toISOString().slice(0, 10) || null, periodeFin: l.periodeFin.toISOString().slice(0, 10),
    n: l.paies.length, net: r2(l.paies.reduce((t, p) => t + p.salaireNet, 0)),
  }));
}

// → { employes : [{ id, nom, role, numero, assignation, telephone, courriel,
//   actif, photoLe, gerable (d'un niveau que cette personne peut gérer),
//   journee, prevus, jours : { « AAAA-MM-JJ » : { h, b (sur les bons ; sans
//   bons, sur les tâches), vif (encore en marche) } }, dernier, oublis }],
//   acces : { quarts (module actif), pointage (des heures à montrer), bons,
//   feuilles, productivite, paie, roles }, regles : { heures, diner }, semaine,
//   passee : les jours de la semaine de paie, paies, charge }
// seul : un employé, pour sa propre page (Horodateur) ; paies : false, sans
// les dernières paies
export async function chargerEmployes(session, { seul = null, paies = true } = {}) {
  const maintenant = new Date(), aujourdhui = dateAujourdhuiQuebec(), jour = limitesJourQuebec(aujourdhui);
  const quarts = await quartsActif();
  if (quarts) await fermerQuartsOublies(seul || undefined);
  const bons = !sectionRetiree("operations"), pointage = quarts || !sectionRetiree("horodateur");
  const semaine = semaineDePaie(aujourdhui), passee = semaineDePaie(decalerCle(aujourdhui, -7)), depuis = limitesJourQuebec(passee[0]).debut;
  const [comptes, { heures, diner }, feuilles, productivite, paie, roles, calendrier] = await Promise.all([
    // Seulement ce que la page affiche — jamais le mot de passe haché ni le NIP
    prisma.user.findMany({ where: { id: seul || undefined }, select: { id: true, nom: true, courriel: true, role: true, actif: true, assignation: true, telephone: true, numeroEmploye: true, photo: { select: { ajouteLe: true } } }, orderBy: { nom: "asc" } }),
    chargerReglagesDisponibilites(),
    quarts && aAccesSection(session, "employes"),
    Promise.all([aAccesSection(session, "jobs-temps-reel"), productiviteActif()]).then(([a, b]) => a && b && !sectionRetiree("jobs-temps-reel")),
    accesPaieActif(session),
    peutGererRoles(session),
    lireParametre("module_calendrier"),
  ]);
  const acces = { quarts, pointage, bons, feuilles, productivite, paie, roles };
  const fiches = comptes.map(({ photo, numeroEmploye, ...e }) => ({
    ...e, numero: numeroEmploye, photoLe: photo?.ajouteLe.toISOString() || null, gerable: estNiveauMaxOuDev(session) || niveauRole(e.role) <= niveauRole(session.role), journee: [], prevus: [], jours: {}, dernier: null, oublis: [],
  }));
  const reste = { acces, regles: { heures, diner }, semaine, passee, aujourdhui, charge: maintenant.toISOString(), paies: paie && paies ? await dernieresPaies() : null };
  if (!pointage) return { employes: fiches, ...reste };

  const [[surBons, internes], presence, saisies, verrous, rdvs] = await Promise.all([
    chargerPoincons(depuis, seul),
    quarts ? chargerJoursParEmploye(depuis, jour.fin, seul) : null,
    quarts ? [] : prisma.heuresJourEmploye.findMany({ where: { date: { gte: passee[0], lte: aujourdhui }, employeId: seul || undefined }, select: { employeId: true, date: true, heures: true } }),
    feuilles ? prisma.periodeTemps.findMany({ where: { statut: "VERROUILLEE", fin: { gte: passee[0] } }, select: { debut: true, fin: true } }) : [],
    bons && calendrier !== "inactif" ? rendezVousAFaire(jour, seul) : [],
  ]);
  // Poinçons à vérifier : ceux de la page Productivité par employés
  const debutSuspects = new Date(jour.debut.getTime() - JOURS_POINCONS_OUBLIES * 86400000);
  const suspects = new Set((productivite ? [...surBons, ...internes] : []).filter((p) => (!p.fin || p.fin >= debutSuspects) && estPoinconSuspect(p, maintenant)).map((p) => p.id));
  const duJour = (p) => cleJourQuebec(p.debut) === aujourdhui;
  const aDetailler = (l) => l.filter((p) => duJour(p) || suspects.has(p.id)).map((p) => p.id);
  const details = await detaillerPoincons(aDetailler(surBons), aDetailler(internes));
  const [bonsDe, internesDe, saisiesDe, rdvsDe] = [surBons, internes, saisies, rdvs].map(enCarte);

  for (const e of fiches) {
    const siens = [...(bonsDe.get(e.id) || []).map((p) => ({ ...p, genre: "bon" })), ...(internesDe.get(e.id) || []).map((p) => ({ ...p, genre: "interne" }))];
    const recents = siens.filter((p) => p.debut >= depuis);
    const jours = quarts ? presence.parEmploye.get(e.id) || new Map()
      : calculerJours({ quarts: [], entreesBons: recents.filter((p) => p.genre === "bon"), entreesInternes: recents.filter((p) => p.genre === "interne"), reglages: { dureeDinerMinutes: 0 }, maintenant });
    const auDiner = quarts && !presence.reglages.dinerPaye && jours.get(aujourdhui)?.segments.some((c) => c.type === "DINER" && !c.fin);
    for (const [cle, j] of jours) {
      const enMarche = cle === aujourdhui && !auDiner && (j.enCours || recents.some((p) => !p.fin && duJour(p)));
      if (j.payees > 0 || enMarche) e.jours[cle] = { h: r2(j.payees), b: r2(bons ? j.bons : j.internes), ...(enMarche && { vif: true }) };
    }
    for (const s of saisiesDe.get(e.id) || []) e.jours[s.date] = { h: s.heures, b: Math.min(s.heures, e.jours[s.date]?.b || 0) };
    e.dernier = [...jours.keys()].sort().pop() || null;

    const auj = jours.get(aujourdhui);
    const segment = (genre, s, plus) => ({ id: s.id, genre, debut: s.debut.toISOString(), fin: s.fin?.toISOString() || null, ...plus });
    e.journee = [
      ...(auj?.quarts || []).map((q) => segment("poste", q)), ...(auj?.segments || []).map((c) => segment("pause", c, { diner: c.type === "DINER" })),
      ...siens.filter(duJour).map((p) => segment(p.genre, p, { ...details.get(p.id), facture: undefined })),
    ].sort((a, b) => a.debut.localeCompare(b.debut));
    e.prevus = (rdvsDe.get(e.id) || []).map(({ employeId, ...r }) => r); // eslint-disable-line no-unused-vars

    // Ses sorties oubliées (jamais dans une période approuvée), avec les
    // poinçons restés ouverts le même jour ; puis ses autres poinçons suspects
    const ferme = (cle) => heures[CLES_SEMAINE[new Date(`${cle}T12:00:00Z`).getUTCDay()]]?.fermeture || null;
    const aVerifier = siens.filter((p) => suspects.has(p.id) && !details.get(p.id)?.facture);
    if (feuilles) {
      for (const [cle, j] of jours) {
        if (cle >= aujourdhui || verrous.some((v) => v.debut <= cle && v.fin >= cle)) continue;
        for (const q of j.quarts.filter((x) => x.fermeAuto || !x.fin)) {
          const avec = aVerifier.filter((p) => !p.fin && cleJourQuebec(p.debut) === cle && p.debut >= q.debut);
          e.oublis.push({ genre: "quart", id: q.id, jour: cle, debut: q.debut.toISOString(), fin: q.fin?.toISOString() || null, ferme: ferme(cle), poincons: avec.map((p) => ({ genre: p.genre, id: p.id, debut: p.debut.toISOString() })) });
        }
      }
    }
    const joints = new Set(e.oublis.flatMap((o) => o.poincons.map((p) => p.id)));
    for (const p of aVerifier.filter((x) => !joints.has(x.id))) {
      const cle = cleJourQuebec(p.debut), d = details.get(p.id);
      e.oublis.push({ genre: p.genre, id: p.id, jour: cle, debut: p.debut.toISOString(), fin: p.fin?.toISOString() || null, ferme: ferme(cle), travail: d?.travail, numero: d?.bon?.numero, poincons: [] });
    }
    e.oublis.sort((a, b) => b.debut.localeCompare(a.debut));
  }
  return { employes: fiches, ...reste };
}

// Ses heures payées jour par jour depuis un moment, comptées comme sur la page
// des Employés. → { « AAAA-MM-JJ » : heures }
export async function heuresParJour(employeId, depuis) {
  const aujourdhui = dateAujourdhuiQuebec(), depuisLe = cleJourQuebec(depuis);
  if (await quartsActif()) {
    const jours = (await chargerJoursParEmploye(depuis, limitesJourQuebec(aujourdhui).fin, employeId)).parEmploye.get(employeId) || new Map();
    return Object.fromEntries([...jours].filter(([, j]) => j.payees > 0).map(([cle, j]) => [cle, r2(j.payees)]));
  }
  const [[surBons, internes], saisies] = await Promise.all([
    chargerPoincons(depuis, employeId),
    prisma.heuresJourEmploye.findMany({ where: { employeId, date: { gte: depuisLe, lte: aujourdhui } }, select: { date: true, heures: true } }),
  ]);
  const recents = (l) => l.filter((p) => p.debut >= depuis);
  const jours = calculerJours({ quarts: [], entreesBons: recents(surBons), entreesInternes: recents(internes), reglages: { dureeDinerMinutes: 0 }, maintenant: new Date() });
  return Object.fromEntries([...[...jours].map(([cle, j]) => [cle, r2(j.payees)]), ...saisies.map((x) => [x.date, x.heures])].filter(([, h]) => h > 0));
}

// Vacances accumulées sur ses paies, moins celles déjà versées
export async function soldeVacances(employeId) {
  const somme = (typePaie, champ) => prisma.paie.aggregate({ where: { employeId, statut: { not: "CORRIGEE" }, typePaie }, _sum: { [champ]: true } }).then((x) => x._sum[champ] || 0);
  const [accumule, verse] = await Promise.all([somme("REGULIERE", "vacancesAccumulees"), somme("VACANCES", "salaireBrut")]);
  return Math.max(0, accumule - verse);
}

// Le travail qu'il a en main : le temps déjà passé dessus (tout le monde
// compris) et le temps prévu, comme dans l'aperçu d'un bon
async function travailEnMain(employeId) {
  const chrono = await prisma.entreeTemps.findFirst({ where: { employeId, fin: null, debut: { gte: limitesJourQuebec(dateAujourdhuiQuebec()).debut } }, orderBy: { debut: "desc" }, select: { problemeId: true, probleme: { select: { bonId: true } } } });
  if (!chrono) return null;
  const [bon, soumission, historique] = await Promise.all([
    prisma.bonTravail.findUnique({ where: { id: chrono.probleme.bonId }, select: { id: true, vehicule: { select: { marque: true } }, problemes: { include: { entreesTemps: { select: { debut: true, fin: true } } } } } }),
    prisma.soumission.findUnique({ where: { bonId: chrono.probleme.bonId }, select: { taches: true } }),
    historiqueTemps(),
  ]);
  const tache = bon && tachesDuBon(bon).find((t) => t.id === chrono.problemeId), prevu = tache && tempsPrevus(bon, { soumission, historique }).get(tache.id);
  if (!prevu) return null;
  const { fait, actifs } = tempsTache(tache);
  return { fait, actifs: actifs.map((d) => d.toISOString()), prevu };
}

// Le détail de celui de l'aperçu. → { id, embauche, travail, paie : { vacances,
// derniere : { net, le } } (null sans accès à la Paie) }, ou null
export async function apercuEmploye(id, { paie }) {
  const employe = await prisma.user.findUnique({ where: { id }, select: { dateEmbauche: true } });
  if (!employe) return null;
  const [travail, vacances, derniere] = await Promise.all([
    sectionRetiree("operations") ? null : travailEnMain(id),
    paie ? soldeVacances(id) : null,
    paie ? prisma.paie.findFirst({ where: { employeId: id, statut: "VERSEE" }, orderBy: [{ dateVersement: "desc" }, { creeLe: "desc" }], select: { salaireNet: true, dateVersement: true, periodeFin: true } }) : null,
  ]);
  return {
    id, embauche: employe.dateEmbauche?.toISOString().slice(0, 10) || null, travail,
    paie: paie ? { vacances: r2(vacances), derniere: derniere && { net: derniere.salaireNet, le: (derniere.dateVersement || derniere.periodeFin).toISOString().slice(0, 10) } } : null,
  };
}
