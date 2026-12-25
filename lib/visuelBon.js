// Images de l'accueil des bons, sans base de données : la vignette de pièce
// d'un travail d'après ses mots (public/pieces) — ou d'une dépense, dans les
// Comptes à payer, d'une pièce, dans l'Inventaire, ou de ce que vend un
// fournisseur — et le dessin du genre de véhicule d'après sa fiche
// (public/vehicules) — quand aucune photo n'a été prise. Client et serveur.
// Vérifié par npm run test:garage.

import { normaliserRecherche } from "./recherche";

// ---------- Vignette du travail ----------
// Le mot trouvé le plus tôt dans la description l'emporte (« Témoin de frein
// allumé » : diagnostic) ; à égalité, l'ordre de la liste. Texte sans accents.
const COMMUNES = [
  ["diagnostic", /\b(diagnosti|diag\b|temoin|voyant|check engine|code|scan|electri|court circuit|lumiere|phare|fusible)/],
  ["inspection", /\b(inspect|bilan|mise au point|entretien|preparation|ouverture de saison)/],
  ["echappement", /\b(echappement|silencieux|muffler|catalys|catalytique)/],
  ["essuie", /\b(essuie|balais?\b|lave glace|pare brise|wiper)/],
  ["frein", /\b(freins?\b|freinage|plaquette|disque|etrier|tambour|brake)/],
  ["pneu", /\b(pneus?\b|crevaison|permutation|balancement|jantes?\b|roues?\b|mags?\b|tire)/],
  ["huile", /\b(huile|vidange|lubrif|graiss)/],
  ["batterie", /\b(batterie|battery|alternateur|demarreur|survolt|ne demarre|onduleur|panneaux? solaire|convertisseur)/],
  ["suspension", /\b(amortisseur|suspension|ressort|rotule|jambes? de force|roulement|direction|cremaillere|alignement|geometrie|biellette|barre stab|essieu)/],
];
const VR = [
  ["auvent", /\b(auvents?\b|awning|toiles?\b)/],
  ["chauffe-eau", /\b(chauffe eau|eau chaude|water heater)/],
  ["propane", /\b(propane|gaz\b|fournaise|poele|regulateur|cuisiniere|refrigerateur|frigo)/],
  ["clim", /\b(climatis|clim\b|air climatise|thermopompe|a c\b)/],
  ["pompe", /\b(pompe|robinet|plomberie|toilette|reservoir|hivern|deshivern|antigel|drain|eau)/],
  ["scellant", /\b(scell|toit|toiture|infiltration|etanch|joints?\b|silicone|calfeut|puits de lumiere|delamin)/],
];

// descriptions : les travaux du bon, le premier d'abord ; le premier qui dit
// quelque chose donne la vignette ; sinon l'inspection (« vérifier » sans rien
// de plus précis) ou la clé
export function vignetteTravail(descriptions, vr = false) {
  const textes = [descriptions].flat().map((d) => normaliserRecherche(d));
  return premiereVignette(textes, vr ? [...VR, ...COMMUNES] : COMMUNES) || (textes.some((texte) => /\bverif/.test(texte)) ? "inspection" : "cle");
}
function premiereVignette(textes, regles) {
  for (const texte of textes) {
    let choix = null;
    for (const [nom, motif] of regles) {
      const place = texte.search(motif);
      if (place >= 0 && (!choix || place < choix.place)) choix = { nom, place };
    }
    if (choix) return choix.nom;
  }
  return null;
}
export const imageTravail = (nom) => `/pieces/${nom}.webp`;

// ---------- Vignette d'une dépense ----------
// Les frais d'un commerce passent avant les pièces : « Électricité de
// novembre » est une ampoule, pas un diagnostic
const FRAIS = [
  ["electricite", /\b(hydro\b|electricite|energie)/],
  ["loyer", /\b(loyers?\b|bail\b|location (du |de |d un )?(local|espace|garage|terrain|bureau|batiment|entrepot))/],
  ["telecom", /\b(telephon|cellulaire|internet|telecom|telus|videotron|bell\b|rogers\b|fizz\b|koodo|cogeco|wifi)/],
  ["assurance", /\b(assurance|assureur)/],
  ["essence", /\b(essence|diesel|carburant|mazout)/],
  ["colis", /\b(transport|livraison|colis\b|messagerie|purolator|fedex|ups\b|postes? canada|fournitures?\b|papeterie|emballage)/],
];
// « Pompe à essence » est une pièce, pas un plein
const PIECE_ESSENCE = /\b(pompe|filtre|reservoir|bouchon|jauge)s? (a |d )?(essence|diesel|carburant)/g;

// textes : du plus précis au moins précis (description, lignes et pièces,
// postes, fournisseur) ; pieces : des pièces reçues, sans mot connu, donnent
// une boîte ; le reste, une facture
export function vignetteDepense(textes, { vr = false, pieces = false } = {}) {
  const lus = [textes].flat().filter(Boolean).map((t) => normaliserRecherche(t).replace(PIECE_ESSENCE, "piece"));
  return premiereVignette(lus, [...FRAIS, ...(vr ? VR : []), ...COMMUNES]) || (pieces ? "colis" : "facture");
}

// ---------- Vignette d'une pièce de l'inventaire ----------
// Une pièce est une chose, pas un travail : « Ampoule de phare » n'est pas un
// diagnostic
const PIECES = [
  ["huile", /\bfiltres? (a |d )?(l )?huile/],
  ["filtre", /\bfiltres?\b/],
  ["bougie", /\bbougies?\b/],
  ["courroie", /\b(courroies?|serpentine)\b/],
  ["liquide", /\b(lave glace|antigel|liquide|refroidissement|coolant)\b/],
  ["electricite", /\b(ampoules?|phares?|lumieres?|fusibles?|led|electri)/],
];
const TRAVAUX = ["diagnostic", "inspection"];
const AUTRES_PIECES = COMMUNES.filter(([nom]) => !TRAVAUX.includes(nom));

// Quand la pièce n'a pas sa photo : l'image d'après sa description, sinon sa
// catégorie, sinon une boîte
export function vignettePiece(description, categorie, vr = false) {
  return premiereVignette([description, categorie].map((t) => normaliserRecherche(t)), [...PIECES, ...(vr ? VR : []), ...AUTRES_PIECES]) || "colis";
}

// ---------- Vignette d'un fournisseur ----------
// Ce qu'il vend, par rayon ; le reste, ce sont des pièces
const RAYONS = { PNEUS: ["pneu"], PRODUITS: ["huile", "liquide", "scellant"], PROPANE: ["propane"], OUTILS: ["cle"] };
export const rayonVignette = (nom) => Object.keys(RAYONS).find((r) => RAYONS[r].includes(nom)) || "PIECES";
const ENSEIGNES = [["cle", /\b(outils?|outillages?)\b/], ["liquide", /\blubrifiants?\b/]];

function plusFrequent(liste) {
  const comptes = new Map();
  for (const x of liste) comptes.set(x, (comptes.get(x) || 0) + 1);
  return [...comptes].sort((a, b) => b[1] - a[1])[0]?.[0];
}

// Souvent son nom le dit (« Pneus Laurentides », « Énergie du Nord ») ; sinon
// la plupart de ses pièces en inventaire (nom, categorie), sinon ses factures
// (textes de chacune, comme pour vignetteDepense). vendPieces : ses factures
// sont des pièces. → { image, rayon } ; rayon SERVICES : des frais
export function vignetteFournisseur({ nom, pieces = [], factures = [], vendPieces = false }, vr = false) {
  const enseigne = [normaliserRecherche(nom)];
  const vend = pieces.length > 0 || vendPieces;
  const frais = !vend && premiereVignette(enseigne, FRAIS);
  if (frais) return { image: frais, rayon: "SERVICES" };
  const annonce = premiereVignette(enseigne, [...ENSEIGNES, ...(vr ? VR : []), ...AUTRES_PIECES]);
  if (annonce) return { image: annonce, rayon: rayonVignette(annonce) };
  if (pieces.length) {
    const images = pieces.map((p) => vignettePiece(p.nom, p.categorie, vr));
    const rayon = plusFrequent(images.map(rayonVignette));
    const siennes = images.filter((i) => rayonVignette(i) === rayon);
    return { image: plusFrequent(siennes.filter((i) => i !== "colis")) || siennes[0], rayon };
  }
  const image = plusFrequent(factures.map((textes) => vignetteDepense(textes, { vr, pieces: vend }))) || (vend ? "colis" : "facture");
  return { image, rayon: vend ? rayonVignette(image) : "SERVICES" };
}

// ---------- Dessin du genre de véhicule ----------
export const GENRES_VEHICULE = {
  berline: "auto", vus: "VUS", camionnette: "camionnette", fourgonnette: "fourgonnette", fourgon: "fourgon",
  motorise: "motorisé de classe A", classec: "motorisé de classe C", roulotte: "roulotte", sellette: "sellette",
};
export const imageGenre = (genre) => `/vehicules/${genre}.svg`;

// Type de VR (4e liste de la fiche, lib/catalogueVr.js) → dessin
const TYPES = [
  [/classe b\b(?! ?plus)/, "fourgon"], [/classe (c|b plus)\b/, "classec"], [/classe a\b/, "motorise"],
  [/sellette|fifth/, "sellette"], [/roulotte|caravane|campeur|teardrop|trailer/, "roulotte"],
];
const genreType = (type) => {
  const texte = normaliserRecherche(String(type || "").replace(/\+/g, " plus "));
  return TYPES.find(([motif]) => motif.test(texte))?.[1] || null;
};

// Modèles courants au Québec qui ne sont pas des autos : début du nom du
// modèle, sans accents ni traits d'union (« F-150 » → « f 150 »)
const MODELES = {
  camionnette: ["f 150", "f150", "f 250", "f250", "f 350", "f350", "f 450", "maverick", "ranger", "silverado", "colorado", "avalanche", "s 10", "s10", "canyon", "sierra", "sonoma",
    "dakota", "tacoma", "tundra", "titan", "frontier", "ridgeline", "gladiator", "comanche", "santa cruz", "cybertruck", "r1t", "mark lt", "b series", "b2300", "b3000", "b4000", "equator", "raider"],
  fourgonnette: ["caravan", "grand caravan", "town and country", "town country", "pacifica", "voyager", "sienna", "odyssey", "sedona", "carnival", "quest", "previa", "entourage", "montana",
    "uplander", "venture", "freestar", "windstar", "mazda5", "5", "mpv", "routan", "astro", "safari", "relay", "transat"],
  fourgon: ["transit", "e 150", "e 250", "e 350", "e 450", "e series", "econoline", "express", "savana", "promaster", "sprinter", "metris", "nv", "city express", "id buzz"],
  vus: ["rav4", "highlander", "grand highlander", "4runner", "sequoia", "venza", "c hr", "corolla cross", "bz4x", "land cruiser", "fj cruiser", "cr v", "crv", "hr v", "hrv", "pilot", "passport", "prologue", "element",
    "rogue", "qashqai", "murano", "pathfinder", "kicks", "armada", "ariya", "juke", "xterra", "x trail", "tribute", "tucson", "santa fe", "kona", "palisade", "venue", "ioniq 5", "ioniq 9", "nexo", "veracruz",
    "sportage", "sorento", "telluride", "seltos", "niro", "soul", "ev6", "ev9", "borrego", "escape", "edge", "explorer", "expedition", "bronco", "ecosport", "flex", "mustang mach e", "excursion", "taurus x", "freestyle",
    "equinox", "trax", "trailblazer", "traverse", "tahoe", "suburban", "blazer", "captiva", "terrain", "acadia", "yukon", "envoy", "jimmy", "hummer", "encore", "envision", "enclave", "envista", "rendezvous", "rainier",
    "wrangler", "cherokee", "grand cherokee", "compass", "patriot", "renegade", "liberty", "commander", "wagoneer", "grand wagoneer", "journey", "durango", "nitro", "hornet",
    "forester", "outback", "crosstrek", "xv crosstrek", "ascent", "solterra", "tribeca", "b9 tribeca", "outlander", "rvr", "eclipse cross", "endeavor", "montero", "tiguan", "atlas", "touareg", "taos", "id 4", "id4",
    "escalade", "srx", "lyriq", "optiq", "vistiq", "nautilus", "corsair", "aviator", "navigator", "mkc", "mkx", "mkt", "rdx", "mdx", "zdx", "adx", "cayenne", "macan", "stelvio", "levante", "countryman",
    "aztek", "torrent", "vue", "outlook", "grand vitara", "vitara", "sidekick", "xl 7", "model x", "model y", "r1s", "f pace", "e pace", "i pace", "gv60", "gv70", "gv80", "polestar 3", "polestar 4"],
};
// Marques dont les modèles se reconnaissent à leurs premières lettres
const PAR_MARQUE = [
  [/^mazda/, /^cx/, "vus"], [/^bmw/, /^(x\d|xm|ix)/, "vus"], [/^audi/, /^(s?q\d|rs ?q\d|e tron)/, "vus"], [/^lexus/, /^(nx|rx|gx|lx|ux|tx|rz)/, "vus"],
  [/^infiniti/, /^(qx|ex|fx|jx)/, "vus"], [/^mercedes/, /^(gl|ml|g \d|g class|classe g|eqb)/, "vus"], [/^volvo/, /^(xc|ex)/, "vus"], [/^cadillac/, /^xt/, "vus"],
  [/^(land rover|jeep)/, /./, "vus"], [/^ram\b/, /./, "camionnette"], [/^dodge/, /^ram\b/, "camionnette"],
];

function genreModele(marque, modele) {
  const m = normaliserRecherche(marque);
  const texte = normaliserRecherche(modele);
  if (!texte) return null;
  // Le nom le plus long d'abord : « Corolla Cross », « Santa Cruz »
  let choix = null;
  for (const [genre, noms] of Object.entries(MODELES)) {
    for (const nom of noms) {
      if ((texte === nom || texte.startsWith(`${nom} `) || (nom === "nv" && /^nv\d/.test(texte))) && nom.length > (choix?.nom.length || 0)) choix = { genre, nom };
    }
  }
  if (choix?.nom === "5" && !/^mazda/.test(m)) choix = null; // « 5 » : la Mazda5 seulement
  return choix?.genre || PAR_MARQUE.find(([laMarque, leModele]) => laMarque.test(m) && leModele.test(texte))?.[2] || null;
}

// Dessin à montrer pour ce véhicule : son type de VR s'il est à la fiche,
// sinon celui du catalogue (typeConnu), sinon son modèle ; à défaut une auto,
// ou une roulotte pour un atelier de VR. null sans véhicule.
export function genreVehicule(vehicule, { vr = false, typeConnu = null } = {}) {
  if (!vehicule) return null;
  return genreType(vehicule.version) || genreType(vehicule.modele) || genreType(typeConnu)
    || genreModele(vehicule.marque, vehicule.modele) || (vr ? "roulotte" : "berline");
}
