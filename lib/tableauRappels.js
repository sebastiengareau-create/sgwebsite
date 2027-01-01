// Données des Rappels d'entretien (/secretaire/clients/rappels) : les clients à
// relancer avec le courriel exact que chacun recevra, et les rappels de la
// dernière année avec ce qu'ils ont donné. Règles : lib/rappelsEntretien.js ;
// calculs et textes : lib/rappelsVisuel.js.
import { prisma } from "./prisma";
import { genreDe } from "./apercuVehicule";
import { obtenirInfosEntreprise } from "./config";
import { urlPhotoArrivee } from "./photosArrivee";
import { lireReglagesRappels, texteRappel, vehiculesARelancer } from "./rappelsEntretien";
import { parClient } from "./rappelsVisuel";
import { libelleVehicule } from "./vehicules";

const AN = 365 * 86400000;
const CHAMPS = { id: true, annee: true, marque: true, modele: true, version: true, niv: true, plaque: true };

export async function chargerRappels() {
  const maintenant = new Date();
  const reglages = await lireReglagesRappels();
  const [vehicules, entreprise, rappeles] = await Promise.all([
    vehiculesARelancer(reglages), obtenirInfosEntreprise(),
    prisma.vehicule.findMany({
      where: { rappelEntretienLe: { gte: new Date(maintenant - AN) }, vehiculeVente: null },
      orderBy: { rappelEntretienLe: "desc" },
      select: {
        ...CHAMPS, rappelEntretienLe: true,
        client: { select: { id: true, nom: true, telephone: true, rendezVous: { where: { date: { gte: maintenant }, statut: "CONFIRME" }, orderBy: { date: "asc" }, take: 1, select: { date: true } } } },
        bons: { where: { comptoir: false }, orderBy: { creeLe: "asc" }, select: { id: true, numero: true, creeLe: true } },
      },
    }),
  ]);
  const ids = vehicules.map((v) => v.id);
  const [details, photos] = await Promise.all([
    prisma.vehicule.findMany({ where: { id: { in: ids } }, select: CHAMPS }),
    prisma.photoArrivee.findMany({
      where: { position: { startsWith: "COIN" }, bon: { vehiculeId: { in: ids } } }, orderBy: [{ ajouteeLe: "desc" }, { position: "asc" }],
      select: { bonId: true, position: true, ajouteeLe: true, bon: { select: { vehiculeId: true } } },
    }),
  ]);
  const genre = new Map(details.map((v) => [v.id, genreDe(v)])), photo = new Map();
  for (const p of photos) if (!photo.has(p.bon.vehiculeId)) photo.set(p.bon.vehiculeId, { src: urlPhotoArrivee(p.bonId, p.position, p.ajouteeLe.toISOString()) });

  return {
    reglages,
    clients: parClient(vehicules).map((c) => ({
      ...c,
      courrielTexte: c.etat === "PRET" ? texteRappel({ nomClient: c.nom, vehicules: c.vehicules, entreprise, lien: reglages.lien }) : null,
      vehicules: c.vehicules.map(({ dejaRappele, ...v }) => ({ ...v, genre: genre.get(v.id), photo: photo.get(v.id) || null })), // eslint-disable-line no-unused-vars
    })),
    rappeles: rappeles.map((v) => {
      const visite = v.bons.find((b) => b.creeLe > v.rappelEntretienLe);
      return {
        id: v.id, client: { id: v.client.id, nom: v.client.nom, telephone: v.client.telephone }, vehicule: libelleVehicule(v) || v.plaque || "Véhicule", genre: genreDe(v),
        le: v.rappelEntretienLe, visite: visite ? { le: visite.creeLe, bonId: visite.id, numero: visite.numero } : null, rdv: visite ? null : v.client.rendezVous[0]?.date || null,
      };
    }),
    nomEntreprise: entreprise.nomEntreprise,
  };
}
