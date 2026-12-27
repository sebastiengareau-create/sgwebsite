// Inspection numérique multipoint : grilles de départ, états d'un point et
// calculs du rapport — sans dépendance au serveur, donc utilisables aussi
// dans le navigateur (page du technicien, rapport du client). Le reste
// (lien secret, création, module) : lib/inspections.js.
//
// Grilles d'origine ci-dessous (GRILLES_ORIGINE), selon le type de véhicules
// du profil. Le garage peut les modifier dans Paramètres → Grilles
// d'inspection : ses grilles sont alors gardées dans Parametre (clé
// grilles_inspection, lue par lib/inspections.js) et remplacent celles
// d'origine. Une grille est copiée dans l'inspection à sa création
// (PointInspection) : la changer ne touche pas aux inspections déjà faites.
// Pendant l'inspection, le technicien peut aussi ajouter un point hors grille.
//
// Grilles propres à un profil (GRILLES_PROFIL, réglage grillesInspection du
// profil, lib/client.js) : offertes en plus des grilles d'origine, en tête.

import { CLIENT } from "./client";

// États d'un point. Vide (null) : pas encore vérifié. Leurs noms peuvent
// suivre ceux de la feuille d'inspection du garage (réglage
// libellesEtatsInspection du profil : « Bon », « À prévoir », « Majeur »,
// « N/A ») ; couleurs et sens restent les mêmes.
const ETATS_ORIGINE = {
  OK: { libelle: "OK", libelleClient: "Bon état", couleur: "var(--success)", fond: "var(--success-fond)" },
  SURVEILLER: { libelle: "À surveiller", libelleClient: "À surveiller", couleur: "var(--avertissement)", fond: "var(--avertissement-fond)" },
  URGENT: { libelle: "Urgent", libelleClient: "À faire maintenant", couleur: "var(--danger)", fond: "var(--danger-fond)" },
  NA: { libelle: "S. O.", libelleClient: "Sans objet", couleur: "var(--text-muted)", fond: "var(--surface-alt)" },
};

export function etatsPoint(libelles = null) {
  return Object.fromEntries(Object.entries(ETATS_ORIGINE).map(([cle, e]) => [cle, { ...e, ...(libelles?.[cle] || {}) }]));
}

export const ETATS_POINT = etatsPoint(CLIENT.libellesEtatsInspection);

// Un point « à faire » : le client peut le voir comme travail recommandé
export const estARecommander = (point) => point.etat === "URGENT" || point.etat === "SURVEILLER";

// Mesures des pneus et des plaquettes
const MM = "mm";
const PNEU = "/32 po";

const p = (libelle, unite = null) => ({ libelle, unite });

const GRILLES_ORIGINE = [
  {
    cle: "complete",
    titre: "Inspection complète",
    types: ["auto"],
    sections: [
      { titre: "Sous le capot", points: [
        p("Huile moteur (niveau et état)"), p("Liquide de refroidissement"), p("Liquide de frein"),
        p("Liquide de servodirection"), p("Liquide de lave-glace"), p("Courroies"), p("Boyaux"),
        p("Filtre à air du moteur"), p("Batterie et bornes"), p("Fuites visibles"),
      ] },
      { titre: "Freins", points: [
        p("Plaquettes avant", MM), p("Plaquettes arrière", MM), p("Disques avant"),
        p("Disques ou tambours arrière"), p("Conduites et boyaux de frein"), p("Frein de stationnement"),
      ] },
      { titre: "Pneus et roues", points: [
        p("Pneu avant gauche", PNEU), p("Pneu avant droit", PNEU), p("Pneu arrière gauche", PNEU),
        p("Pneu arrière droit", PNEU), p("Pression des pneus"), p("Usure irrégulière (alignement)"), p("Pneu de secours"),
      ] },
      { titre: "Direction et suspension", points: [
        p("Amortisseurs et jambes de force"), p("Rotules"), p("Embouts de direction"),
        p("Bras de suspension et coussinets"), p("Biellettes de stabilisateur"), p("Roulements de roue"),
      ] },
      { titre: "Dessous du véhicule", points: [
        p("Système d'échappement"), p("Fuites (moteur, transmission, différentiel)"),
        p("Joints homocinétiques et soufflets"), p("Rouille et corrosion"), p("Supports de moteur et de transmission"),
      ] },
      { titre: "Éclairage et visibilité", points: [
        p("Phares et feux de route"), p("Feux arrière et de freinage"), p("Clignotants et feux de détresse"),
        p("Essuie-glaces"), p("Pare-brise"),
      ] },
      { titre: "Intérieur et sécurité", points: [
        p("Voyants au tableau de bord"), p("Klaxon"), p("Ceintures de sécurité"),
        p("Filtre à air de l'habitacle"), p("Climatisation et chauffage"),
      ] },
    ],
  },
  {
    cle: "vr",
    titre: "Inspection VR",
    types: ["vr"],
    sections: [
      { titre: "Moteur et châssis (motorisé)", points: [
        p("Huile moteur (niveau et état)"), p("Liquide de refroidissement"), p("Courroies et boyaux"),
        p("Batterie de démarrage"), p("Fuites visibles"), p("Système d'échappement"),
      ] },
      { titre: "Freins, pneus et roues", points: [
        p("Freins avant", MM), p("Freins arrière", MM), p("Roulements de roue"),
        p("Pneus — usure", PNEU), p("Pneus — âge (code DOT)"), p("Pression des pneus"),
      ] },
      { titre: "Toit et extérieur", points: [
        p("Membrane du toit"), p("Scellants du toit"), p("Scellants des fenêtres et ouvertures"),
        p("Auvent"), p("Marchepied"), p("Attelage et chaînes de sécurité"), p("Vérins de stabilisation"),
      ] },
      { titre: "Propane", points: [
        p("Test d'étanchéité"), p("Réservoirs ou bonbonnes (date de certification)"), p("Régulateur"),
        p("Détecteurs de propane et de monoxyde de carbone"),
      ] },
      { titre: "Électricité", points: [
        p("Batteries de service"), p("Convertisseur et chargeur"), p("Génératrice"),
        p("Prises et disjoncteurs DDFT"), p("Cordon d'alimentation"),
      ] },
      { titre: "Plomberie", points: [
        p("Pompe à eau"), p("Chauffe-eau"), p("Réservoirs d'eaux grises et noires"), p("Robinetterie et fuites"),
      ] },
      { titre: "Électroménagers et confort", points: [
        p("Réfrigérateur"), p("Cuisinière"), p("Fournaise"), p("Climatiseur"),
      ] },
      { titre: "Sécurité", points: [
        p("Détecteur de fumée"), p("Extincteur"), p("Sortie de secours"), p("Éclairage extérieur et feux"),
      ] },
    ],
  },
  {
    cle: "rapide",
    titre: "Inspection rapide",
    types: ["auto", "vr"],
    sections: [
      { titre: "Liquides et moteur", points: [
        p("Huile moteur (niveau et état)"), p("Liquide de refroidissement"), p("Liquide de lave-glace"),
        p("Batterie et bornes"), p("Fuites visibles"),
      ] },
      { titre: "Freins et pneus", points: [
        p("Plaquettes avant", MM), p("Plaquettes arrière", MM), p("Usure des pneus", PNEU), p("Pression des pneus"),
      ] },
      { titre: "Sécurité", points: [
        p("Éclairage"), p("Essuie-glaces"), p("Voyants au tableau de bord"),
      ] },
    ],
  },
];

const POURCENT = "%";
const VOLTS = "V";

// Grilles propres à un profil (réglage grillesInspection, lib/client.js),
// par clé. Inspection sommaire de VR Premium, d'après sa feuille papier : une
// page pour l'aspect mécanique, une pour l'aspect maison (Bon, À prévoir,
// Majeur, N/A). mention : texte au bas du rapport.
export const GRILLES_PROFIL = {
  "sommaire-mecanique": {
    titre: "Inspection sommaire — Aspect mécanique",
    sections: [
      { titre: "Équipements", points: [
        p("Essuie-glaces"), p("Liquide lave-vitre"), p("Klaxon"), p("Instruments — tableau de bord"),
        p("Graissage des portières"), p("Serrures de portes"), p("Système de stabilisation"),
      ] },
      { titre: "Moteur", points: [p("Rendement"), p("Niveau d'huile"), p("Qualité de l'huile"), p("Transmission")] },
      { titre: "Pneus", points: [p("Pneus avant", POURCENT), p("Pneus arrière", POURCENT), p("Pneus arrière (2e)", POURCENT)] },
      { titre: "Système de refroidissement", points: [p("Radiateur"), p("Température"), p("Chauffage"), p("Climatisation")] },
      { titre: "Lumières", points: [
        p("Phares (hautes)"), p("Feux de position"), p("Feux de freinage"), p("Clignotants d'urgence"),
        p("Clignotants"), p("Feux de recul"),
      ] },
      { titre: "Batterie", points: [p("Tension / test de charge", VOLTS), p("Batterie bien fixée"), p("Démarreur")] },
      { titre: "Freins", points: [
        p("Freins avant", POURCENT), p("Freins arrière", POURCENT), p("Liquide à freins"), p("Frein de stationnement"),
        p("Étriers"), p("Disques"), p("Boyaux (hoses)"),
      ] },
      { titre: "Direction", points: [
        p("Tie rods"), p("Ball joints"), p("Pitman arm"), p("Idler arm"), p("Servodirection"), p("Crémaillère"),
        p("Liquide de direction"),
      ] },
      { titre: "Suspension", points: [p("Amortisseurs"), p("Lames"), p("Barres stabilisatrices"), p("Roulements de roue (bearings)")] },
    ],
  },
  "sommaire-maison": {
    titre: "Inspection sommaire — Aspect maison",
    mention: "Prendre note : lors de l'inspection visuelle de l'habitacle, faire mention d'une anomalie ne nous rend aucunement responsables de dommages par l'eau, antérieurs, présents et futurs, pouvant survenir. Nous vous suggérons l'inspection additionnelle par un expert en thermographie infrarouge. Merci.",
    sections: [
      { titre: "Chauffage et ventilation", points: [
        p("Climatiseur"), p("Chauffage / Aqua-Hot"), p("Thermopompe"), p("Ventilateurs"), p("Couvercles de ventilation"),
      ] },
      { titre: "Tuyauterie", points: [
        p("Pompe à eau"), p("Salle de bain / fuites"), p("Cuisine / fuites"), p("Général / fuites"),
        p("Robinet — cuisine"), p("Robinet — salle de bain"), p("Pommeau de douche"),
      ] },
      { titre: "Esthétique", points: [p("Matelas"), p("Tapis"), p("Couvre-plancher"), p("Plafond")] },
      { titre: "Auvents", points: [p("Principal"), p("Auvents d'extensions"), p("Portes")] },
      { titre: "Batteries auxiliaires", points: [p("Tension / test de charge", VOLTS), p("Batterie bien fixée")] },
      { titre: "Slide-out", points: [p("Extension"), p("Rubber d'extension"), p("Moteur")] },
      { titre: "Lumières", points: [p("Plafonniers"), p("Salle de bain"), p("Chambre à coucher"), p("Cuisine"), p("Soutes")] },
      { titre: "Cuisine", points: [
        p("Poêle"), p("Plaque chauffante"), p("Micro-ondes"), p("Four"), p("Réfrigérateur"), p("Congélateur"),
      ] },
      { titre: "Divers", points: [
        p("Marchepied"), p("Chauffe-eau"), p("Porte et serrure"), p("Tuyau de vidange"), p("Caméra de recul"),
        p("Step cover"), p("Inverter / chargeur"),
      ] },
      { titre: "Génératrice", points: [p("Huile et filtre"), p("Carburateur")] },
      { titre: "Étanchéité", points: [p("Joints de toit"), p("Joints de fenêtres")] },
    ],
  },
};

const enGrilleModifiable = (cle, g) => ({
  cle,
  titre: g.titre,
  active: true,
  ...(g.mention && { mention: g.mention }),
  sections: g.sections.map((sec) => ({ titre: sec.titre, points: sec.points.map((pt) => ({ libelle: pt.libelle, unite: pt.unite || "" })) })),
});

// Grilles du profil (clés du réglage grillesInspection), prêtes à modifier
export function grillesDuProfil(cles = []) {
  return cles.filter((cle) => GRILLES_PROFIL[cle]).map((cle) => enGrilleModifiable(cle, GRILLES_PROFIL[cle]));
}

// Grilles d'origine pour un type de véhicules (profil typeVehicules), prêtes
// à modifier : { cle, titre, active, mention?, sections: [{ titre, points: [{ libelle, unite }] }] }.
// clesProfil : grilles propres au profil, offertes en tête.
export function grillesParDefaut(typeVehicules, clesProfil = []) {
  return [
    ...grillesDuProfil(clesProfil),
    ...GRILLES_ORIGINE.filter((g) => g.types.includes(typeVehicules)).map((g) => enGrilleModifiable(g.cle, g)),
  ];
}

// Grilles enregistrées par le garage, complétées des grilles du profil
// qu'elles n'ont pas encore (ajoutées au profil après la dernière
// modification), en tête — sauf celles que le garage a déjà vues, donc
// retirées exprès (vues : clés du profil connues au dernier enregistrement)
export function completerAvecProfil(grilles, clesProfil = [], vues = []) {
  const presentes = new Set(grilles.map((g) => g.cle));
  const manquantes = grillesDuProfil(clesProfil.filter((cle) => !presentes.has(cle) && !vues.includes(cle)));
  return [...manquantes, ...grilles];
}

export const nbPointsGrille = (grille) => grille.sections.reduce((n, sec) => n + sec.points.length, 0);

// Grilles offertes sur les bons : celles qui sont actives, en résumé
export function resumeGrilles(grilles) {
  return grilles.filter((g) => g.active).map((g) => ({ cle: g.cle, titre: g.titre, nbPoints: nbPointsGrille(g) }));
}

// « Inspection complète » → « Complète » : sur un bouton déjà rangé sous « Inspection »
export function nomCourtGrille(titre) {
  const court = String(titre || "").replace(/^inspection\s+(?:(?:de\s+)?l['’]|(?:du|de la|des|de)\s+)?/i, "").trim();
  return court ? court[0].toUpperCase() + court.slice(1) : titre;
}

// Unités offertes pour la mesure d'un point (« » : pas d'unité)
export const UNITES_MESURE = ["", "mm", "/32 po", "lb/po²", "V", "%"];

export const LIMITES_GRILLES = { grilles: 20, sections: 30, points: 80, titreGrille: 60, titreSection: 80, libelle: 120, mention: 800 };

// Grilles reçues de l'éditeur (ou lues de la base), nettoyées et vérifiées
// → { grilles } ou { erreur }. Les points sans nom et les sections vides
// sont retirés en silence.
export function normaliserGrilles(brut) {
  if (!Array.isArray(brut)) return { erreur: "Grilles invalides." };
  const L = LIMITES_GRILLES;
  const texte = (v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
  const grilles = [];
  const cles = new Set();
  const titres = new Set();
  for (const g of brut) {
    const titre = texte(g?.titre, L.titreGrille);
    const cle = String(g?.cle || "");
    if (!/^[a-z0-9-]{1,40}$/.test(cle) || cles.has(cle)) return { erreur: "Grilles invalides (identifiant)." };
    if (!titre) return { erreur: "Chaque grille doit avoir un nom." };
    if (titres.has(titre.toLowerCase())) return { erreur: `Deux grilles s'appellent « ${titre} ».` };
    cles.add(cle);
    titres.add(titre.toLowerCase());

    const sections = [];
    const titresSections = new Set();
    for (const sec of Array.isArray(g.sections) ? g.sections : []) {
      const points = (Array.isArray(sec?.points) ? sec.points : [])
        .map((pt) => ({ libelle: texte(pt?.libelle, L.libelle), unite: UNITES_MESURE.includes(pt?.unite) ? pt.unite : "" }))
        .filter((pt) => pt.libelle);
      const titreSection = texte(sec?.titre, L.titreSection);
      if (!points.length) continue;
      if (!titreSection) return { erreur: `« ${titre} » : une section qui a des points doit avoir un nom.` };
      if (titresSections.has(titreSection.toLowerCase())) return { erreur: `« ${titre} » : deux sections s'appellent « ${titreSection} ».` };
      if (points.length > L.points) return { erreur: `« ${titre} » : ${L.points} points au plus par section.` };
      titresSections.add(titreSection.toLowerCase());
      sections.push({ titre: titreSection, points });
    }
    if (!sections.length) return { erreur: `« ${titre} » : la grille doit avoir au moins un point.` };
    if (sections.length > L.sections) return { erreur: `« ${titre} » : ${L.sections} sections au plus.` };
    const mention = String(g.mention ?? "").replace(/[ \t]+/g, " ").trim().slice(0, L.mention);
    grilles.push({ cle, titre, active: g.active !== false, ...(mention && { mention }), sections });
  }
  if (!grilles.length) return { erreur: "Il faut au moins une grille." };
  if (grilles.length > L.grilles) return { erreur: `${L.grilles} grilles au plus.` };
  if (!grilles.some((g) => g.active)) return { erreur: "Au moins une grille doit être offerte sur les bons." };
  return { grilles };
}

// Identifiant d'une nouvelle grille (éditeur)
export function nouvelleCleGrille() {
  return `g-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

// États proposés selon la mesure. Pour ces unités, plus la mesure est basse,
// plus c'est urgent : à la valeur « urgent » ou moins → Urgent ; à la valeur
// « surveiller » ou moins → À surveiller ; au-dessus → OK. Une valeur vide :
// pas de proposition pour ce niveau. Modifiables dans Paramètres → Grilles
// d'inspection (lib/inspections.js, clé seuils_inspection). Pression et
// pourcentages n'en ont pas : la bonne valeur dépend du véhicule.
export const SEUILS_DEFAUT = {
  mm: { urgent: 3, surveiller: 5 }, // plaquettes de frein
  "/32 po": { urgent: 2, surveiller: 4 }, // usure des pneus (2/32 po : limite légale au Canada)
  V: { urgent: 12, surveiller: 12.3 }, // batterie au repos
};
export const UNITES_AVEC_SEUILS = Object.keys(SEUILS_DEFAUT);

const nombreFr = (n) => String(n).replace(".", ",");

// Premier nombre d'une mesure (« 3 », « 3,5 », « 4/32 », « 12.6 V ») ou null
export function lireNombre(mesure) {
  const m = String(mesure ?? "").match(/\d+(?:[.,]\d+)?/);
  return m ? Number(m[0].replace(",", ".")) : null;
}

// État proposé pour une mesure → { etat, regle } (regle : « 3 mm ou moins »),
// ou null : pas de mesure lisible, ou pas de seuil pour cette unité
export function etatPropose(mesure, unite, seuils = SEUILS_DEFAUT) {
  const s = seuils?.[unite];
  const n = lireNombre(mesure);
  if (!s || n === null) return null;
  const regle = (v) => `${avecUnite(nombreFr(v), unite)} ou moins`;
  if (s.urgent != null && n <= s.urgent) return { etat: "URGENT", regle: regle(s.urgent) };
  if (s.surveiller != null && n <= s.surveiller) return { etat: "SURVEILLER", regle: regle(s.surveiller) };
  if (s.urgent == null && s.surveiller == null) return null;
  return { etat: "OK", regle: `plus de ${avecUnite(nombreFr(s.surveiller ?? s.urgent), unite)}` };
}

// Seuils reçus de l'éditeur (ou lus de la base) → { seuils } ou { erreur }
export function normaliserSeuils(brut) {
  const seuils = {};
  for (const unite of UNITES_AVEC_SEUILS) {
    const valeur = (v) => {
      if (v === "" || v == null) return null;
      const n = Number(String(v).replace(/\s/g, "").replace(",", "."));
      return Number.isFinite(n) && n >= 0 && n <= 1000 ? Math.round(n * 100) / 100 : NaN;
    };
    const urgent = valeur(brut?.[unite]?.urgent);
    const surveiller = valeur(brut?.[unite]?.surveiller);
    if (Number.isNaN(urgent) || Number.isNaN(surveiller)) return { erreur: `Seuils en ${unite} : entre un nombre (ou laisse vide).` };
    if (urgent != null && surveiller != null && urgent >= surveiller) {
      return { erreur: `Seuils en ${unite} : la valeur « urgent » doit être plus basse que « à surveiller ».` };
    }
    seuils[unite] = { urgent, surveiller };
  }
  return { seuils };
}

// Mesure avec son unité : « 3 mm », « 4/32 po »
export function avecUnite(mesure, unite) {
  if (!mesure) return "";
  if (!unite) return mesure;
  return unite.startsWith("/") ? `${mesure}${unite}` : `${mesure} ${unite}`;
}

// Points d'une grille, prêts à créer (ordre continu d'une section à l'autre)
export function pointsDeGrille(grille) {
  let ordre = 0;
  return grille.sections.flatMap((s) => s.points.map((pt) => ({ section: s.titre, libelle: pt.libelle, unite: pt.unite || null, ordre: (ordre += 10) })));
}

// Points regroupés par section, dans l'ordre de l'inspection
export function parSection(points) {
  const sections = [];
  for (const pt of [...points].sort((a, b) => a.ordre - b.ordre)) {
    let s = sections.find((x) => x.titre === pt.section);
    if (!s) sections.push((s = { titre: pt.section, points: [] }));
    s.points.push(pt);
  }
  return sections;
}

// Décompte des états : { OK, SURVEILLER, URGENT, NA, aVerifier, total }
export function resume(points) {
  const r = { OK: 0, SURVEILLER: 0, URGENT: 0, NA: 0, aVerifier: 0, total: points.length };
  for (const pt of points) {
    if (pt.etat && r[pt.etat] !== undefined) r[pt.etat]++;
    else r.aVerifier++;
  }
  return r;
}

// Travaux recommandés montrés au client : urgents d'abord, puis à
// surveiller, chacun dans l'ordre de l'inspection
export function pointsRecommandes(points) {
  const rang = { URGENT: 0, SURVEILLER: 1 };
  return points
    .filter((pt) => estARecommander(pt) && pt.recommandation?.trim())
    .sort((a, b) => rang[a.etat] - rang[b.etat] || a.ordre - b.ordre);
}

// Le client peut encore répondre : rapport terminé, pas déjà répondu, et au
// moins un travail recommandé
export function peutRepondreInspection(inspection, points = inspection.points) {
  return inspection.statut === "TERMINEE" && !inspection.reponseClient && pointsRecommandes(points).length > 0;
}

// Montants des travaux retenus (prix estimés avant taxes ; un travail sans
// prix compte dans aPrixAConfirmer, pas dans le total)
export function totauxRecommandes(points, { tpsTaux, tvqTaux }) {
  const sousTotal = points.reduce((s, pt) => s + (pt.prixEstime || 0), 0);
  const tps = sousTotal * (tpsTaux / 100);
  const tvq = sousTotal * (tvqTaux / 100);
  return { sousTotal, tps, tvq, total: sousTotal + tps + tvq, aPrixAConfirmer: points.filter((pt) => pt.prixEstime == null).length };
}

// Où en est l'inspection, en un mot (carte du bon, liste)
export function etapeInspection(inspection) {
  if (inspection.statut !== "TERMINEE") return { libelle: "En cours", couleur: "var(--bleu)" };
  if (inspection.reponseClient === "APPROUVEE") return { libelle: "Approuvée par le client", couleur: "var(--success)" };
  if (inspection.reponseClient === "REFUSEE") return { libelle: "Refusée par le client", couleur: "var(--danger)" };
  if (inspection.envoyeeLe) return { libelle: "Envoyée au client", couleur: "var(--accent-ombre)" };
  return { libelle: "Terminée", couleur: "var(--accent-ombre)" };
}
