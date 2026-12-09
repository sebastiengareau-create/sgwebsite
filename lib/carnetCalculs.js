// Carnet d'entretien de la Loi 16 — calculs purs (sans base de données),
// communs au serveur (lib/carnetEntretien.js, PDF) et aux écrans
// (Copropriété → Entretien → Carnet). Vérifiés par npm run test:copropriete.
//
// Ce que la loi demande (art. 1070.2 C.c.Q. et son règlement, en vigueur
// depuis le 14 août 2025) : le syndicat tient un carnet d'entretien qui
// décrit les parties communes, leur entretien et leur remplacement ; il est
// préparé par un professionnel (ingénieur, architecte, technologue
// professionnel, évaluateur agréé…) et mis à jour au moins tous les cinq
// ans. Les syndicats déjà en place ont jusqu'au 15 août 2028 pour leur
// premier carnet. L'appli tient le registre du carnet (composantes, travaux
// faits, échéances) ; elle ne remplace pas le professionnel.

export const PREMIER_CARNET_LIMITE = "2028-08-15"; // syndicats existants
export const MISE_A_JOUR_ANS = 5;
export const JOURS_BIENTOT = 180; // mise à jour à prévoir
export const ANS_BIENTOT = 3; // remplacement à prévoir

export const ORDRES_PROFESSIONNELS = [
  { code: "OIQ", label: "Ordre des ingénieurs du Québec (OIQ)" },
  { code: "OAQ", label: "Ordre des architectes du Québec (OAQ)" },
  { code: "OTPQ", label: "Ordre des technologues professionnels du Québec (OTPQ)" },
  { code: "OEAQ", label: "Ordre des évaluateurs agréés du Québec (OEAQ)" },
  { code: "AUTRE", label: "Autre" },
];

export const ETATS_COMPOSANTE = [
  { code: "BON", label: "Bon", couleur: "#3E8E5A" },
  { code: "ACCEPTABLE", label: "Acceptable", couleur: "#2F6FB0" },
  { code: "A_SURVEILLER", label: "À surveiller", couleur: "#C98A1B" },
  { code: "MAUVAIS", label: "Mauvais", couleur: "#C2453B" },
];

// Catégories des composantes, avec des composantes courantes proposées et
// leur durée de vie typique en années — un point de départ, à remplacer par
// ce que dit le carnet du professionnel
export const CATEGORIES_COMPOSANTES = [
  { code: "STRUCTURE", label: "Structure et fondations" },
  { code: "ENVELOPPE", label: "Enveloppe : murs, maçonnerie, revêtement" },
  { code: "TOITURE", label: "Toiture" },
  { code: "FENESTRATION", label: "Fenêtres et portes" },
  { code: "BALCONS", label: "Balcons, terrasses et garde-corps" },
  { code: "PLOMBERIE", label: "Plomberie et drainage" },
  { code: "ELECTRICITE", label: "Électricité" },
  { code: "CVAC", label: "Chauffage, ventilation, climatisation" },
  { code: "ASCENSEUR", label: "Ascenseurs" },
  { code: "INCENDIE", label: "Sécurité incendie" },
  { code: "STATIONNEMENT", label: "Stationnement" },
  { code: "INTERIEUR", label: "Aires communes intérieures" },
  { code: "TERRAIN", label: "Terrain et aménagement" },
  { code: "AUTRE", label: "Autre" },
];

// [nom, catégorie, durée de vie typique (ans), entretien usuel]
export const COMPOSANTES_SUGGEREES = [
  ["Membrane de toiture", "TOITURE", 25, "Inspection au printemps et à l'automne ; drains et solins dégagés"],
  ["Solins et parapets", "TOITURE", 25, "Inspection annuelle, calfeutrage au besoin"],
  ["Maçonnerie (joints de brique)", "ENVELOPPE", 25, "Inspection aux 5 ans, rejointoiement au besoin"],
  ["Scellants des fenêtres et des joints", "ENVELOPPE", 15, "Inspection annuelle, remplacement des scellants usés"],
  ["Fenêtres", "FENESTRATION", 30, "Coupe-froid et quincaillerie vérifiés aux 2 ans"],
  ["Portes d'entrée et de garage", "FENESTRATION", 25, "Ferme-portes et quincaillerie vérifiés chaque année"],
  ["Balcons et garde-corps", "BALCONS", 30, "Inspection annuelle de la structure et des ancrages"],
  ["Drain français", "PLOMBERIE", 40, "Inspection par caméra aux 5 ans"],
  ["Chauffe-eau", "PLOMBERIE", 12, "Vidange et vérification de la soupape chaque année"],
  ["Colonnes et tuyauterie", "PLOMBERIE", 50, "Inspection des fuites et de la corrosion chaque année"],
  ["Panneau électrique et distribution", "ELECTRICITE", 40, "Thermographie aux 3 ans"],
  ["Échangeur d'air et ventilation", "CVAC", 20, "Filtres changés 2 fois par année, conduits nettoyés aux 5 ans"],
  ["Thermopompe et climatisation", "CVAC", 15, "Entretien par un frigoriste chaque année"],
  ["Ascenseur (modernisation)", "ASCENSEUR", 25, "Contrat d'entretien et inspection annuelle"],
  ["Système d'alarme incendie", "INCENDIE", 20, "Inspection annuelle (norme CAN/ULC-S536)"],
  ["Gicleurs", "INCENDIE", 50, "Inspection annuelle (norme NFPA 25)"],
  ["Éclairage d'urgence et enseignes de sortie", "INCENDIE", 15, "Essai mensuel, inspection annuelle"],
  ["Dalle et membrane du stationnement intérieur", "STATIONNEMENT", 25, "Lavage au printemps, inspection aux 5 ans"],
  ["Porte de garage", "STATIONNEMENT", 20, "Entretien 2 fois par année"],
  ["Revêtement de plancher des corridors", "INTERIEUR", 15, "Nettoyage en profondeur chaque année"],
  ["Peinture des aires communes", "INTERIEUR", 10, "Retouches au besoin"],
  ["Interphone et contrôle d'accès", "ELECTRICITE", 15, "Vérification annuelle"],
  ["Pavage et trottoirs", "TERRAIN", 20, "Scellement des fissures aux 3 ans"],
];

const trouver = (liste, code) => liste.find((x) => x.code === code);
export const libelleCarnet = (liste, code) => trouver(liste, code)?.label || code || "—";

// Date de la limite à « AAAA-MM-JJ » à midi UTC
const jour = (iso) => new Date(`${String(iso).slice(0, 10)}T12:00:00Z`);
const ajouterAns = (d, ans) => { const x = new Date(d); x.setUTCFullYear(x.getUTCFullYear() + ans); return x; };
const joursEntre = (de, a) => Math.round((jour(a.toISOString()) - jour(de.toISOString())) / 86400000);

// Où en est le carnet → { etat, limite, jours, texte }
//   etat : "A_FAIRE" (pas encore de carnet, avant la limite), "EN_RETARD",
//   "BIENTOT" (mise à jour dans moins de 180 jours) ou "OK"
export function echeanceCarnet(carnet, maintenant = new Date()) {
  if (!carnet?.dateCarnet) {
    const limite = jour(PREMIER_CARNET_LIMITE);
    const jours = joursEntre(maintenant, limite);
    return jours < 0
      ? { etat: "EN_RETARD", limite, jours, texte: "Premier carnet en retard : il fallait l'avoir au 15 août 2028" }
      : { etat: "A_FAIRE", limite, jours, texte: "Premier carnet à obtenir d'un professionnel d'ici le 15 août 2028" };
  }
  const limite = ajouterAns(jour(new Date(carnet.dateCarnet).toISOString()), MISE_A_JOUR_ANS);
  const jours = joursEntre(maintenant, limite);
  if (jours < 0) return { etat: "EN_RETARD", limite, jours, texte: "Mise à jour du carnet en retard (au moins tous les 5 ans)" };
  if (jours <= JOURS_BIENTOT) return { etat: "BIENTOT", limite, jours, texte: "Mise à jour du carnet à prévoir avec un professionnel" };
  return { etat: "OK", limite, jours, texte: "Carnet à jour" };
}

// Année de remplacement prévue : celle du professionnel, sinon l'installation
// plus la durée de vie, sinon null
export function anneeRemplacement(c) {
  if (Number.isInteger(c?.anneeRemplacement)) return c.anneeRemplacement;
  if (Number.isInteger(c?.anneeInstallation) && Number.isInteger(c?.dureeVie)) return c.anneeInstallation + c.dureeVie;
  return null;
}

// Remplacement d'une composante → { annee, reste, niveau, texte }
//   niveau : "DEPASSE" (année passée ou cette année), "BIENTOT" (d'ici 3 ans),
//   "OK", ou "INCONNU" (ni année prévue, ni installation et durée de vie)
export function etatRemplacement(c, annee = new Date().getFullYear()) {
  const a = anneeRemplacement(c);
  if (a == null) return { annee: null, reste: null, niveau: "INCONNU", texte: "Remplacement non prévu" };
  const reste = a - annee;
  if (reste <= 0) return { annee: a, reste, niveau: "DEPASSE", texte: reste < 0 ? `Remplacement prévu en ${a} : dépassé` : `Remplacement prévu cette année` };
  if (reste <= ANS_BIENTOT) return { annee: a, reste, niveau: "BIENTOT", texte: `Remplacement prévu en ${a} (dans ${reste} an${reste > 1 ? "s" : ""})` };
  return { annee: a, reste, niveau: "OK", texte: `Remplacement prévu en ${a}` };
}

// Plan des remplacements de l'année courante à annee + horizon - 1 (les
// remplacements déjà dépassés comptent cette année) →
// { annees: [{ annee, composantes, total }], total, sansCout }
export function planRemplacements(composantes, annee = new Date().getFullYear(), horizon = 10) {
  const annees = [];
  let total = 0;
  let sansCout = 0;
  for (let i = 0; i < horizon; i++) {
    const an = annee + i;
    const liste = composantes.filter((c) => {
      const a = anneeRemplacement(c);
      return a != null && (i === 0 ? a <= an : a === an);
    });
    if (liste.length === 0) continue;
    const somme = Math.round(liste.reduce((s, c) => s + (Number(c.coutRemplacement) || 0), 0) * 100) / 100;
    sansCout += liste.filter((c) => !(Number(c.coutRemplacement) > 0)).length;
    total += somme;
    annees.push({ annee: an, composantes: liste, total: somme });
  }
  return { annees, total: Math.round(total * 100) / 100, sansCout };
}

// Points à voir d'un carnet → [{ cle, niveau (0 urgent, 1, 2), quoi, detail }]
export function aFaireCarnet(carnet, { nom = null, maintenant = new Date() } = {}) {
  const items = [];
  const e = echeanceCarnet(carnet, maintenant);
  const ou = nom ? ` — ${nom}` : "";
  if (e.etat === "EN_RETARD") items.push({ cle: "carnet", niveau: 0, quoi: `${e.texte}${ou}`, detail: "Art. 1070.2 C.c.Q." });
  else if (e.etat === "BIENTOT") items.push({ cle: "carnet", niveau: 1, quoi: `${e.texte}${ou}`, detail: `D'ici le ${e.limite.toISOString().slice(0, 10)}` });
  else if (e.etat === "A_FAIRE" && e.jours <= 365) items.push({ cle: "carnet", niveau: 1, quoi: `${e.texte}${ou}`, detail: `Dans ${e.jours} jours` });
  const annee = maintenant.getFullYear();
  const depasses = (carnet?.composantes || []).filter((c) => etatRemplacement(c, annee).niveau === "DEPASSE");
  if (depasses.length) items.push({ cle: "remplacements", niveau: 1, quoi: `${depasses.length} composante${depasses.length > 1 ? "s" : ""} à remplacer${ou}`, detail: depasses.slice(0, 3).map((c) => c.nom).join(", ") });
  const mauvais = (carnet?.composantes || []).filter((c) => c.etat === "MAUVAIS");
  if (mauvais.length) items.push({ cle: "mauvais", niveau: 1, quoi: `${mauvais.length} composante${mauvais.length > 1 ? "s" : ""} en mauvais état${ou}`, detail: mauvais.slice(0, 3).map((c) => c.nom).join(", ") });
  return items;
}
