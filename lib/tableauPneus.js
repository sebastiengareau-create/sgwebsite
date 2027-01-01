// Entreposage de pneus (/pneus) : tous les jeux avec leur client, leur véhicule
// et le rendez-vous qui vient, et le détail d'un jeu pour l'aperçu. Les règles
// et les textes sont dans lib/pneusVisuel.js.
import { prisma } from "./prisma";
import { ficheVehicule, genreDe, photoVehicule } from "./apercuVehicule";
import { lireParametre } from "./parametres";
import { clientDuRendezVous, indexParNom } from "./clientsVisuel";
import { rendezVousDuJeu } from "./pneusVisuel";
import { dateAujourdhuiQuebec, limitesJourQuebec } from "./temps";

const VEHICULE = { id: true, annee: true, marque: true, modele: true, version: true, plaque: true, niv: true };
const CLIENT = { id: true, nom: true, telephone: true, courriel: true, promotionsRefuseesLe: true, vehicules: { select: VEHICULE } };
const MOUVEMENTS = { type: true, date: true };

// Rendez-vous à venir par client, du plus proche au plus loin. clients : ceux
// qui ont un jeu ; pris en ligne, un rendez-vous n'est relié à personne : on
// reconnaît le client à son nom et à son téléphone ou son courriel
async function rendezVousParClient(clients) {
  if (!clients.length || (await lireParametre("module_calendrier")) === "inactif") return new Map();
  const rdvs = await prisma.rendezVous.findMany({
    where: { statut: "CONFIRME", date: { gte: limitesJourQuebec(dateAujourdhuiQuebec()).debut }, OR: [{ clientId: { in: clients.map((c) => c.id) } }, { clientId: null }] },
    orderBy: { date: "asc" },
    select: { id: true, clientId: true, clientNom: true, clientTelephone: true, clientCourriel: true, date: true, motif: true, taches: true, vehiculeInfo: true, vehiculeDetails: true, bon: { select: { vehiculeId: true } } },
  });
  const noms = indexParNom(clients), parClient = new Map();
  for (const { bon, ...r } of rdvs) {
    const clientId = r.clientId || clientDuRendezVous(r, noms)?.id;
    if (clientId) parClient.set(clientId, [...(parClient.get(clientId) || []), { ...r, vehiculeId: bon?.vehiculeId }]);
  }
  return parClient;
}

const court = (r) => r && { id: r.id, date: r.date.toISOString(), motif: r.motif };

// Un jeu tel que la page le reçoit. rdv : celui de la pose ; autreRdv : une
// visite pour autre chose
function pourLaPage(jeu, rdvs) {
  const { client: { vehicules, ...client }, vehicule, ...reste } = jeu;
  const { pose, autre } = jeu.statut === "ENTREPOSE" ? rendezVousDuJeu(jeu, rdvs.get(jeu.clientId), vehicules) : {};
  return { ...reste, client, vehicule: vehicule && { ...vehicule, genre: genreDe(vehicule) }, rdv: court(pose) || null, autreRdv: court(autre) || null };
}
const clientsDe = (jeux) => [...new Map(jeux.map((j) => [j.client.id, j.client])).values()];

export async function chargerPneus() {
  const jeux = await prisma.jeuPneus.findMany({
    // Dernière entrée ou sortie : avancement de la saison, jeux oubliés
    include: { client: { select: CLIENT }, vehicule: { select: VEHICULE }, mouvements: { where: { type: { in: ["ENTREE", "SORTIE"] } }, orderBy: { date: "desc" }, take: 1, select: MOUVEMENTS } },
    orderBy: { numero: "asc" },
  });
  const rdvs = await rendezVousParClient(clientsDe(jeux.filter((j) => j.statut === "ENTREPOSE")));
  return jeux.map((j) => pourLaPage(j, rdvs));
}

// Ce que l'aperçu ajoute : l'historique, les photos, le véhicule et les autres
// jeux du même véhicule. null s'il n'existe pas
export async function apercuDuJeu(id) {
  const jeu = await prisma.jeuPneus.findUnique({
    where: { id },
    include: {
      client: { select: CLIENT }, vehicule: { select: VEHICULE },
      mouvements: { orderBy: { date: "desc" }, include: { bon: { select: { id: true, numero: true } } } },
      photos: { orderBy: { ajouteeLe: "asc" }, select: { id: true } },
    },
  });
  if (!jeu) return null;
  const { mouvements, photos, ...reste } = jeu;
  const [rdvs, photo, autres] = await Promise.all([
    rendezVousParClient(jeu.statut === "ENTREPOSE" ? [jeu.client] : []),
    photoVehicule({ vehiculeId: jeu.vehiculeId }),
    prisma.jeuPneus.findMany({
      where: { id: { not: jeu.id }, clientId: jeu.clientId, statut: { not: "REMIS" }, ...(jeu.vehiculeId && { vehiculeId: jeu.vehiculeId }) },
      select: { id: true, numero: true, saison: true, dimension: true, statut: true, emplacement: true }, orderBy: { numero: "asc" },
    }),
  ]);
  return {
    ...pourLaPage({ ...reste, mouvements: mouvements.filter((m) => m.type === "ENTREE" || m.type === "SORTIE").slice(0, 1).map(({ type, date }) => ({ type, date })) }, rdvs),
    photos, autres, photo, fiche: ficheVehicule(jeu.vehicule),
    historique: mouvements.map((m) => ({ id: m.id, type: m.type, emplacement: m.emplacement, date: m.date, employeNom: m.employeNom, note: m.note, bon: m.bon })),
  };
}

// Les autres jeux du même client, pas encore remis : pour leurs étiquettes au
// bandeau de sa fiche
export async function autresJeux(jeu) {
  const jeux = await prisma.jeuPneus.findMany({
    where: { id: { not: jeu.id }, clientId: jeu.clientId, statut: { not: "REMIS" } },
    include: { client: { select: CLIENT }, vehicule: { select: VEHICULE }, mouvements: { where: { type: { in: ["ENTREE", "SORTIE"] } }, orderBy: { date: "desc" }, take: 1, select: MOUVEMENTS } }, orderBy: { numero: "asc" },
  });
  const rdvs = await rendezVousParClient(clientsDe(jeux.filter((j) => j.statut === "ENTREPOSE")));
  return jeux.map((j) => pourLaPage(j, rdvs));
}
