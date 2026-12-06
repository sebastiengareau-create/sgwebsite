// Facture comptoir — vente de pièces, de services ou de main-d'œuvre à prix
// fixe qui n'a rien à voir avec un véhicule (client qui passe acheter une
// pièce, remorquage, frais de service, travail facturé à l'heure…).
//
// C'est un bon de travail ordinaire marqué `comptoir` : même fiche, mêmes
// lignes, pièces, escompte, dépôts, facture et paiements. Il n'a pas de
// véhicule, ne s'inscrit pas au calendrier, n'a pas de poinçon et
// n'apparaît pas dans la vue des mécaniciens.
//
// Services et main-d'œuvre (lib/piecesSoumission.js, lireLigneService) :
// lignes à prix fixe — quantité × prix unitaire — sur le poste de revenu
// choisi : main-d'œuvre (4000, heures × taux), remorquage, alignement…
// Le revenu va au compte du poste (lib/comptabilite.js, posterFactureEmise).
// La main-d'œuvre porte son coût — heures × coûtant horaire des Paramètres
// (coutLigneMainOeuvre), figé sur la ligne — pour la rentabilité de la facture.
//
// Client de passage (sans dossier) : un client interne unique, créé au
// premier besoin et retrouvé ensuite par son id gardé dans les paramètres.
import { prisma } from "./prisma";
import { prochainNumeroClient, creerAvecNumero } from "./numerotation";
import { COMPTES_REVENU_RESERVES } from "./comptabilite";
import { COMPTE_MAIN_OEUVRE_FIXE, coutLigneMainOeuvre } from "./piecesSoumission";

const CLE_CLIENT_PASSAGE = "client_comptoir_passage";
export const NOM_CLIENT_PASSAGE = "Client de passage";

// Ligne créée avec la facture quand aucune n'est entrée
export const LIGNE_COMPTOIR_DEFAUT = "Vente au comptoir";

export async function obtenirClientPassage() {
  const param = await prisma.parametre.findUnique({ where: { cle: CLE_CLIENT_PASSAGE } });
  if (param?.valeur) {
    const client = await prisma.client.findUnique({ where: { id: param.valeur } });
    if (client) return client;
  }
  const client = await creerAvecNumero(prochainNumeroClient, (numero) => prisma.client.create({ data: { numero, nom: NOM_CLIENT_PASSAGE } }));
  await prisma.parametre.upsert({
    where: { cle: CLE_CLIENT_PASSAGE },
    update: { valeur: client.id },
    create: { cle: CLE_CLIENT_PASSAGE, valeur: client.id },
  });
  return client;
}

export const NOM_POSTE_MAIN_OEUVRE = "Main-d'œuvre";

// Poste d'une ligne de service → { nom } (imprimé sur la facture) ou
// { erreur } : main-d'œuvre à prix fixe, ou un compte de revenu actif du plan
// comptable hors des comptes réservés (pièces, vente de véhicules)
export async function verifierPosteService(poste) {
  if (poste === COMPTE_MAIN_OEUVRE_FIXE) return { nom: NOM_POSTE_MAIN_OEUVRE };
  if (COMPTES_REVENU_RESERVES.includes(poste)) return { erreur: "Poste de revenu invalide." };
  const compte = await prisma.compte.findUnique({ where: { numero: poste } });
  if (!compte || compte.type !== "REVENU" || !compte.actif) return { erreur: "Poste de revenu invalide." };
  return { nom: compte.nom };
}

// Coût de la main-d'œuvre d'une ligne de service (null pour un autre poste),
// au coûtant horaire des Paramètres du moment
export async function coutMainOeuvreService(data) {
  if (data.categorieRevenu !== COMPTE_MAIN_OEUVRE_FIXE) return null;
  const param = await prisma.parametre.findUnique({ where: { cle: "cout_horaire_mecanicien" } });
  return coutLigneMainOeuvre(data, Number(param?.valeur || 95));
}
