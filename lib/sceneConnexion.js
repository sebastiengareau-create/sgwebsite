// Scène décorative de la page de connexion, propre à chaque déclinaison
// (app/login/SceneConnexion.js) : l'atelier du garage, les VR du Premium avec
// sa cour de vente, le troupeau de la Ferme, la rue de plex de l'Immobilier,
// les condos de la Copropriété. Rien n'est lu dans la base avant la
// connexion : les véhicules, bêtes et immeubles sont inventés, sans lien.

const vehicule = (id, etat) => ({ id, cle: `connexion-${id}`, etat, texte: "" });

export const ATELIER_CONNEXION = {
  portes: [vehicule("p1", "TRAVAIL"), vehicule("p2", "COURS"), vehicule("p3", "COURS")],
  cour: [vehicule("c1", "PRET"), vehicule("c2", "ATTENTE")],
};

// Sans prix : la page de connexion d'un vrai client n'affiche pas de prix inventés
export const VENTE_CONNEXION = [vehicule("v1", "VENTE"), vehicule("v2", "VENTE")];

// Un petit troupeau : vaches et leurs veaux, un taureau, bouvillons et génisse
const bete = (id, categorie, extra = {}) => ({ id: `connexion-${id}`, categorie, sexe: categorie === "TAUREAU" || categorie === "BOUVILLON" ? "MALE" : "FEMELLE", genetique: "PUR", etat: null, texte: "", ...extra });
export const TROUPEAU_CONNEXION = [
  bete("v1", "VACHE"), bete("w1", "VEAU", { mereId: "connexion-v1" }),
  bete("t1", "TAUREAU"),
  bete("v2", "VACHE", { etat: "GESTANTE" }),
  bete("b1", "BOUVILLON", { genetique: "CROISE" }),
  bete("v3", "VACHE"), bete("w3", "VEAU", { mereId: "connexion-v3" }),
  bete("g1", "GENISSE"),
  bete("b2", "BOUVILLON"),
];

// Immeubles : logements numérotés par étage, fenêtres allumées (en règle)
function immeuble(id, type, etages, parEtage, { commerces = 0 } = {}) {
  const logements = [];
  for (let c = 0; c < commerces; c++) logements.push({ id: `${id}-c${c}`, numero: `${c + 1}`, type: "COMMERCIAL", etage: "RDC" });
  for (let e = 1; e <= etages; e++) {
    for (let n = 1; n <= parEtage; n++) logements.push({ id: `${id}-${e}${n}`, numero: `${e}0${n}`, type: "LOGEMENT", etage: String(commerces ? e + 1 : e) });
  }
  return { id: `connexion-${id}`, nom: "", type, logements };
}

export const RUE_IMMOBILIER = [
  immeuble("plex", "PLEX", 3, 1),
  immeuble("multi", "MULTILOGEMENT", 3, 2),
  immeuble("mixte", "MIXTE", 2, 1, { commerces: 2 }),
  immeuble("duplex", "PLEX", 2, 1),
];

export const RUE_COPROPRIETE = [
  immeuble("tour-a", "CONDO", 5, 3),
  immeuble("tour-b", "CONDO", 4, 2),
  immeuble("tour-c", "CONDO", 6, 2),
];

// Fenêtres de la rue : allumées, sauf quelques-unes éteintes pour la vie
export function infosRue(immeubles) {
  const infos = {};
  let i = 0;
  for (const im of immeubles) for (const l of im.logements) infos[l.id] = { etat: i++ % 7 === 3 ? "SANS" : "OK", texte: "" };
  return infos;
}

// Une phrase d'accueil par déclinaison
export const ACCROCHES = {
  garage: "Ton atelier t'attend.",
  premium: "Tes VR t'attendent.",
  ferme: "Ton troupeau t'attend.",
  immobilier: "Tes immeubles t'attendent.",
  copropriete: "Ta copropriété t'attend.",
  // kontrolshop lui-même (profil marqueGenerique) : tous les domaines
  kontrolshop: "Tous tes domaines, sous kontrol.",
};
