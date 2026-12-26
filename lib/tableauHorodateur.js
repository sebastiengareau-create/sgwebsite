// Horodateur (/mecanicien) : tout ce que la page montre, lu d'un coup — les
// bons pas encore facturés avec leurs travaux, leurs chronos et le temps prévu,
// les tâches internes, la journée et la semaine de la personne, et toute
// l'équipe pour le gérant. Ni plaque, ni NIV, ni prix : cette page est ouverte à
// l'atelier. Un mécanicien ne reçoit pas de quoi dire qu'un autre est en retard
// (sansRetard). Les règles et les textes sont dans lib/horodateurVisuel.js.
import { aAccesSection, estGerantOuDev, nomAffichageRole, ROLES_VALIDES } from "./auth";
import { historiqueTemps } from "./baremeTempsDonnees";
import { estVr } from "./client";
import { nomCourtVehicule } from "./clientsVisuel";
import { jobsDeplacementActif } from "./envois";
import { sansRetard } from "./horodateurVisuel";
import { inspectionActive } from "./inspections";
import { momentQuebec } from "./immobilierVisuel";
import { nomClientBon } from "./nomClient";
import { ORDRE_TACHES } from "./ordreTaches";
import { estLignePieceSoumission } from "./piecesSoumission";
import { prisma } from "./prisma";
import { etatQuart, fermerQuartsOublies, quartsActif } from "./quarts";
import { bonEstAVenir, cleJourQuebec } from "./regroupementDates";
import { STATUTS_ACTIFS } from "./statutsEnvoi";
import { tachesDuBon, tempsPrevus } from "./suiviBon";
import { chargerEmployes } from "./tableauEmployes";
import { dateQuebecStr } from "./temps";
import { libelleVehicule } from "./vehicules";
import { vignetteTravail } from "./visuelBon";

// Le développeur n'a pas de fiche d'employé : ni quart, ni journée, ni chrono
export const aUneFiche = (session) => !!session.id && session.role !== "DEVELOPPEUR";

// Son quart en cours (module Pointage de quart), pour les boutons d'arrivée, de
// dîner, de pause et de départ. → { travail : { debut } | null, coupure :
// { type, debut } | null }, ou null
export async function monQuart(session) {
  if (!aUneFiche(session) || !(await quartsActif())) return null;
  await fermerQuartsOublies(session.id);
  const { travail, coupure } = await etatQuart(session.id);
  // Un quart resté ouvert d'un autre jour ne compte pas comme celui d'aujourd'hui
  const duJour = travail && dateQuebecStr(travail.debut) === dateQuebecStr(new Date()) ? travail : null;
  return { travail: duJour && { debut: duJour.debut.toISOString() }, coupure: duJour && coupure ? { type: coupure.type, debut: coupure.debut.toISOString() } : null };
}

// Jobs en déplacement : les bons qu'on lui a envoyés, et s'il peut en être averti
export async function mesEnvois(session) {
  if (!(await jobsDeplacementActif())) return { envoyees: 0, avertir: false };
  const [envoyees, abonnements] = await Promise.all([
    prisma.envoiBon.count({ where: { employeId: session.id, statut: { in: STATUTS_ACTIFS } } }),
    prisma.abonnementPush.count({ where: { employeId: session.id } }),
  ]);
  return { envoyees, avertir: abonnements === 0 };
}

const VEHICULE = { select: { annee: true, marque: true, modele: true, version: true } };
const heures = (t) => (t.fin - t.debut) / 3600000;

async function chargerBons({ moiId, gerant }) {
  const [bons, historique, inspections] = await Promise.all([
    prisma.bonTravail.findMany({
      // Facture comptoir (lib/comptoir.js) : rien à faire pour l'atelier
      where: { statut: { not: "TERMINE" }, comptoir: false }, orderBy: { creeLe: "asc" },
      select: {
        id: true, numero: true, statut: true, datePrevue: true, creeLe: true, pretLe: true, clientNomAffiche: true, client: { select: { nom: true } },
        vehicule: VEHICULE, vehiculeVente: { select: { vehicule: VEHICULE } },
        rendezVous: { select: { statut: true, date: true, dureeMinutes: true, employe: { select: { id: true, nom: true } } } },
        problemes: {
          orderBy: ORDRE_TACHES,
          select: {
            id: true, description: true, categorieRevenu: true, factureQte: true, _count: { select: { photos: true } },
            entreesTemps: { select: { id: true, employeId: true, debut: true, fin: true, employe: { select: { nom: true } } }, orderBy: { debut: "asc" } },
            pieces: { select: { id: true, qte: true, bo: true, piece: { select: { nom: true, categorie: true } } } },
            // Inspection donnée en tâche (lib/inspections.js) : à ouvrir d'ici
            inspection: { select: { id: true, statut: true, points: { select: { etat: true } } } },
          },
        },
      },
    }),
    historiqueTemps(), inspectionActive(),
  ]);
  const soumissions = new Map((await prisma.soumission.findMany({ where: { bonId: { in: bons.map((b) => b.id) } }, select: { bonId: true, taches: { select: { description: true, tempsEstime: true, refusee: true } } } })).map((s) => [s.bonId, s]));
  const aujourdhui = cleJourQuebec(new Date());
  return bons.map((b) => {
    const vehicule = b.vehicule || b.vehiculeVente?.vehicule, rdv = b.rendezVous, prevus = tempsPrevus({ ...b, vehicule }, { soumission: soumissions.get(b.id), historique });
    const taches = tachesDuBon(b).map((t) => {
      const finies = t.entreesTemps.filter((x) => x.fin), i = inspections && t.inspection; // module désactivé : la tâche reste, sans son lien
      const tache = {
        id: t.id, nom: t.description, vignette: vignetteTravail(t.description, estVr), prevu: prevus.get(t.id) || null, photos: t._count.photos,
        fait: finies.reduce((s, x) => s + heures(x), 0), mien: finies.filter((x) => x.employeId === moiId).reduce((s, x) => s + heures(x), 0),
        actifs: t.entreesTemps.filter((x) => !x.fin).map((x) => ({ id: x.id, employeId: x.employeId, nom: x.employe.nom, debut: x.debut })),
        inspection: i ? { id: i.id, terminee: i.statut === "TERMINEE", faits: i.points.filter((p) => p.etat).length, total: i.points.length } : null,
      };
      return gerant ? tache : sansRetard(tache, moiId);
    });
    // Ses pièces : celles de l'inventaire, et les lignes de pièces d'une
    // soumission facturée telle quelle (lib/piecesSoumission.js)
    const pieces = b.problemes.flatMap((p) => [
      ...p.pieces.map((l) => ({ id: l.id, nom: l.piece.nom, categorie: l.piece.categorie, qte: l.qte, bo: l.bo })),
      ...(estLignePieceSoumission(p) && !p.pieces.length ? [{ id: p.id, nom: p.description, qte: p.factureQte ?? 1, bo: false }] : []),
    ]).filter((p) => p.qte > 0);
    return {
      id: b.id, numero: b.numero, client: nomClientBon(b), vehicule: libelleVehicule(vehicule), court: nomCourtVehicule(vehicule, estVr), datePrevue: b.datePrevue, creeLe: b.creeLe, pretLe: b.pretLe, avenir: bonEstAVenir(b, aujourdhui),
      // Réservé à quelqu'un au calendrier, aujourd'hui
      pour: rdv?.employe && rdv.statut !== "ANNULE" && cleJourQuebec(rdv.date) === aujourdhui ? { employeId: rdv.employe.id, nom: rdv.employe.nom, debut: rdv.date, duree: rdv.dureeMinutes / 60 } : null,
      taches, pieces,
    };
  });
}

// Les tâches sans bon : celles offertes, et celle désactivée pendant que
// quelqu'un y est encore
async function chargerInternes() {
  const taches = await prisma.tacheInterne.findMany({
    where: { OR: [{ actif: true }, { entreesTemps: { some: { fin: null } } }] }, orderBy: { creeLe: "asc" },
    select: { id: true, nom: true, entreesTemps: { where: { fin: null }, orderBy: { debut: "asc" }, select: { id: true, employeId: true, debut: true, employe: { select: { nom: true } } } } },
  });
  return taches.map((t) => ({ id: t.id, nom: t.nom, actifs: t.entreesTemps.map((x) => ({ id: x.id, employeId: x.employeId, nom: x.employe.nom, debut: x.debut })) }));
}

// Chacun, avec sa journée et ses heures (lib/tableauEmployes.js) : toute
// l'équipe pour le gérant, sinon seulement la personne connectée
async function chargerEquipe(session, gerant) {
  if (!gerant && !aUneFiche(session)) return null;
  const donnees = await chargerEmployes(session, { seul: gerant ? null : session.id, paies: false });
  if (!gerant) return { ...donnees, employes: donnees.employes.filter((e) => e.id === session.id) };
  const noms = Object.fromEntries(await Promise.all(ROLES_VALIDES.map(async (r) => [r, await nomAffichageRole(r)])));
  return { ...donnees, employes: donnees.employes.filter((e) => e.actif).map((e) => ({ ...e, nomRole: e.assignation || noms[e.role] })) };
}
// Ce qui sert à la page ; sa photo et son téléphone sont dans sa fiche, que le
// gérant voit s'il a accès aux Employés
const membre = (e, fiches) => ({ id: e.id, nom: e.nom, role: e.role, nomRole: e.nomRole || "", journee: e.journee, prevus: e.prevus, jours: e.jours, ...(fiches && { photoLe: e.photoLe, telephone: e.telephone, courriel: e.courriel }) });

// → { aujourdhui, charge, salutation, nom, gerant, moi (null : pas de fiche),
//   quarts, quart, equipe (gérant), bons, internes, regles, semaine, acces :
//   { fiches, feuilles }, envoyees, avertir }
export async function chargerHorodateur(session) {
  const gerant = estGerantOuDev(session), quart = await monQuart(session);
  const [equipe, bons, internes, envois, fiches] = await Promise.all([
    chargerEquipe(session, gerant), chargerBons({ moiId: session.id, gerant }), chargerInternes(), mesEnvois(session),
    gerant && aAccesSection(session, "employes"),
  ]);
  const { acces = {}, regles = null, semaine = [], employes = [] } = equipe || {}, moi = aUneFiche(session) ? employes.find((e) => e.id === session.id) : null;
  return {
    aujourdhui: cleJourQuebec(new Date()), charge: new Date().toISOString(), salutation: momentQuebec().salutation, nom: session.nom, gerant, moi: moi ? membre(moi) : null,
    quarts: !!acces.quarts, quart, equipe: gerant ? employes.map((e) => membre(e, fiches)) : [], bons, internes, regles, semaine,
    acces: { fiches, feuilles: gerant && !!acces.feuilles }, ...envois,
  };
}
