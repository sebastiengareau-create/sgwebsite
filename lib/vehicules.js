// Dossier véhicule d'un client — validation et formatage partagés entre les
// formulaires (navigateur) et les routes API (serveur), donc aucune
// dépendance serveur ici.

const LONGUEUR_NIV = 17;
const LONGUEUR_MAX_PLAQUE = 8;

// Un NIV (VIN) moderne compte exactement 17 caractères, chiffres et lettres
// majuscules sauf I, O et Q (trop faciles à confondre avec 1 et 0).
const CARACTERES_NIV = /^[A-HJ-NPR-Z0-9]*$/;

// Valeur de chaque caractère pour le chiffre de contrôle (position 9)
const TRANSLITTERATION = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
};
const POIDS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

// Code d'année (position 10) — le cycle se répète aux 30 ans
const CODES_ANNEE = "ABCDEFGHJKLMNPRSTVWXY123456789";

function nettoyerNiv(valeur) {
  return String(valeur || "").toUpperCase().replace(/[\s-]/g, "");
}

function nettoyerPlaque(valeur) {
  return String(valeur || "").toUpperCase().replace(/\s+/g, " ").trim();
}

function chiffreControleNiv(niv) {
  let somme = 0;
  for (let i = 0; i < LONGUEUR_NIV; i++) {
    const c = niv[i];
    const valeur = /\d/.test(c) ? Number(c) : TRANSLITTERATION[c];
    somme += valeur * POIDS[i];
  }
  const reste = somme % 11;
  return reste === 10 ? "X" : String(reste);
}

// → { erreur } si le NIV est inutilisable, sinon { avertissement? }.
// Un chiffre de contrôle qui ne concorde pas n'est qu'un avertissement :
// il est obligatoire en Amérique du Nord, mais pas sur tous les véhicules
// importés d'ailleurs.
function validerNiv(valeur) {
  const niv = nettoyerNiv(valeur);
  if (!niv) return {};
  if (!CARACTERES_NIV.test(niv)) {
    return { erreur: "Le NIV ne peut contenir que des chiffres et des lettres, sauf I, O et Q." };
  }
  if (niv.length !== LONGUEUR_NIV) {
    return { erreur: `Le NIV doit compter exactement ${LONGUEUR_NIV} caractères (${niv.length} entré${niv.length > 1 ? "s" : ""}).` };
  }
  if (chiffreControleNiv(niv) !== niv[8]) {
    return { avertissement: "Le chiffre de contrôle du NIV (9e caractère) ne concorde pas — vérifie qu'il n'y a pas d'erreur de frappe." };
  }
  return {};
}

// Année modèle déduite du 10e caractère. Pour les autos et camions légers,
// un 7e caractère alphabétique indique le cycle 2010-2039, numérique 1980-2009.
function anneeDepuisNiv(valeur) {
  const niv = nettoyerNiv(valeur);
  if (niv.length !== LONGUEUR_NIV) return null;
  const index = CODES_ANNEE.indexOf(niv[9]);
  if (index < 0) return null;
  const cycleRecent = /[A-Z]/.test(niv[6]);
  const annee = 1980 + index + (cycleRecent ? 30 : 0);
  return annee > new Date().getFullYear() + 2 ? annee - 30 : annee;
}

// Plaque du Québec : 6 ou 7 caractères, lettres, chiffres, parfois une
// espace ou un tiret. On reste permissif (plaques d'ailleurs, commerciales).
function validerPlaque(valeur) {
  const plaque = nettoyerPlaque(valeur);
  if (!plaque) return {};
  if (!/^[A-Z0-9 -]+$/.test(plaque)) return { erreur: "La plaque ne peut contenir que des lettres et des chiffres." };
  if (plaque.replace(/[ -]/g, "").length > LONGUEUR_MAX_PLAQUE) {
    return { erreur: `La plaque compte au plus ${LONGUEUR_MAX_PLAQUE} caractères.` };
  }
  return {};
}

// Kilométrage entré au formulaire (« 123 456 » ou « 123456 ») → entier, ou
// null s'il est vide ; undefined s'il est invalide.
function lireKilometrage(valeur) {
  const texte = String(valeur ?? "").replace(/\s/g, "");
  if (!texte) return null;
  const km = Number(texte);
  return Number.isInteger(km) && km >= 0 && km < 10000000 ? km : undefined;
}

// Normalise ce qu'un formulaire ou le site web envoie → { data } prêt pour
// Prisma, ou { erreur }. Un véhicule sans aucune information est « vide ».
// Le kilométrage n'est touché que s'il est envoyé (les véhicules à vendre
// ont le leur, sur leur fiche d'inventaire).
function normaliserVehicule(entree) {
  const e = entree || {};
  const anneeTexte = String(e.annee ?? "").trim();
  const annee = anneeTexte ? Number(anneeTexte) : null;
  if (anneeTexte && (!Number.isInteger(annee) || annee < 1900 || annee > new Date().getFullYear() + 2)) {
    return { erreur: "Année du véhicule invalide." };
  }
  const niv = nettoyerNiv(e.niv);
  const plaque = nettoyerPlaque(e.plaque);
  const verifNiv = validerNiv(niv);
  if (verifNiv.erreur) return { erreur: verifNiv.erreur };
  const verifPlaque = validerPlaque(plaque);
  if (verifPlaque.erreur) return { erreur: verifPlaque.erreur };
  const kilometrage = lireKilometrage(e.kilometrage);
  if (kilometrage === undefined) return { erreur: "Kilométrage invalide." };

  const texte = (v) => String(v ?? "").trim().slice(0, 100) || null;
  const data = {
    annee,
    marque: texte(e.marque),
    modele: texte(e.modele),
    version: texte(e.version),
    niv: niv || null,
    plaque: plaque || null,
    ...(e.kilometrage !== undefined && { kilometrage }),
  };
  const vide = Object.values(data).every((v) => v === null);
  return { data, vide };
}

// Véhicule de la base → valeurs du formulaire ChampsVehicule
function valeursFormulaireVehicule(v) {
  return {
    annee: v?.annee ? String(v.annee) : "",
    marque: v?.marque || "",
    modele: v?.modele || "",
    version: v?.version || "",
    niv: v?.niv || "",
    plaque: v?.plaque || "",
    kilometrage: v?.kilometrage != null ? String(v.kilometrage) : "",
  };
}

// « 123 456 km »
function texteKilometrage(km) {
  return km != null ? `${km.toLocaleString("fr-CA")} km` : "";
}

// « 2019 Honda Civic EX » — utilisé partout où le véhicule est affiché
function libelleVehicule(v) {
  if (!v) return "";
  return [v.annee, v.marque, v.modele, v.version].filter(Boolean).join(" ");
}

// Plaque, NIV et kilométrage : « Plaque ABC 123 · NIV 2HGFC… · 85 000 km »
function identifiantsVehicule(v) {
  if (!v) return "";
  return [v.plaque && `Plaque ${v.plaque}`, v.niv && `NIV ${v.niv}`, texteKilometrage(v.kilometrage)].filter(Boolean).join(" · ");
}

// Une ligne par identifiant pour les documents imprimés :
// [« NIV : 2HGFC… », « Plaque : ABC 123 », « Kilométrage : 85 000 km »]
function lignesIdentifiantsVehicule(v) {
  if (!v) return [];
  return [
    v.niv && `NIV : ${v.niv}`,
    v.plaque && `Plaque : ${v.plaque}`,
    v.kilometrage != null && `Kilométrage : ${texteKilometrage(v.kilometrage)}`,
  ].filter(Boolean);
}

// Ligne complète : « 2019 Honda Civic EX · Plaque ABC 123 · NIV 2HGFC… »
// NIV tiré de ce que lit la caméra : le code-barres de l'étiquette du
// cadre de porte (code 39, parfois précédé d'un « I » pour un véhicule
// importé), le code 2D du pare-brise ou d'un certificat, qui peut contenir
// d'autres renseignements. On cherche 17 caractères permis d'affilée, en
// préférant ceux dont le chiffre de contrôle concorde. → NIV ou null.
function nivDepuisCode(texte) {
  const brut = String(texte || "").toUpperCase();
  const candidats = [];
  for (const bloc of brut.split(/[^A-Z0-9]+/)) {
    if (bloc.length < LONGUEUR_NIV) continue;
    for (let i = 0; i + LONGUEUR_NIV <= bloc.length; i++) {
      const niv = bloc.slice(i, i + LONGUEUR_NIV);
      if (!CARACTERES_NIV.test(niv)) continue;
      const exact = bloc.length === LONGUEUR_NIV || (bloc.length === LONGUEUR_NIV + 1 && bloc[0] === "I" && i === 1);
      candidats.push({ niv, controle: chiffreControleNiv(niv) === niv[8], exact });
    }
  }
  const choix = candidats.find((c) => c.controle) || candidats.find((c) => c.exact);
  return choix ? choix.niv : null;
}

// NIV tiré du texte lu sur une photo de la plaquette du pare-brise
// (reconnaissance de texte). Le texte arrive avec ses erreurs et le reste de
// la photo (autocollants du verre, tableau de bord). Le NIV doit être un mot
// de 17 caractères, ou quelques mots voisins qui font exactement 17 (espaces
// lus au milieu) — jamais un bout pris dans du texte collé : sur un long
// texte, une fenêtre de 17 caractères sur 11 a par hasard un chiffre de
// contrôle concordant. Corrections : O et Q en 0, I en 1 (jamais dans un
// NIV) ; aux positions 9 (chiffre ou X) et 15 à 17 (toujours des chiffres),
// les lettres prises pour des chiffres (S → 5, B → 8…). Au moins 5 chiffres
// lus, dont 2 des 3 derniers, et un code d'année possible en position 10.
// → { niv, controle } ou null. controle faux : NIV à faire vérifier.
const LETTRE_POUR_CHIFFRE = { S: "5", B: "8", Z: "2", G: "6", D: "0", T: "7", L: "1", A: "4" };

function corrigerNivLu(brut) {
  // Un vrai NIV a ses chiffres à lui (positions 12 à 17 surtout) : on les
  // compte avant toute correction, pour qu'un mot ordinaire n'en devienne pas un.
  if ((brut.match(/[0-9OQ]/g) || []).length < 5) return null;
  if ((brut.slice(14).match(/[0-9OQ]/g) || []).length < 2) return null;
  const c = brut.replace(/[OQ]/g, "0").replace(/I/g, "1").split("");
  for (const i of [8, 14, 15, 16]) {
    if (i === 8 && c[i] === "X") continue;
    if (LETTRE_POUR_CHIFFRE[c[i]]) c[i] = LETTRE_POUR_CHIFFRE[c[i]];
  }
  const niv = c.join("");
  if (!CARACTERES_NIV.test(niv)) return null;
  if (!CODES_ANNEE.includes(niv[9])) return null;
  return niv;
}

function nivDepuisTexte(texte) {
  const lignes = String(texte || "").toUpperCase().split(/\r?\n/).map((l) =>
    l.split(/\s+/).map((m) => m.replace(/[^A-Z0-9]/g, "")).filter(Boolean)
  );
  const mots = lignes.flatMap((l, n) => l.map((m) => ({ m, n })));
  const candidats = []; // { niv, controle, rang } — rang : 0 un mot, 1 mots voisins, 2 d'une ligne à l'autre, 3 mot trop long
  const ajouter = (brut, rang) => {
    const niv = corrigerNivLu(brut);
    if (niv) candidats.push({ niv, controle: chiffreControleNiv(niv) === niv[8], rang });
  };
  mots.forEach(({ m, n }, i) => {
    if (m.length === LONGUEUR_NIV) ajouter(m, 0);
    // « VIN1HG… », « 1HG…352X » : un mot un peu trop long, gardé seulement si le contrôle concorde
    if (m.length > LONGUEUR_NIV && m.length <= LONGUEUR_NIV + 4) {
      for (let k = 0; k + LONGUEUR_NIV <= m.length; k++) ajouter(m.slice(k, k + LONGUEUR_NIV), 3);
    }
    // Mots voisins (espaces lus au milieu du NIV) : 4 au plus, de 3 caractères au moins
    if (m.length < 3) return;
    let joint = m;
    for (let j = i + 1; j < mots.length && j <= i + 3 && mots[j].m.length >= 3 && joint.length < LONGUEUR_NIV; j++) {
      joint += mots[j].m;
      if (joint.length === LONGUEUR_NIV) ajouter(joint, mots[j].n === n ? 1 : 2);
    }
  });
  const choix =
    candidats.filter((c) => c.controle).sort((a, b) => a.rang - b.rang)[0] ||
    // sans contrôle concordant, seulement un mot de 17 caractères (un caractère mal lu, à corriger)
    candidats.find((c) => c.rang === 0);
  return choix ? { niv: choix.niv, controle: choix.controle } : null;
}

function descriptionVehicule(v) {
  if (!v) return "";
  return [libelleVehicule(v) || "Véhicule", identifiantsVehicule(v)].filter(Boolean).join(" · ");
}

module.exports = {
  LONGUEUR_NIV,
  LONGUEUR_MAX_PLAQUE,
  nettoyerNiv,
  nettoyerPlaque,
  validerNiv,
  nivDepuisCode,
  nivDepuisTexte,
  validerPlaque,
  anneeDepuisNiv,
  lireKilometrage,
  normaliserVehicule,
  valeursFormulaireVehicule,
  texteKilometrage,
  libelleVehicule,
  identifiantsVehicule,
  lignesIdentifiantsVehicule,
  descriptionVehicule,
};
