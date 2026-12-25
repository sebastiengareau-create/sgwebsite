// Calendrier (/secretaire/calendrier) : les rendez-vous du mois affiché et des
// prochaines semaines, les heures d'ouverture et les périodes bloquées, et le
// détail d'un rendez-vous pour l'aperçu. Les règles et les textes sont dans
// lib/calendrierVisuel.js.
import { prisma } from "./prisma";
import { derniereVisite, ficheVehicule, genreDe, photoVehicule } from "./apercuVehicule";
import { etatBonRdv, lundi, semainesDuMois } from "./calendrierVisuel";
import { separerMarque } from "./catalogueVr";
import { clientDuRendezVous, indexParNom, nomVehicule, vehiculeDuRendezVous } from "./clientsVisuel";
import { chargerReglagesDisponibilites } from "./disponibilites";
import { decalerCle } from "./regroupementDates";
import { apercuDuBon, etapesTravaux } from "./tableauBons";
import { dateAujourdhuiQuebec, limitesJourQuebec } from "./temps";
import { lireReglagesTextos, textosActifs } from "./textosAuto";
import { ORDRE_TACHES } from "./ordreTaches";

const HORIZON = 35; // jours chargés à partir d'aujourd'hui : prochaines places, rappels, liste
const APRES_MOIS = 14; // et après le mois affiché : la liste montre deux semaines
const VEHICULE = { id: true, annee: true, marque: true, modele: true, version: true, plaque: true, niv: true };
const CHAMPS = {
  id: true, clientId: true, clientNom: true, clientTelephone: true, date: true, dureeMinutes: true, motif: true, statut: true, source: true, employeId: true, rappelLe: true,
  vehiculeInfo: true, vehiculeDetails: true,
  client: { select: { telephone: true, vehicules: { select: VEHICULE } } },
  bon: {
    select: {
      id: true, numero: true, statut: true, pretLe: true, creeLe: true, vehicule: { select: VEHICULE }, facture: { select: { statut: true } },
      problemes: { select: { entreesTemps: { where: { fin: null }, select: { employe: { select: { nom: true } } } } } },
    },
  },
};
const sansVides = (objet) => Object.fromEntries(Object.entries(objet).filter(([, v]) => v !== null && v !== undefined && v !== "" && v !== false));
const prenom = (nom) => String(nom || "").trim().split(/\s+/)[0];

// Le véhicule attendu : celui du bon, sinon celui du rendez-vous — reconnu
// dans le dossier du client, ou tel qu'il a été écrit. null : rien d'écrit
function vehiculeAttendu(rdv, client = rdv.client) {
  if (rdv.bon?.vehicule) return rdv.bon.vehicule;
  const { vehiculeDetails: details, vehiculeInfo: info } = rdv;
  return vehiculeDuRendezVous(details, info, client?.vehicules || []) || (nomVehicule(details) ? details : info ? { modele: info } : null);
}

// Le dessin d'un véhicule écrit d'un trait : « 2019 Ford F-150 », « Honda Fit »
const genreAttendu = (v) => genreDe(!v.marque && v.modele ? separerMarque(v.modele.replace(/^\d{4}\s+/, "")) : v);

// Un rendez-vous tel que la page le reçoit ; ce qui est vide n'est pas envoyé
function pourLaPage(rdv) {
  const vehicule = vehiculeAttendu(rdv), { bon } = rdv;
  const chronos = bon ? [...new Set(bon.problemes.flatMap((p) => p.entreesTemps.map((t) => prenom(t.employe?.nom)).filter(Boolean)))] : [];
  return sansVides({
    id: rdv.id, date: rdv.date, duree: rdv.dureeMinutes, nom: rdv.clientNom, tel: rdv.clientTelephone || rdv.client?.telephone, clientId: rdv.clientId, motif: rdv.motif,
    source: rdv.source, employeId: rdv.employeId, annule: rdv.statut === "ANNULE", rappel: rdv.rappelLe,
    vehicule: vehicule && sansVides({ annee: vehicule.annee, marque: vehicule.marque, modele: vehicule.modele, plaque: vehicule.plaque, genre: genreAttendu(vehicule) }),
    bon: bon && sansVides({ id: bon.id, numero: bon.numero, ouvert: bon.creeLe, etat: etatBonRdv({ ...bon, chronos }), chronos: chronos.length ? chronos : null }),
  });
}

// jour : celui à montrer (« AAAA-MM-JJ »). → { rdvs, charge : les jours chargés,
// [{ debut, fin }], regles : pour lib/calendrierVisuel.js, periodes : bloquées,
// employes, rappelAuto : heure du texto automatique de la veille, ou null }
export async function chargerCalendrier(jour) {
  const aujourdhui = dateAujourdhuiQuebec(), semaines = semainesDuMois(jour);
  const charge = [
    { debut: semaines[0][0], fin: decalerCle(semaines[semaines.length - 1][6], APRES_MOIS) },
    { debut: lundi(aujourdhui), fin: decalerCle(aujourdhui, HORIZON) },
  ];
  const debuts = charge.map((c) => limitesJourQuebec(c.debut).debut);
  const [rdvs, employes, periodes, reglages, textos] = await Promise.all([
    prisma.rendezVous.findMany({ where: { OR: charge.map((c, i) => ({ date: { gte: debuts[i], lte: limitesJourQuebec(c.fin).fin } })) }, select: CHAMPS, orderBy: { date: "asc" } }),
    prisma.user.findMany({ where: { actif: true }, select: { id: true, nom: true, role: true }, orderBy: { nom: "asc" } }),
    prisma.periodeIndisponible.findMany({ where: { fin: { gt: new Date(Math.min(...debuts)) } }, select: { id: true, debut: true, fin: true, motif: true }, orderBy: { debut: "asc" } }),
    chargerReglagesDisponibilites(),
    textosActifs().then((actifs) => (actifs ? lireReglagesTextos() : null)),
  ]);
  const { heures, diner, capacite, intervalleMinutes } = reglages;
  return { rdvs: rdvs.map(pourLaPage), charge, employes, periodes, regles: { heures, diner, places: capacite, intervalle: intervalleMinutes }, rappelAuto: textos?.rappelRdv ? textos.heureRappel : null };
}

// Une journée au complet, à imprimer : avec les travaux demandés et la note.
// → { rdvs, noms : Map id d'un employé → son nom }
export async function rendezVousDuJour(jour) {
  const { debut, fin } = limitesJourQuebec(jour);
  const rdvs = await prisma.rendezVous.findMany({ where: { date: { gte: debut, lte: fin } }, select: { ...CHAMPS, taches: true, note: true, employe: { select: { nom: true } } }, orderBy: { date: "asc" } });
  return { rdvs: rdvs.map((r) => ({ ...pourLaPage(r), taches: r.bon ? [] : r.taches, note: r.note })), noms: new Map(rdvs.filter((r) => r.employe).map((r) => [r.employeId, r.employe.nom])) };
}

// Rendez-vous pris en ligne : relié à personne tant qu'il n'a pas de bon. On
// reconnaît le client à son nom et à son téléphone ou son courriel.
const DOSSIER = { id: true, nom: true, telephone: true, courriel: true, adresse: true, ville: true, vehicules: { orderBy: { creeLe: "desc" } } };
async function reconnaitre(rdv) {
  const fin = String(rdv.clientTelephone || "").replace(/\D/g, "").slice(-4), courriel = rdv.clientCourriel?.trim();
  const pareils = [fin.length === 4 && { telephone: { contains: fin } }, courriel && { courriel: { equals: courriel, mode: "insensitive" } }].filter(Boolean);
  return pareils.length ? clientDuRendezVous(rdv, indexParNom(await prisma.client.findMany({ where: { OR: pareils }, select: DOSSIER }))) : null;
}

// Un rendez-vous au complet, pour l'aperçu à côté du calendrier. null s'il
// n'existe pas.
export async function apercuDuRendezVous(id) {
  const rdv = await prisma.rendezVous.findUnique({
    where: { id },
    include: {
      client: { select: DOSSIER }, fichiers: { select: { id: true, nom: true, typeMime: true }, orderBy: { creeLe: "asc" } },
      bon: { select: { id: true, clientId: true, pretLe: true, vehiculeId: true, kilometrage: true, vehicule: true, problemes: { orderBy: ORDRE_TACHES, include: { pieces: true, entreesTemps: { select: { debut: true, fin: true, employe: { select: { nom: true } } } } } } } },
    },
  });
  if (!rdv) return null;
  const client = rdv.client || (await reconnaitre(rdv)), { bon } = rdv;
  const vehicule = vehiculeAttendu(rdv, client);
  const [detail, photo, derniere] = await Promise.all([
    bon && apercuDuBon(bon.id), photoVehicule({ bonId: bon?.id, vehiculeId: vehicule?.id }), derniereVisite(vehicule?.id, { sauf: bon?.id, avant: rdv.date }),
  ]);
  return {
    id, clientId: client?.id || bon?.clientId || null, vehiculeId: vehicule?.id || null,
    courriel: rdv.clientCourriel || client?.courriel || null,
    adresse: rdv.clientAdresse || client?.adresse || null, ville: rdv.clientVille || client?.ville || null,
    vehicule: ficheVehicule(vehicule, bon?.kilometrage ?? vehicule?.kilometrage), photo, derniere,
    taches: rdv.taches, note: rdv.note, pris: rdv.creeLe,
    fichiers: rdv.fichiers.map(({ typeMime, ...f }) => ({ ...f, image: typeMime.startsWith("image/") })),
    // Gardés seulement par le site : leurs noms
    ailleurs: !rdv.fichiers.length && rdv.pieceJointe ? rdv.piecesJointes : null,
    bon: detail && { pretLe: bon.pretLe, travaux: etapesTravaux(bon), temps: detail.temps, facture: detail.facture },
  };
}
