// Copropriété de démonstration (Administrateur → Copropriété de
// démonstration) : un syndicat complet pour présenter le module Copropriété —
// deux bâtiments, chacun avec ses quotes-parts à 100 % et son budget : un
// immeuble de 13 fractions et un pavillon de 6 logements (les mêmes numéros
// 101, 102… dans chaque bâtiment),
// copropriétaires (indivision, propriétaire de deux unités, unité revendue),
// locataires, stationnements et rangements, budgets de deux exercices, six
// mois de cotisations et de paiements (une unité en retard, une cotisation
// spéciale impayée), demandes à chaque étape, bons de travail avec leur
// suivi, entretien préventif (en retard, à venir) et documents.
//
// Chargée seulement dans une copropriété vide. Ce qui est créé est noté dans
// le paramètre « copropriete_demo » : « Retirer » l'efface avec tout ce qui
// s'y rattache — y compris les demandes et bons de travail ajoutés ensuite à
// cet immeuble pendant les essais — sans toucher à un vrai immeuble ajouté
// à côté.

import PDFDocument from "pdfkit";
import { prisma } from "./prisma";
import { prochainNumeroFournisseur } from "./numerotation";
import { creerDemande, creerTravail, genererCotisations, nouveauJeton } from "./copropriete";
import { repartitionBudget } from "./coproprieteCalculs";
import { synchroniserComptaCopro } from "./coproprieteCompta";
import { filtreMemosDe } from "./memos";

export const AUTEUR_COPRO_DEMO = "Démonstration";
const CLE = "copropriete_demo";

// ---------- Données ----------

// [numéro, type, étage, superficie (pi²), quote-part (%)] — total : 100 %
const UNITES = [
  ["101", "LOGEMENT", "1", 820, 6.5], ["102", "LOGEMENT", "1", 820, 6.5], ["103", "LOGEMENT", "1", 835, 6.5], ["104", "LOGEMENT", "1", 835, 6.5],
  ["201", "LOGEMENT", "2", 960, 7.5], ["202", "LOGEMENT", "2", 960, 7.5], ["203", "LOGEMENT", "2", 975, 7.5], ["204", "LOGEMENT", "2", 975, 7.5],
  ["301", "LOGEMENT", "3", 1090, 8.5], ["302", "LOGEMENT", "3", 1090, 8.5], ["303", "LOGEMENT", "3", 1110, 8.5], ["304", "LOGEMENT", "3", 1110, 8.5],
  ["C-1", "COMMERCIAL", "RC", 1400, 10],
];

// Deuxième bâtiment, le Pavillon du Canal : [numéro, type, étage,
// superficie (pi²), quote-part (%)] — 100 % dans le bâtiment
const UNITES_PAVILLON = [
  ["101", "LOGEMENT", "1", 1040, 15], ["102", "LOGEMENT", "1", 1040, 15],
  ["201", "LOGEMENT", "2", 1150, 17], ["202", "LOGEMENT", "2", 1150, 17],
  ["301", "LOGEMENT", "3", 1260, 18], ["302", "LOGEMENT", "3", 1260, 18],
];
const COPROPRIETAIRES_PAVILLON = [
  { nom: "Marie-Ève Côté", courriel: "marieeve.cote@example.com", telephone: "450-555-0331", portail: true, clesMagnetiques: "06101" },
  { nom: "Olivier Gagnon", courriel: "olivier.gagnon@example.com", telephone: "450-555-0332", clesMagnetiques: "06102" },
  { nom: "Hélène Roy", courriel: "helene.roy@example.com", telephone: "450-555-0333", mobiliteReduite: true, besoinsParticuliers: "canne — se déplace lentement dans l'escalier", contactUrgenceNom: "Luc Roy", contactUrgenceLien: "frère", contactUrgenceTel: "450-555-0363", clesMagnetiques: "06201" },
  { nom: "Samuel Ouellet", courriel: "samuel.ouellet@example.com", telephone: "514-555-0334", notes: "Un mois de charges en retard." },
  { nom: "Claire et Paul Desrosiers", courriel: "desrosiers@example.com", telephone: "450-555-0335", clesMagnetiques: "06302, 06303" },
];
// [unité, copropriétaire (rang ; "MORIN" : Gestion Immobilière Morin, déjà
// propriétaire au premier bâtiment), depuis (jours)]
const PROPRIETES_PAVILLON = [["101", 0, 1900], ["102", 1, 1500], ["201", 2, 2300], ["202", "MORIN", 1100], ["301", 3, 600], ["302", 4, 2000]];

// portail : reçoit un lien de portail. Les avis par courriel sont coupés :
// les adresses sont fictives.
const COPROPRIETAIRES = [
  { nom: "Louise Bergeron", courriel: "louise.bergeron@example.com", telephone: "450-555-0301", portail: true, contactUrgenceNom: "Julie Bergeron", contactUrgenceLien: "fille", contactUrgenceTel: "514-555-0351", clesMagnetiques: "04501, 04502" },
  { nom: "Michel Fortin", courriel: "michel.fortin@example.com", telephone: "450-555-0302", portail: true, contactUrgenceNom: "Isabelle Fortin", contactUrgenceLien: "conjointe", contactUrgenceTel: "450-555-0303", clesMagnetiques: "04503" },
  { nom: "Isabelle Fortin", courriel: "isabelle.fortin@example.com", telephone: "450-555-0303", contactUrgenceNom: "Michel Fortin", contactUrgenceLien: "conjoint", contactUrgenceTel: "450-555-0302", clesMagnetiques: "04504" },
  { nom: "Karim Haddad", courriel: "karim.haddad@example.com", telephone: "514-555-0304", portail: true },
  { nom: "Gestion Immobilière Morin inc.", courriel: "info@gestionmorin.example", telephone: "450-555-0305", adressePostale: "1200 boul. du Séminaire Nord", ville: "Saint-Jean-sur-Richelieu", province: "QC", codePostal: "J3A 1B5", notes: "Propriétaire non occupant — deux unités louées." },
  { nom: "Denise Lachance", courriel: "denise.lachance@example.com", telephone: "450-555-0306", mobiliteReduite: true, besoinsParticuliers: "déambulateur, 2e étage — ne peut pas prendre l'escalier seule", contactUrgenceNom: "Pierre Lachance", contactUrgenceLien: "fils", contactUrgenceTel: "450-555-0356", clesMagnetiques: "04511" },
  { nom: "François Pelletier", courriel: "francois.pelletier@example.com", telephone: "450-555-0307" },
  { nom: "Nancy Girard", courriel: "nancy.girard@example.com", telephone: "438-555-0308", notes: "Deux mois de charges en retard — entente de paiement à proposer." },
  { nom: "Sébastien Caron", courriel: "sebastien.caron@example.com", telephone: "450-555-0309" },
  { nom: "Thi Mai Nguyen", courriel: "mai.nguyen@example.com", telephone: "514-555-0310" },
  { nom: "Robert Dufour", courriel: "robert.dufour@example.com", telephone: "450-555-0311" },
  { nom: "Chantal Beaulieu", courriel: "chantal.beaulieu@example.com", telephone: "450-555-0312", portail: true },
  { nom: "Pharmacie du Canal inc.", courriel: "admin@pharmacieducanal.example", telephone: "450-555-0313" },
  { nom: "André Vachon", telephone: "450-555-0314", notes: "Ancien propriétaire du 303." },
];

// [unité, copropriétaire (rang), depuis (jours), part (%), jusqu'à (jours)]
const PROPRIETES = [
  ["101", 0, 3200], ["102", 1, 2100, 50], ["102", 2, 2100, 50], ["103", 3, 900], ["104", 4, 2600],
  ["201", 4, 1800], ["202", 5, 3900], ["203", 7, 1300], ["204", 6, 2400],
  ["301", 8, 700], ["302", 9, 1600], ["303", 13, 3900, 100, 420], ["303", 10, 420], ["304", 11, 2900],
  ["C-1", 12, 3600],
];

// [unité, type, nom, téléphone, depuis (jours), autres champs]
const OCCUPANTS = [
  ["104", "LOCATAIRE", "Jonathan Poirier", "450-555-0321", 380, { clesMagnetiques: "04507" }],
  ["201", "LOCATAIRE", "Émilie Tessier et Marc Dion", "450-555-0322", 760, { clesMagnetiques: "04508, 04509" }],
  ["101", "PROPRIETAIRE", "Louise Bergeron", "450-555-0301", 3200],
  ["102", "OCCUPANT", "Léa Fortin", null, 2100, { relation: "fille (14 ans)", clesMagnetiques: "04505" }],
  ["304", "OCCUPANT", "Gilles Beaulieu", "450-555-0362", 2900, { relation: "père", mobiliteReduite: true, besoinsParticuliers: "fauteuil roulant", clesMagnetiques: "04520" }],
];

const FOURNISSEURS = [
  { nom: "Plomberie Richelieu", telephone: "450-555-0410", courriel: "service@plomberierichelieu.example", ville: "Saint-Jean-sur-Richelieu", province: "QC" },
  { nom: "Toitures Haut-Richelieu", telephone: "450-555-0420", courriel: "soumissions@toitureshr.example", ville: "Iberville", province: "QC" },
  { nom: "Ascenseurs Montérégie", telephone: "450-555-0430", courriel: "entretien@ascenseursmonteregie.example", ville: "Longueuil", province: "QC" },
  { nom: "Protection incendie Rive-Sud", telephone: "450-555-0440", courriel: "inspection@incendierivesud.example", ville: "Brossard", province: "QC" },
  { nom: "Portes de garage Lemieux", telephone: "450-555-0450", ville: "Chambly", province: "QC" },
];

// Dépenses du syndicat (Charges → Dépenses) de l'exercice en cours :
// [bâtiment, poste, description, montant par mois, payé à, jour du mois, mois (vide : tous)]
const DEPENSES_COPRO = [
  ["jardins", "ENERGIE", "Électricité des parties communes", 840, "Hydro-Québec", 12],
  ["jardins", "MENAGE", "Entretien ménager des aires communes", 930, "Ménage Pro Richelieu", 28],
  ["jardins", "GESTION", "Honoraires de gestion", 980, "Gestion Copro Rive-Sud", 1],
  ["jardins", "DENEIGEMENT", "Déneigement — versement du contrat", 2150, "Déneigement Saint-Luc", 15, [1, 2, 3, 11, 12]],
  ["jardins", "DENEIGEMENT", "Tonte et entretien paysager", 780, "Paysagiste Haut-Richelieu", 20, [5, 6, 7, 8, 9]],
  ["jardins", "ASSURANCES", "Assurance de l'immeuble — prime annuelle", 13200, "Assurances Lapointe et associés", 10, [1]],
  ["jardins", "HONORAIRES", "Audit des états financiers", 2600, "CPA Gagnon Roy", 18, [3]],
  ["pavillon", "ENERGIE", "Électricité des parties communes", 290, "Hydro-Québec", 12],
  ["pavillon", "MENAGE", "Entretien ménager", 330, "Ménage Pro Richelieu", 28],
  ["pavillon", "GESTION", "Honoraires de gestion", 360, "Gestion Copro Rive-Sud", 1],
  ["pavillon", "DENEIGEMENT", "Déneigement — versement du contrat", 820, "Déneigement Saint-Luc", 15, [1, 2, 3, 11, 12]],
  ["pavillon", "ASSURANCES", "Assurance de l'immeuble — prime annuelle", 4800, "Assurances Lapointe et associés", 10, [1]],
];

// [titre, type, catégorie, fréquence (mois), prochaine date (dans n jours ; négatif = en retard), fournisseur (rang), coût estimé, obligatoire]
const ENTRETIENS = [
  ["Inspection des extincteurs portatifs", "INSPECTION", "INCENDIE", 12, -12, 3, 280, true],
  ["Nettoyage des gouttières et drains de toit", "ENTRETIEN", "TOITURE", 6, -3, 1, 420, false],
  ["Changement des filtres de ventilation", "ENTRETIEN", "CVAC", 3, 9, null, 160, false],
  ["Inspection du système d'alarme incendie", "INSPECTION", "INCENDIE", 12, 18, 3, 650, true],
  ["Inspection de l'ascenseur", "INSPECTION", "ASCENSEUR", 12, 75, 2, 890, true],
  ["Inspection de la toiture", "INSPECTION", "TOITURE", 12, 150, 1, 350, false],
  ["Vérification des portes de garage", "ENTRETIEN", "PORTES", 6, 110, 4, 240, false],
  ["Mise à jour de l'étude du fonds de prévoyance", "INSPECTION", "AUTRE", 60, 400, null, 3800, true],
];

// ---------- Outils ----------

// Il y a n jours (n négatif : dans n jours), à midi UTC — comme toutes les
// dates de la copropriété
function ilYA(n) {
  const d = new Date(Date.now() - n * 86400000);
  return new Date(`${d.toISOString().slice(0, 10)}T12:00:00Z`);
}
// Période « 2026-11 » d'il y a n mois
function periodeIlYA(n) {
  const d = new Date();
  const r = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - n, 1, 12));
  return r.toISOString().slice(0, 7);
}
const arrondi = (n) => Math.round(n * 100) / 100;

// Petit PDF d'une page, pour que les documents s'ouvrent vraiment
function pdf(titre, lignes) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "LETTER", margin: 64 });
    const morceaux = [];
    doc.on("data", (m) => morceaux.push(m));
    doc.on("end", () => resolve(Buffer.concat(morceaux)));
    doc.on("error", reject);
    doc.fontSize(10).fillColor("#888888").text("Syndicat de la copropriété Les Jardins du Richelieu — document de démonstration");
    doc.moveDown(1.5).fontSize(20).fillColor("#000000").text(titre);
    doc.moveDown(1).fontSize(11);
    for (const ligne of lignes) doc.text(ligne, { paragraphGap: 8 });
    doc.end();
  });
}

// Les dossiers notés au chargement — null si rien n'est chargé, ou si les
// données ont été effacées depuis (Réinitialisation garde les paramètres)
async function lireIds() {
  const p = await prisma.parametre.findUnique({ where: { cle: CLE } });
  if (!p) return null;
  let ids;
  try { ids = JSON.parse(p.valeur); } catch { return null; }
  const reste = await Promise.all([
    prisma.batimentCopro.count({ where: { id: { in: ids.batiments } } }), prisma.uniteCopro.count({ where: { id: { in: ids.unites } } }),
    prisma.coproprietaireCopro.count({ where: { id: { in: ids.coproprietaires } } }), prisma.budgetCopro.count({ where: { id: { in: ids.budgets } } }),
    prisma.fournisseur.count({ where: { id: { in: ids.fournisseurs } } }),
  ]);
  return reste.some((n) => n > 0) ? ids : null;
}
const noterIds = (ids) => prisma.parametre.upsert({ where: { cle: CLE }, update: { valeur: JSON.stringify(ids) }, create: { cle: CLE, valeur: JSON.stringify(ids) } });

// Ce que la copropriété contient déjà (tout à 0 : la démonstration peut se charger)
async function contenu() {
  const [batiments, unites, coproprietaires, budgets] = await Promise.all([
    prisma.batimentCopro.count(), prisma.uniteCopro.count(), prisma.coproprietaireCopro.count(), prisma.budgetCopro.count(),
  ]);
  return { batiments, unites, coproprietaires, budgets };
}

// → { charge, unites (de démonstration), vide }
export async function etatCoproDemo() {
  const [ids, c] = await Promise.all([lireIds(), contenu()]);
  return {
    charge: !!ids,
    unites: ids ? await prisma.uniteCopro.count({ where: { id: { in: ids.unites } } }) : 0,
    vide: Object.values(c).every((n) => n === 0),
  };
}

// ---------- Chargement ----------

// → { unites, coproprietaires, demandes, travaux } ou { erreur }
export async function chargerCoproDemo() {
  if (await lireIds()) return { erreur: "La copropriété de démonstration est déjà chargée." };
  if (Object.values(await contenu()).some((n) => n > 0)) return { erreur: "La copropriété contient déjà des immeubles, des unités, des copropriétaires ou un budget : la copropriété de démonstration ne se charge que dans une copropriété vide." };

  const ids = { batiments: [], unites: [], coproprietaires: [], budgets: [], entretiens: [], espaces: [], fournisseurs: [], documents: [] };
  try {
    await noterIds(ids);
    const batiment = await prisma.batimentCopro.create({
      data: { nom: "Les Jardins du Richelieu", adresse: "145 rue du Quai", ville: "Saint-Jean-sur-Richelieu", province: "QC", codePostal: "J3B 6X2", anneeConstruction: 2014, entrepreneur: "Constructions Haut-Richelieu inc. (fictif)", nbEtages: 4, notes: "12 logements sur trois étages, un local commercial au rez-de-chaussée, garage souterrain de 14 places." },
    });
    ids.batiments.push(batiment.id);

    const unites = {};
    for (const [numero, type, etage, superficie, quotePart] of UNITES) {
      unites[numero] = await prisma.uniteCopro.create({ data: { numero, type, etage, superficie, quotePart, batimentId: batiment.id, numeroLot: `5 ${String(412300 + ids.unites.length).replace(/(\d{3})$/, " $1")}` } });
      ids.unites.push(unites[numero].id);
    }
    const coproprietaires = [];
    for (const { portail, ...c } of COPROPRIETAIRES) {
      coproprietaires.push(await prisma.coproprietaireCopro.create({ data: { ...c, avisCourriel: false, jetonPortail: portail ? nouveauJeton() : null } }));
      ids.coproprietaires.push(coproprietaires.at(-1).id);
    }
    await noterIds(ids);
    await prisma.proprieteCopro.createMany({
      data: PROPRIETES.map(([unite, c, depuis, part = 100, jusqua]) => ({ uniteId: unites[unite].id, coproprietaireId: coproprietaires[c].id, dateDebut: ilYA(depuis), dateFin: jusqua ? ilYA(jusqua) : null, partDetenue: part })),
    });
    await prisma.occupantCopro.createMany({
      data: OCCUPANTS.map(([unite, type, nom, telephone, depuis, autres]) => ({ uniteId: unites[unite].id, type, nom, telephone, dateDebut: ilYA(depuis), ...autres })),
    });

    // Garage : une place par logement (usage restreint), deux places louées
    // par le syndicat (une libre), quatre rangements
    const logements = UNITES.filter((u) => u[1] === "LOGEMENT").map((u) => u[0]);
    const espaces = [
      ...logements.map((numero, i) => ({ type: "STATIONNEMENT", numero: `P-${String(i + 1).padStart(2, "0")}`, emplacement: "Garage souterrain", uniteId: unites[numero].id })),
      { type: "STATIONNEMENT", numero: "P-13", emplacement: "Garage souterrain", uniteId: unites["301"].id, mode: "LOCATION", fraisMensuel: 45 },
      { type: "STATIONNEMENT", numero: "P-14", emplacement: "Garage souterrain", mode: "LOCATION", fraisMensuel: 45, notes: "Libre — à louer." },
      ...["101", "202", "304", "C-1"].map((numero, i) => ({ type: "RANGEMENT", numero: `R-${String(i + 1).padStart(2, "0")}`, emplacement: "Sous-sol", uniteId: unites[numero].id })),
      { type: "VELO", numero: "V-01", emplacement: "Entrée du garage", notes: "Support commun, 10 vélos." },
    ];
    for (const e of espaces) ids.espaces.push((await prisma.espaceCopro.create({ data: { ...e, batimentId: batiment.id } })).id);

    // Deuxième bâtiment : le Pavillon du Canal, 6 logements à 100 % entre eux
    const pavillon = await prisma.batimentCopro.create({
      data: { nom: "Le Pavillon du Canal", adresse: "151 rue du Quai", ville: "Saint-Jean-sur-Richelieu", province: "QC", codePostal: "J3B 6X2", anneeConstruction: 2019, entrepreneur: "Constructions Haut-Richelieu inc. (fictif)", nbEtages: 3, notes: "Deuxième phase : 6 logements sur trois étages, stationnement extérieur." },
    });
    ids.batiments.push(pavillon.id);
    const unitesPavillon = {};
    for (const [numero, type, etage, superficie, quotePart] of UNITES_PAVILLON) {
      unitesPavillon[numero] = await prisma.uniteCopro.create({ data: { numero, type, etage, superficie, quotePart, batimentId: pavillon.id, numeroLot: `5 ${String(412300 + ids.unites.length).replace(/(\d{3})$/, " $1")}` } });
      ids.unites.push(unitesPavillon[numero].id);
    }
    const coproprietairesPavillon = [];
    for (const { portail, ...c } of COPROPRIETAIRES_PAVILLON) {
      coproprietairesPavillon.push(await prisma.coproprietaireCopro.create({ data: { ...c, avisCourriel: false, jetonPortail: portail ? nouveauJeton() : null } }));
      ids.coproprietaires.push(coproprietairesPavillon.at(-1).id);
    }
    await noterIds(ids);
    const morin = coproprietaires[COPROPRIETAIRES.findIndex((c) => c.nom.startsWith("Gestion Immobilière Morin"))];
    await prisma.proprieteCopro.createMany({
      data: PROPRIETES_PAVILLON.map(([unite, c, depuis]) => ({ uniteId: unitesPavillon[unite].id, coproprietaireId: c === "MORIN" ? morin.id : coproprietairesPavillon[c].id, dateDebut: ilYA(depuis), partDetenue: 100 })),
    });
    await prisma.occupantCopro.create({ data: { uniteId: unitesPavillon["202"].id, type: "LOCATAIRE", nom: "Raphaël Bouchard", telephone: "450-555-0341", dateDebut: ilYA(300), clesMagnetiques: "06202" } });
    for (const [i, numero] of Object.keys(unitesPavillon).entries()) {
      ids.espaces.push((await prisma.espaceCopro.create({ data: { type: "STATIONNEMENT", numero: `E-${String(i + 1).padStart(2, "0")}`, emplacement: "Stationnement extérieur", uniteId: unitesPavillon[numero].id, batimentId: pavillon.id } })).id);
    }

    // Budgets du bâtiment : l'exercice en cours et le précédent (les six
    // derniers mois de cotisations peuvent chevaucher les deux), répartis par
    // poste (prévu et réel, Charges → Budget)
    const annee = new Date().getUTCFullYear();
    for (const b of [
      { annee: annee - 1, chargesCourantes: 58800, postes: { ASSURANCES: 18000, ENERGIE: 9600, MENAGE: 7200, DENEIGEMENT: 8400, GESTION: 7800, REPARATIONS: 6000, HONORAIRES: 1200, AUTRES: 600 }, fondsPrevoyance: 8400, fondsAutoAssurance: 2400, adopteLe: new Date(Date.UTC(annee - 2, 10, 20, 12)), notes: "Adopté à l'assemblée annuelle." },
      { annee, chargesCourantes: 62400, postes: { ASSURANCES: 19800, ENERGIE: 9900, MENAGE: 7400, DENEIGEMENT: 9200, GESTION: 8000, REPARATIONS: 6300, HONORAIRES: 1200, AUTRES: 600 }, fondsPrevoyance: 9600, fondsAutoAssurance: 2400, adopteLe: new Date(Date.UTC(annee - 1, 10, 19, 12)), notes: "Adopté à l'assemblée annuelle. Hausse de 6 % : assurance et déneigement." },
    ]) ids.budgets.push((await prisma.budgetCopro.create({ data: { ...b, batimentId: batiment.id } })).id);
    // Budgets du Pavillon : le sien, réparti entre ses 6 logements
    for (const b of [
      { annee: annee - 1, chargesCourantes: 21600, postes: { ASSURANCES: 7200, ENERGIE: 3000, MENAGE: 2400, DENEIGEMENT: 3600, GESTION: 3000, REPARATIONS: 2400 }, fondsPrevoyance: 3000, fondsAutoAssurance: 600, adopteLe: new Date(Date.UTC(annee - 2, 10, 20, 12)), notes: "Adopté à l'assemblée annuelle." },
      { annee, chargesCourantes: 22800, postes: { ASSURANCES: 7800, ENERGIE: 3100, MENAGE: 2500, DENEIGEMENT: 3800, GESTION: 3100, REPARATIONS: 2500 }, fondsPrevoyance: 3600, fondsAutoAssurance: 600, adopteLe: new Date(Date.UTC(annee - 1, 10, 19, 12)), notes: "Adopté à l'assemblée annuelle. Fonds de prévoyance relevé selon l'étude." },
    ]) ids.budgets.push((await prisma.budgetCopro.create({ data: { ...b, batimentId: pavillon.id } })).id);
    await noterIds(ids);

    // Cotisations des six derniers mois (ce mois-ci compris), puis une
    // cotisation spéciale il y a trois mois, répartie selon les quotes-parts
    const periodes = [5, 4, 3, 2, 1, 0].map(periodeIlYA);
    for (const periode of periodes) {
      const r = await genererCotisations(periode, AUTEUR_COPRO_DEMO);
      if (r.erreur) throw new Error(r.erreur);
    }
    const listeUnites = Object.values(unites);
    const { lignes: partsSpeciale } = repartitionBudget({ chargesCourantes: 18000 }, listeUnites);
    await prisma.chargeCopro.createMany({
      data: partsSpeciale.map((l) => ({ uniteId: l.uniteId, date: new Date(`${periodes[2]}-15T12:00:00Z`), periode: periodes[2], type: "SPECIALE", description: "Cotisation spéciale — réfection de la toiture (1er versement)", montant: l.annuel, creePar: AUTEUR_COPRO_DEMO })),
    });

    // Paiements : chaque unité règle chaque mois ce qui lui est facturé, sauf
    // le 203 (rien depuis deux mois) et le 302 (cotisation spéciale impayée) ;
    // le local commercial paie par chèque. Au Pavillon, le 301 n'a rien payé
    // depuis le mois dernier.
    const charges = await prisma.chargeCopro.findMany({ where: { uniteId: { in: ids.unites } } });
    const aujourdhui = ilYA(0);
    const paiements = [];
    const impaye = (unite, rang) => (unite.id === unites["203"].id && rang >= 4) || (unite.id === unitesPavillon["301"].id && rang >= 4);
    [...listeUnites, ...Object.values(unitesPavillon)].forEach((unite, i) => {
      periodes.forEach((periode, rang) => {
        if (impaye(unite, rang)) return;
        const duMois = charges.filter((c) => c.uniteId === unite.id && c.periode === periode);
        const cheque = unite.numero === "C-1";
        // Les charges du mois au début du mois ; la cotisation spéciale à part, après son avis
        for (const [speciale, jour] of [[false, `0${1 + (i % 3)}`], [true, `2${i % 3}`]]) {
          if (speciale && unite.id === unites["302"].id) continue;
          const montant = arrondi(duMois.filter((c) => (c.type === "SPECIALE") === speciale).reduce((s, c) => s + c.montant, 0));
          if (montant <= 0) continue;
          const date = new Date(`${periode}-${jour}T12:00:00Z`);
          paiements.push({
            uniteId: unite.id, date: date > aujourdhui ? aujourdhui : date, montant, creePar: AUTEUR_COPRO_DEMO,
            mode: cheque || speciale ? "CHEQUE" : i % 4 === 3 ? "VIREMENT" : "PREAUTORISE", reference: cheque || speciale ? String(2210 + rang * 7 + i + (speciale ? 100 : 0)) : null,
          });
        }
      });
    });
    await prisma.paiementCopro.createMany({ data: paiements });

    const fournisseurs = [];
    for (const f of FOURNISSEURS) {
      fournisseurs.push(await prisma.fournisseur.create({ data: { ...f, numero: await prochainNumeroFournisseur() } }));
      ids.fournisseurs.push(fournisseurs.at(-1).id);
    }
    const entretiens = [];
    for (const [titre, type, categorie, frequenceMois, dans, fournisseur, coutEstime, obligatoire] of ENTRETIENS) {
      entretiens.push(await prisma.entretienCopro.create({
        data: {
          titre, type, categorie, frequenceMois, coutEstime, obligatoire, batimentId: batiment.id,
          prochaineDate: ilYA(-dans), derniereDate: ilYA(-dans + Math.round(frequenceMois * 30.4)), fournisseurId: fournisseur === null ? null : fournisseurs[fournisseur].id,
        },
      }));
      ids.entretiens.push(entretiens.at(-1).id);
    }
    await noterIds(ids);

    // Demandes à chaque étape, avec leurs bons de travail et leur suivi
    const demande = ({ unite, coproprietaire, jours, ...d }) => creerDemande({
      ...d, batimentId: batiment.id, uniteId: unite ? unites[unite].id : null, coproprietaireId: coproprietaire === undefined ? null : coproprietaires[coproprietaire].id,
      creePar: AUTEUR_COPRO_DEMO, creeLe: ilYA(jours),
    });
    const travail = ({ unite, fournisseur, jours, suivis = [], ...t }) => creerTravail({
      ...t, batimentId: batiment.id, uniteId: unite ? unites[unite].id : null, fournisseurId: fournisseur === undefined ? null : fournisseurs[fournisseur].id,
      creePar: AUTEUR_COPRO_DEMO, creeLe: ilYA(jours),
      suivis: { create: suivis.map(([j, statut, texte, pub = true]) => ({ date: ilYA(j), statut, texte, public: pub, auteur: AUTEUR_COPRO_DEMO })) },
    });

    await demande({ jours: 1, titre: "Robinet de la cuisine qui fuit", description: "Le robinet goutte sans arrêt depuis hier, même bien fermé.", categorie: "PLOMBERIE", unite: "102", coproprietaire: 1, source: "PORTAIL" });
    await demande({ jours: 2, type: "SIGNALEMENT", titre: "Lumière brûlée dans le corridor du 3e", categorie: "ELECTRICITE", priorite: "BASSE", emplacement: "Corridor du 3e étage", signalePar: "Concierge" });
    const dGarage = await demande({ jours: 6, type: "SIGNALEMENT", titre: "Porte de garage qui se referme mal", description: "La porte remonte toute seule une fois sur trois.", categorie: "PORTES", priorite: "HAUTE", emplacement: "Garage souterrain", coproprietaire: 3, source: "PORTAIL", statut: "ACCEPTEE", reponse: "Un technicien passe cette semaine." });
    await travail({ jours: 5, titre: "Réglage de la porte de garage", categorie: "PORTES", priorite: "HAUTE", statut: "PLANIFIE", demandeId: dGarage.id, emplacement: "Garage souterrain", fournisseur: 4, datePrevue: ilYA(-4), coutEstime: 450, suivis: [[5, "PLANIFIE", "Rendez-vous pris avec le fournisseur."]] });
    const dToit = await demande({ jours: 9, titre: "Infiltration d'eau au plafond de la chambre", description: "Tache qui grandit au plafond après chaque pluie.", categorie: "TOITURE", priorite: "URGENTE", unite: "304", coproprietaire: 11, source: "PORTAIL", statut: "EN_COURS", reponse: "Le couvreur a trouvé la source ; la réparation est en cours." });
    await travail({
      jours: 8, titre: "Réparation de la membrane au-dessus du 304", description: "Solin décollé près de l'évent de plomberie.", categorie: "TOITURE", priorite: "URGENTE", statut: "EN_COURS", demandeId: dToit.id, unite: "304", emplacement: "Toit, coin nord-est",
      fournisseur: 1, datePrevue: ilYA(3), coutEstime: 2400,
      suivis: [[8, "PLANIFIE", "Inspection d'urgence demandée au couvreur."], [6, null, "Bâche temporaire posée ; source trouvée au solin de l'évent."], [3, "EN_COURS", "Réparation commencée. Le plafond du 304 sera refait une fois le toit étanche."], [2, null, "Soumission pour le plafond à comparer avec un deuxième entrepreneur.", false]],
    });
    const dEau = await demande({ jours: 34, type: "SIGNALEMENT", titre: "Fuite au chauffe-eau commun", description: "Eau au sol dans la salle mécanique.", categorie: "PLOMBERIE", priorite: "URGENTE", emplacement: "Salle mécanique", signalePar: "Concierge", statut: "TERMINEE", reponse: "Chauffe-eau remplacé." });
    await travail({
      jours: 34, titre: "Remplacement du chauffe-eau commun", categorie: "PLOMBERIE", priorite: "URGENTE", statut: "TERMINE", demandeId: dEau.id, emplacement: "Salle mécanique", fondsPrevoyance: true,
      fournisseur: 0, datePrevue: ilYA(32), dateFin: ilYA(31), coutEstime: 1900, coutReel: 2185, numeroFacture: "PR-20418", garantieFin: ilYA(31 - 365 * 6),
      suivis: [[34, "PLANIFIE", "Plombier appelé d'urgence ; eau coupée à la salle mécanique."], [32, "EN_COURS", "Réservoir percé : remplacement nécessaire."], [31, "TERMINE", "Nouveau chauffe-eau de 80 gallons en service. Garantie de 6 ans sur le réservoir."]],
    });
    await demande({ jours: 20, titre: "Remplacement du comptoir de cuisine", description: "Le comptoir est abîmé près de l'évier.", categorie: "AUTRE", priorite: "BASSE", unite: "201", coproprietaire: 4, statut: "REFUSEE", reponse: "Le comptoir fait partie de la partie privative : son remplacement revient au propriétaire de l'unité." });
    // Bons sans demande : une inspection née de l'entretien préventif, et un contrat à planifier
    await travail({
      jours: 290, titre: "Inspection annuelle de l'ascenseur", categorie: "ASCENSEUR", statut: "TERMINE", entretienId: entretiens[4].id, emplacement: "Ascenseur", fournisseur: 2,
      datePrevue: ilYA(290), dateFin: ilYA(290), coutEstime: 890, coutReel: 890, numeroFacture: "AM-7731", suivis: [[290, "TERMINE", "Inspection conforme. Certificat affiché dans la cabine."]],
    });
    // Au Pavillon : une demande ouverte
    await creerDemande({
      titre: "Thermostat du corridor qui ne répond plus", description: "Le corridor du 2e reste froid le matin.", categorie: "CVAC", priorite: "NORMALE",
      batimentId: pavillon.id, uniteId: null, emplacement: "Corridor du 2e étage", coproprietaireId: coproprietairesPavillon[2].id, source: "PORTAIL", creePar: AUTEUR_COPRO_DEMO, creeLe: ilYA(3),
    });
    await creerDemande({
      titre: "Porte-fenêtre difficile à verrouiller", categorie: "ENVELOPPE", priorite: "BASSE", batimentId: pavillon.id, uniteId: unitesPavillon["102"].id,
      coproprietaireId: coproprietairesPavillon[1].id, source: "PORTAIL", creePar: AUTEUR_COPRO_DEMO, creeLe: ilYA(5),
    });
    await travail({ jours: 4, titre: "Contrat de déneigement — saison à venir", description: "Trois soumissions à obtenir avant l'assemblée.", categorie: "TERRAIN", statut: "A_PLANIFIER", emplacement: "Stationnement extérieur et entrées", coutEstime: 5200 });

    // Documents : de vrais PDF d'une page
    const documents = [
      { titre: "Procès-verbal — assemblée annuelle", categorie: "PV_ASSEMBLEE", date: new Date(Date.UTC(annee - 1, 10, 19, 12)), lignes: ["Quorum constaté : 11 fractions représentées sur 13 (86,5 % des voix).", "1. Adoption du budget de l'exercice : adopté à la majorité.", "2. Réfection de la toiture : cotisation spéciale de 18 000 $ en deux versements, adoptée.", "3. Élection du conseil d'administration : trois administrateurs réélus."] },
      { titre: "Règlement de l'immeuble", categorie: "REGLEMENTS", date: ilYA(900), lignes: ["Animaux : permis, tenus en laisse dans les parties communes.", "Bruit : aucun travail bruyant avant 8 h ni après 20 h.", "Stationnement : une place par logement ; les places P-13 et P-14 sont louées par le syndicat.", "Balcons : aucun entreposage ; barbecues au propane seulement."] },
      { titre: `Budget de l'exercice ${annee}`, categorie: "BUDGETS", date: new Date(Date.UTC(annee - 1, 10, 19, 12)), lignes: ["Charges courantes : 62 400 $", "Fonds de prévoyance : 9 600 $", "Fonds d'autoassurance : 2 400 $", "Total à répartir selon les quotes-parts : 74 400 $, soit 6 200 $ par mois."] },
      { titre: "Certificat d'assurance de l'immeuble", categorie: "ASSURANCES", date: ilYA(200), lignes: ["Assureur : La Mutuelle du Haut-Richelieu (fictif).", "Valeur de reconstruction assurée : 4 850 000 $.", "Franchise dégât d'eau : 25 000 $ — couverte par le fonds d'autoassurance."] },
      { titre: "Soumissions de déneigement (à l'étude)", categorie: "CONTRATS", visibilite: "ADMIN", date: ilYA(4), lignes: ["Document de travail du conseil d'administration — non partagé aux copropriétaires.", "Soumission A : 5 200 $ pour la saison.", "Soumission B : en attente."] },
      { titre: "Avis de retard — unité 203", categorie: "UNITE", visibilite: "UNITE", uniteId: unites["203"].id, date: ilYA(5), lignes: ["Deux mois de charges communes sont impayés pour l'unité 203.", "Merci de régulariser la situation ou de communiquer avec le syndicat pour convenir d'une entente."] },
    ];
    for (const { lignes, ...d } of documents) {
      const donnees = await pdf(d.titre, lignes);
      const doc = await prisma.documentCopro.create({
        data: { ...d, batimentId: batiment.id, nom: `${d.titre.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "")}.pdf`, typeMime: "application/pdf", taille: donnees.length, donnees, creePar: AUTEUR_COPRO_DEMO },
        select: { id: true },
      });
      ids.documents.push(doc.id);
    }
    await noterIds(ids);

    // Mémos internes : appels, entente, plainte, courriel, texto, visite, note confidentielle
    {
      const { creerMemosDemo, creerAvisDemo } = await import("./memos");
      const { texteJournal } = await import("./memosCalculs");
      const c = (i) => ({ type: "COPROPRIETAIRE", cibleId: coproprietaires[i].id });
      const fiche = (i) => COPROPRIETAIRES[i];
      const ouellet = coproprietairesPavillon[3];
      await creerMemosDemo("COPRO", [
        { type: "APPEL", ilYa: 4, liens: [c(7)], rappelDans: 0, texte: texteJournal({ canal: "APPEL", nom: fiche(7).nom, coordonnee: fiche(7).telephone, texte: "Reconnaît les deux mois de charges en retard ; propose 200 $ de plus par mois. Accord à confirmer par le conseil d'administration." }) },
        { type: "ENTENTE", ilYa: 3, epingle: true, liens: [c(7)], texte: "Entente approuvée par le C. A. : cotisation du mois + 200 $ le 1er, jusqu'au rattrapage (environ 4 mois). Pas d'intérêts tant que les versements sont faits." },
        { type: "NOTE", ilYa: 25, epingle: true, liens: [c(5)], texte: "Évacuation : M. Fortin (voisin de palier) a accepté de l'aider à descendre en cas d'alarme. Son fils Pierre a une clé de l'unité." },
        { type: "PLAINTE", ilYa: 9, liens: [c(3)], rappelDans: -3, texte: "Odeur de fumée de cigarette dans le corridor du 1er étage, le soir. Rappeler le règlement de l'immeuble (interdit de fumer dans les parties communes) et l'afficher près des ascenseurs." },
        { type: "COURRIEL", ilYa: 6, liens: [c(4)], envoi: "ENVOYE", destinataire: fiche(4).courriel, sujet: "Nouveau locataire au 104", texte: texteJournal({ canal: "COURRIEL", nom: fiche(4).nom, coordonnee: fiche(4).courriel, sujet: "Nouveau locataire au 104", texte: "Bonjour, merci de nous transmettre le nom et le téléphone de votre nouveau locataire du 104, et le nombre de clés magnétiques à activer. Merci !" }) },
        { type: "TEXTO", ilYa: 2, liens: [{ type: "COPROPRIETAIRE", cibleId: ouellet.id }], envoi: "OUVERT", destinataire: ouellet.telephone, rappelDans: 5, texte: texteJournal({ canal: "TEXTO", nom: ouellet.nom, coordonnee: ouellet.telephone, texte: "Bonjour Samuel, petit rappel : la cotisation de ce mois n'est pas encore reçue. Merci de régulariser d'ici vendredi." }) },
        { type: "NOTE", ilYa: 40, liens: [{ type: "BATIMENT", cibleId: batiment.id }], rappelDans: 30, texte: "Assemblée annuelle au printemps : réserver la salle communautaire et préparer le vote sur la réfection du stationnement souterrain." },
        { type: "VISITE", ilYa: 12, liens: [{ type: "BATIMENT", cibleId: pavillon.id }], rappelDans: -5, fait: true, texte: "Visite du toit avec le couvreur : membrane en bon état, deux drains à nettoyer avant l'hiver (fait)." },
        { type: "NOTE", ilYa: 18, confidentiel: true, liens: [c(1)], texte: "Litige avec l'assureur au sujet du dégât d'eau de l'unité 102 : ne pas en discuter avec les autres copropriétaires avant la décision." },
      ], AUTEUR_COPRO_DEMO);
      // Envoi groupé : l'assemblée annoncée aux copropriétaires des Jardins
      await creerAvisDemo("COPRO", batiment.id, {
        ilYa: 7, sujet: "Assemblée des copropriétaires le 15 janvier",
        texte: "Bonjour {prénom},\n\nL'assemblée des copropriétaires aura lieu le 15 janvier à 19 h, à la salle communautaire. L'avis de convocation et l'ordre du jour suivront.\n\nMerci de confirmer votre présence.",
      }, AUTEUR_COPRO_DEMO);
    }

    // Dépenses de l'exercice en cours (janvier à aujourd'hui)
    const depenses = [];
    const lieux = { jardins: batiment.id, pavillon: pavillon.id };
    for (const [lieu, poste, description, montant, payeA, jour, mois] of DEPENSES_COPRO) {
      for (let m = 1; m <= 12; m++) {
        const date = new Date(Date.UTC(annee, m - 1, jour, 12));
        if (date > new Date() || (mois && !mois.includes(m))) continue;
        depenses.push({ batimentId: lieux[lieu], date, poste, description, montant, payeA, creePar: AUTEUR_COPRO_DEMO });
      }
    }
    // Franchise du dégât d'eau de l'unité 102, payée par le fonds d'autoassurance
    depenses.push({ batimentId: batiment.id, date: ilYA(24), poste: "AUTOASSURANCE", description: "Franchise d'assurance — dégât d'eau de l'unité 102", montant: 5000, payeA: "Assurances Lapointe et associés", reference: "Sinistre 26-0418", creePar: AUTEUR_COPRO_DEMO });
    await prisma.depenseCopro.createMany({ data: depenses });
    // Fonds de prévoyance et d'autoassurance : soldes aux derniers états
    // financiers, intérêts du placement ; une franchise payée par l'autoassurance
    await prisma.mouvementFondsCopro.createMany({
      data: [
        { batimentId: batiment.id, fonds: "AUTOASSURANCE", date: new Date(Date.UTC(annee - 1, 11, 31, 12)), type: "SOLDE_DEPART", montant: 24800, description: `États financiers audités au 31 décembre ${annee - 1}`, creePar: AUTEUR_COPRO_DEMO },
        { batimentId: pavillon.id, fonds: "AUTOASSURANCE", date: new Date(Date.UTC(annee - 1, 11, 31, 12)), type: "SOLDE_DEPART", montant: 6100, description: `États financiers audités au 31 décembre ${annee - 1}`, creePar: AUTEUR_COPRO_DEMO },
        { batimentId: batiment.id, date: new Date(Date.UTC(annee - 1, 11, 31, 12)), type: "SOLDE_DEPART", montant: 186400, description: `États financiers audités au 31 décembre ${annee - 1}`, creePar: AUTEUR_COPRO_DEMO },
        { batimentId: pavillon.id, date: new Date(Date.UTC(annee - 1, 11, 31, 12)), type: "SOLDE_DEPART", montant: 41250, description: `États financiers audités au 31 décembre ${annee - 1}`, creePar: AUTEUR_COPRO_DEMO },
        ...(new Date() > new Date(Date.UTC(annee, 5, 30, 12)) ? [
          { batimentId: batiment.id, date: new Date(Date.UTC(annee, 5, 30, 12)), type: "INTERETS", montant: 3260, description: "Intérêts du dépôt à terme (6 mois)", creePar: AUTEUR_COPRO_DEMO },
          { batimentId: pavillon.id, date: new Date(Date.UTC(annee, 5, 30, 12)), type: "INTERETS", montant: 720, description: "Intérêts du dépôt à terme (6 mois)", creePar: AUTEUR_COPRO_DEMO },
        ] : []),
      ],
    });

    const [demandes, travaux] = await Promise.all([prisma.demandeCopro.count({ where: { batimentId: { in: ids.batiments } } }), prisma.travailCopro.count({ where: { batimentId: { in: ids.batiments } } })]);
    // Copropriété reliée à la comptabilité : la démonstration va aux livres
    // (depuis la date de départ) ; les factures de travaux de plus de deux
    // semaines y arrivent payées
    const payes = await prisma.travailCopro.findMany({ where: { batimentId: batiment.id, statut: "TERMINE", dateFin: { lt: ilYA(14) } }, select: { id: true } });
    const depensesPayees = await prisma.depenseCopro.findMany({ where: { batimentId: { in: ids.batiments }, date: { lt: ilYA(14) } }, select: { id: true } });
    await synchroniserComptaCopro({ creePar: AUTEUR_COPRO_DEMO, payer: Object.fromEntries([...payes, ...depensesPayees].map((t) => [t.id, { mode: "VIREMENT" }])) });
    return { unites: ids.unites.length, coproprietaires: ids.coproprietaires.length, demandes, travaux };
  } catch (e) {
    console.error("Copropriété de démonstration : échec du chargement", e);
    await noterIds(ids);
    await retirerCoproDemo().catch((e2) => console.error("Copropriété de démonstration : échec du nettoyage", e2));
    return { erreur: `Le chargement a échoué : ${String(e.message || e).split("\n")[0]}` };
  }
}

// ---------- Retrait ----------

// Retire l'immeuble de démonstration et tout ce qui s'y rattache : unités
// (avec leurs charges, paiements, propriétaires et occupants), copropriétaires,
// espaces, budgets, dépenses, mouvements du fonds de prévoyance, entretiens, documents, demandes et bons de travail — y
// compris ceux ajoutés à cet immeuble pendant les essais. Les fournisseurs de
// démonstration qui servent ailleurs (dépenses, pièces) restent.
// → { unites, coproprietaires, demandes, travaux } ou { erreur }
export async function retirerCoproDemo() {
  const ids = await lireIds();
  if (!ids) return { erreur: "La copropriété de démonstration n'est pas chargée." };

  const lieu = [{ batimentId: { in: ids.batiments } }, { uniteId: { in: ids.unites } }];
  const resultat = await prisma.$transaction(async (tx) => {
    const demandes = await tx.demandeCopro.findMany({ where: { OR: [...lieu, { coproprietaireId: { in: ids.coproprietaires } }] }, select: { id: true } });
    const demandeIds = demandes.map((d) => d.id);
    const travaux = await tx.travailCopro.deleteMany({ where: { OR: [...lieu, { demandeId: { in: demandeIds } }, { entretienId: { in: ids.entretiens } }] } });
    await tx.depenseCopro.deleteMany({ where: { batimentId: { in: ids.batiments } } });
    // Mémos internes de ces bâtiments, unités et copropriétaires
    await tx.memoGestion.deleteMany({ where: filtreMemosDe("COPRO", [{ type: "BATIMENT", ids: ids.batiments }, { type: "UNITE", ids: ids.unites }, { type: "COPROPRIETAIRE", ids: ids.coproprietaires }, { type: "DEMANDE", ids: demandeIds }]) });
    await tx.demandeCopro.deleteMany({ where: { id: { in: demandeIds } } });
    await tx.documentCopro.deleteMany({ where: { OR: [{ id: { in: ids.documents } }, ...lieu] } });
    await tx.entretienCopro.deleteMany({ where: { OR: [{ id: { in: ids.entretiens } }, { batimentId: { in: ids.batiments } }] } });
    await tx.espaceCopro.deleteMany({ where: { OR: [{ id: { in: ids.espaces } }, ...lieu] } });
    const unites = await tx.uniteCopro.deleteMany({ where: { id: { in: ids.unites } } });
    const coproprietaires = await tx.coproprietaireCopro.deleteMany({ where: { id: { in: ids.coproprietaires } } });
    await tx.batimentCopro.deleteMany({ where: { id: { in: ids.batiments } } });
    await tx.budgetCopro.deleteMany({ where: { id: { in: ids.budgets } } });
    return { unites: unites.count, coproprietaires: coproprietaires.count, demandes: demandeIds.length, travaux: travaux.count };
  }, { timeout: 60000 });

  // Ses écritures et ses factures impayées quittent les livres avec elle
  // (avant les fournisseurs, qu'une facture retenait sinon)
  await synchroniserComptaCopro({ creePar: AUTEUR_COPRO_DEMO });
  for (const id of ids.fournisseurs) await prisma.fournisseur.delete({ where: { id } }).catch(() => {});
  await prisma.parametre.deleteMany({ where: { cle: CLE } });
  return resultat;
}
