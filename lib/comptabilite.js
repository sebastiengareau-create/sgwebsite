const { prisma } = require("./prisma");
const { lireParametre } = require("./parametres");
const { argent } = require("./format");
const { prochainNumeroEcriture, creerAvecNumero } = require("./numerotation");
const { heuresFacturablesTache } = require("./kits");
const { coutLignesPieces } = require("./piecesSoumission");
const { montantLigne } = require("./quantites");

async function moduleComptabiliteActif() {
  return (await lireParametre("module_comptabilite")) !== "inactif"; // actif par défaut
}

// Retourne le statut d'une période comptable (mois) pour une date donnée —
// "OUVERTE" si aucune ligne PeriodeComptable n'existe encore pour ce mois.
async function obtenirStatutPeriode(date) {
  const cle = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit" }).format(new Date(date));
  const [anneeStr, moisStr] = cle.split("-");
  const periode = await prisma.periodeComptable.findUnique({ where: { annee_mois: { annee: Number(anneeStr), mois: Number(moisStr) } } });
  return periode?.statut || "OUVERTE";
}

// Lance une erreur si la date donnée tombe dans une période verrouillée
// (nouvellePiece: false — modification/suppression d'une pièce existante,
// bloquée dès VERROUILLEE) ou fermée (toujours bloqué, même pour une
// nouvelle pièce datée dans le mois). Le message commence par
// "PERIODE_LOCK:" pour que les routes puissent l'extraire proprement.
async function verifierPeriodeModifiable(date, { nouvellePiece = false } = {}) {
  const statut = await obtenirStatutPeriode(date);
  if (statut === "FERMEE") {
    throw new Error("PERIODE_LOCK:🔴 Période fermée\nCette transaction appartient à une période fermée.\nCréer une écriture de correction ou demander une réouverture autorisée.");
  }
  if (statut === "VERROUILLEE" && !nouvellePiece) {
    throw new Error("PERIODE_LOCK:🟡 Période verrouillée\nCette écriture existante ne peut plus être modifiée ni supprimée.\nAjoute une écriture de correction dans la période courante si nécessaire.");
  }
}

// Plan comptable standard pour un garage — créé automatiquement au premier
// besoin (pas de script séparé à lancer). Numérotation classique :
// 1xxx=Actif, 2xxx=Passif, 3xxx=Capitaux propres, 4xxx=Revenus, 5xxx=Dépenses
const PLAN_COMPTABLE_STANDARD = [
  { numero: "1000", nom: "Encaisse / Banque", type: "ACTIF" },
  { numero: "1010", nom: "Caisse principale", type: "ACTIF" },
  { numero: "1100", nom: "Comptes clients", type: "ACTIF" },
  { numero: "1200", nom: "Inventaire de pièces", type: "ACTIF" },
  { numero: "1400", nom: "Immobilisations (équipement)", type: "ACTIF" },
  { numero: "1410", nom: "Amortissement cumulé", type: "ACTIF" }, // contre-actif — réduit la valeur nette
  { numero: "2000", nom: "TPS à payer", type: "PASSIF" },
  { numero: "2010", nom: "TVQ à payer", type: "PASSIF" },
  { numero: "2020", nom: "RRQ à payer", type: "PASSIF" },
  { numero: "2030", nom: "RQAP à payer", type: "PASSIF" },
  { numero: "2040", nom: "Assurance-emploi à payer", type: "PASSIF" },
  { numero: "2050", nom: "Impôt fédéral à payer (employés)", type: "PASSIF" },
  { numero: "2060", nom: "Impôt Québec à payer (employés)", type: "PASSIF" },
  { numero: "2070", nom: "Vacances à payer", type: "PASSIF" },
  { numero: "2080", nom: "FSS à payer", type: "PASSIF" },
  { numero: "2085", nom: "Normes du travail à payer", type: "PASSIF" },
  { numero: "2090", nom: "CNESST à payer", type: "PASSIF" },
  { numero: "2095", nom: "REER des employés à remettre", type: "PASSIF" },
  { numero: "2096", nom: "Autres retenues des employés à remettre", type: "PASSIF" },
  { numero: "2100", nom: "Comptes fournisseurs", type: "PASSIF" },
  { numero: "2110", nom: "Marge de crédit", type: "PASSIF" },
  { numero: "2120", nom: "Carte de crédit Visa", type: "PASSIF" },
  { numero: "2130", nom: "Carte de crédit Mastercard", type: "PASSIF" },
  { numero: "3000", nom: "Capital / Bénéfices non répartis", type: "CAPITAUX_PROPRES" },
  { numero: "3010", nom: "Soldes d'ouverture", type: "CAPITAUX_PROPRES" },
  { numero: "4000", nom: "Main-d'œuvre mécanique", type: "REVENU" },
  { numero: "4010", nom: "Vente de pièces", type: "REVENU" },
  { numero: "4020", nom: "Vente de pneus", type: "REVENU" },
  { numero: "4030", nom: "Alignement / équilibrage", type: "REVENU" },
  { numero: "4040", nom: "Entreposage de pneus", type: "REVENU" },
  { numero: "4050", nom: "Remorquage", type: "REVENU" },
  { numero: "4060", nom: "Autres revenus", type: "REVENU" },
  // typeCharge par défaut pour le seuil de rentabilité : VARIABLE seulement
  // pour le coûtant des pièces (scale directement avec les ventes) —
  // tout le reste est traité comme FIXE (classification standard à court
  // terme pour une petite entreprise : loyer, salaires, assurances, etc.
  // ne bougent pas selon le volume d'une journée donnée). Modifiable par
  // compte dans Comptabilité → Plan comptable.
  { numero: "5000", nom: "Coût des pièces vendues", type: "DEPENSE", typeCharge: "VARIABLE" },
  { numero: "5100", nom: "Dépenses générales", type: "DEPENSE", typeCharge: "FIXE" },
  { numero: "5200", nom: "Salaires", type: "DEPENSE", typeCharge: "FIXE" },
  { numero: "5210", nom: "Charges sociales de l'employeur", type: "DEPENSE", typeCharge: "FIXE" },
  { numero: "5215", nom: "Vacances", type: "DEPENSE", typeCharge: "FIXE" },
  { numero: "5220", nom: "Électricité", type: "DEPENSE", typeCharge: "FIXE" },
  { numero: "5230", nom: "Loyer", type: "DEPENSE", typeCharge: "FIXE" },
  { numero: "5240", nom: "Assurances", type: "DEPENSE", typeCharge: "FIXE" },
  { numero: "5250", nom: "Téléphone et Internet", type: "DEPENSE", typeCharge: "FIXE" },
  { numero: "5260", nom: "Entretien et réparations", type: "DEPENSE", typeCharge: "FIXE" },
  { numero: "5270", nom: "Fournitures de bureau", type: "DEPENSE", typeCharge: "FIXE" },
  { numero: "5280", nom: "Publicité et marketing", type: "DEPENSE", typeCharge: "FIXE" },
  { numero: "5290", nom: "Frais bancaires et professionnels", type: "DEPENSE", typeCharge: "FIXE" },
  { numero: "5300", nom: "Amortissement", type: "DEPENSE", typeCharge: "FIXE" },
];

// Crée les lignes par défaut absentes de `modele`, repérées par leur champ
// unique `cle` — sans jamais toucher une ligne existante. Une seule lecture
// quand tout existe déjà (le cas de presque chaque appel : plusieurs pages
// l'appellent à chaque ouverture), au lieu d'un upsert par ligne.
// skipDuplicates couvre deux requêtes qui créeraient la même ligne en même temps.
async function creerManquants(modele, cle, defauts) {
  const existants = await prisma[modele].findMany({ where: { [cle]: { in: defauts.map((d) => d[cle]) } }, select: { [cle]: true } });
  const deja = new Set(existants.map((e) => e[cle]));
  const manquants = defauts.filter((d) => !deja.has(d[cle]));
  if (manquants.length > 0) await prisma[modele].createMany({ data: manquants, skipDuplicates: true });
}

// Crée les comptes manquants du plan standard (idempotent — ne duplique
// jamais un compte déjà existant, identifié par son numéro, et ne touche
// jamais à un compte existant : un nom renommé par le développeur doit
// rester tel quel, peu importe combien de fois cette fonction est rappelée)
async function assurerPlanComptable() {
  await creerManquants("compte", "numero", PLAN_COMPTABLE_STANDARD);
}

async function compteParNumero(numero) {
  const compte = await prisma.compte.findUnique({ where: { numero } });
  if (!compte) throw new Error(`Compte ${numero} introuvable — assurerPlanComptable() n'a pas été appelé.`);
  return compte;
}

// Enregistre une écriture comptable complète. `lignes` est un tableau de
// { compteNumero, debit, credit, description }. Les débits doivent
// toujours égaler les crédits (vérifié avant l'enregistrement).
async function enregistrerEcriture({ date, description, source, sourceId, reference, lignes, creePar }) {
  await verifierPeriodeModifiable(date, { nouvellePiece: true });

  const totalDebit = lignes.reduce((s, l) => s + (l.debit || 0), 0);
  const totalCredit = lignes.reduce((s, l) => s + (l.credit || 0), 0);
  if (Math.abs(totalDebit - totalCredit) > 0.02) {
    throw new Error(`Écriture déséquilibrée : débit ${totalDebit} ≠ crédit ${totalCredit}`);
  }

  const comptes = await Promise.all(lignes.map((l) => compteParNumero(l.compteNumero)));

  // Réessaie automatiquement si le numéro d'écriture est pris entretemps
  // (deux paies/factures créées presque simultanément) — ne perd jamais
  // une écriture à cause d'une simple collision de numéro
  return creerAvecNumero(prochainNumeroEcriture, (numero) => prisma.ecritureComptable.create({
    data: {
      numero,
      date,
      description,
      source: source || null,
      sourceId: sourceId || null,
      reference: reference || null,
      creePar: creePar || null,
      lignes: {
        create: lignes.map((l, i) => ({
          compteId: comptes[i].id,
          debit: l.debit || 0,
          credit: l.credit || 0,
          description: l.description || null,
        })),
      },
    },
    include: { lignes: true },
  }));
}

// Poste de tâche par défaut ("Main-d'œuvre", facturé aux heures) — les
// autres postes sont directement des comptes REVENU du plan comptable
// (Probleme.categorieRevenu contient alors le numéro du compte, ex: "4030").
// Ces 3 comptes sont gérés automatiquement ailleurs (heures pour 4000,
// répartition des pièces/pneus pour 4010/4020) — jamais sélectionnables
// comme poste manuel sur une tâche.
const COMPTE_MAIN_OEUVRE = "4000";
// 4500 (vente de véhicules) : réservé aux factures de vente de véhicules,
// s'il existe (lib/vehiculesAVendre.js).
const COMPTES_REVENU_RESERVES = ["4000", "4010", "4020", "4500"];

// Catégories d'inventaire créées par défaut (idempotent, comme le plan
// comptable) — d'autres peuvent être ajoutées depuis l'interface
async function assurerCategoriesInventaire() {
  const defauts = [
    { code: "PIECE", nom: "Pièces", compteRevenuNumero: "4010" },
    { code: "PNEU", nom: "Pneus", compteRevenuNumero: "4020" },
  ];
  await creerManquants("categorieInventaire", "code", defauts);
}

// Appelé quand une facture officielle est émise — enregistre la vente en
// répartissant automatiquement le revenu par catégorie (main-d'œuvre,
// alignement, remorquage, entreposage, pièces, pneus…), l'escompte étant
// réparti proportionnellement entre toutes les lignes de revenu.
async function posterFactureEmise(bon, facture, creePar) {
  if (!(await moduleComptabiliteActif())) return; // module désactivé — aucune écriture créée
  await assurerPlanComptable();
  await assurerCategoriesInventaire();
  const categoriesInventaire = await prisma.categorieInventaire.findMany();
  const compteParCategorieInventaire = Object.fromEntries(categoriesInventaire.map((c) => [c.code, c.compteRevenuNumero]));

  const sousTotalAvantEscompte = facture.totalFacture + (facture.escompteApplique || 0);
  const ratioEscompte = sousTotalAvantEscompte > 0 ? (facture.escompteApplique || 0) / sousTotalAvantEscompte : 0;

  // Revenu par compte — main-d'œuvre sur les heures poinçonnées (compte
  // 4000), les autres postes sur leur ligne de facturation manuelle (prix
  // unitaire × quantité), crédités directement au compte choisi sur la
  // tâche (ex: "4030"), quel que soit le compte — pas de liste fixe à jour.
  const mainOeuvreParCategorie = {};
  for (const pr of bon.problemes) {
    const cat = pr.categorieRevenu || "MAIN_OEUVRE";
    const compteNumero = cat === "MAIN_OEUVRE" ? COMPTE_MAIN_OEUVRE : cat;
    const montant = cat === "MAIN_OEUVRE"
      ? heuresFacturablesTache(pr) * facture.tauxHoraireUtilise
      : montantLigne(pr.factureQte ?? 1, pr.facturePrixUnitaire || 0); // comme montantLigneFixe (lib/piecesSoumission.js)
    mainOeuvreParCategorie[compteNumero] = (mainOeuvreParCategorie[compteNumero] || 0) + montant;
  }

  // Pièces par catégorie (pneu vs pièce régulière)
  const piecesParCategorie = {};
  for (const pr of bon.problemes) {
    for (const l of pr.pieces) {
      const cat = l.piece?.categorie || "PIECE";
      piecesParCategorie[cat] = (piecesParCategorie[cat] || 0) + montantLigne(l.qte, l.prix);
    }
  }

  // Montants signés : un retour de pièce (lib/retours.js) donne des montants
  // négatifs — passés de l'autre côté (une facture négative crédite 1100,
  // une vente de pièces négative débite 4010, un coût négatif remet à 1200)
  const lignes = [];
  const description = `Facture ${facture.numero}`;
  const auDebit = (compteNumero, montant, desc = description) => {
    if (montant > 0.005) lignes.push({ compteNumero, debit: montant, description: desc });
    else if (montant < -0.005) lignes.push({ compteNumero, credit: -montant, description: desc });
  };
  const auCredit = (compteNumero, montant, desc = description) => auDebit(compteNumero, -montant, desc);
  auDebit("1100", facture.totalAvecTaxes);

  // Fournitures d'atelier (lib/materielAtelier.js) : Autres revenus
  if (facture.totalMaterielAtelier > 0) {
    mainOeuvreParCategorie["4060"] = (mainOeuvreParCategorie["4060"] || 0) + facture.totalMaterielAtelier;
  }
  for (const [compteNumero, montant] of Object.entries(mainOeuvreParCategorie)) {
    auCredit(compteNumero, montant * (1 - ratioEscompte));
  }
  // Pièces : par compte de revenu (deux catégories peuvent partager un compte)
  const piecesParCompte = {};
  for (const [cat, montant] of Object.entries(piecesParCategorie)) {
    const compte = compteParCategorieInventaire[cat] || "4010";
    piecesParCompte[compte] = (piecesParCompte[compte] || 0) + montant * (1 - ratioEscompte);
  }
  for (const [compteNumero, montant] of Object.entries(piecesParCompte)) auCredit(compteNumero, montant);
  auCredit("2000", facture.tpsMontant);
  auCredit("2010", facture.tvqMontant);

  // Coût des marchandises vendues — sous-paire équilibrée à part (débit
  // dépense / crédit inventaire), n'affecte pas l'équilibre du reste
  // Pièces hors inventaire : leur coûtant figé sur la ligne (l'achat a été
  // porté à l'inventaire 1200 dans les comptes à payer)
  let coutTotal = coutLignesPieces(bon.problemes);
  for (const pr of bon.problemes) {
    for (const l of pr.pieces) {
      coutTotal += l.qte * (l.coutant ?? l.piece?.coutant ?? 0);
    }
  }
  auDebit("5000", coutTotal, `Coût des pièces — facture ${facture.numero}`);
  auCredit("1200", coutTotal, `Coût des pièces — facture ${facture.numero}`);

  if (lignes.length === 0) return; // facture à 0 $ sans coût de pièces : rien à inscrire
  await enregistrerEcriture({
    date: facture.dateEmission,
    description: `Facture ${facture.numero} émise`,
    source: "FACTURE_EMISE",
    sourceId: facture.id,
    lignes,
    creePar,
  });
}

// Appelé pour chaque paiement reçu sur une facture (lib/paiementsFactures.js)
// — enregistre l'encaissement dans le compte de trésorerie choisi. Une facture
// payée en plusieurs fois a une écriture par paiement, toutes avec la même
// source (FACTURE_PAYEE + id de la facture). Retourne l'écriture, ou null si
// le module comptabilité est désactivé.
async function posterPaiementFacture(facture, paiement, creePar, compteNumero = "1000") {
  if (!(await moduleComptabiliteActif())) return null; // module désactivé — aucune écriture créée
  await assurerPlanComptable();
  const { LABEL_MODE_PAIEMENT } = require("./modesPaiement");
  const partiel = Math.abs(paiement.montant - facture.totalAvecTaxes) > 0.005 ? " (paiement partiel)" : "";
  const suffixe = paiement.modePaiement && LABEL_MODE_PAIEMENT[paiement.modePaiement] ? ` — ${LABEL_MODE_PAIEMENT[paiement.modePaiement]}` : "";
  const reference = paiement.reference ? ` (réf. ${paiement.reference})` : "";
  return enregistrerEcriture({
    date: paiement.datePaiement || new Date(),
    description: `Facture ${facture.numero} payée${partiel}${suffixe}${reference}`,
    source: "FACTURE_PAYEE",
    sourceId: facture.id,
    lignes: [
      { compteNumero, debit: paiement.montant, description: `Facture ${facture.numero}` },
      { compteNumero: "1100", credit: paiement.montant, description: `Facture ${facture.numero}` },
    ],
    creePar,
  });
}

// Enregistre les soldes de départ, en une seule écriture équilibrée par une
// contrepartie automatique au compte "Soldes d'ouverture". `soldes` est un
// tableau de { compteNumero, montant, type } — le montant est toujours
// positif, `type` du compte détermine de quel côté (débit/crédit) il va.
async function enregistrerSoldesOuverture(soldes) {
  await assurerPlanComptable();
  const NORMAL_DEBIT = ["ACTIF", "DEPENSE"];

  const lignes = [];
  let totalDebitReel = 0;
  let totalCreditReel = 0;

  for (const s of soldes) {
    if (!s.montant || s.montant === 0) continue;
    const compte = await compteParNumero(s.compteNumero);
    if (NORMAL_DEBIT.includes(compte.type)) {
      lignes.push({ compteNumero: s.compteNumero, debit: s.montant, description: "Solde d'ouverture" });
      totalDebitReel += s.montant;
    } else {
      lignes.push({ compteNumero: s.compteNumero, credit: s.montant, description: "Solde d'ouverture" });
      totalCreditReel += s.montant;
    }
  }

  if (lignes.length === 0) throw new Error("Aucun solde à enregistrer.");

  // Contrepartie automatique pour équilibrer l'écriture
  const difference = totalDebitReel - totalCreditReel;
  if (difference > 0) {
    lignes.push({ compteNumero: "3010", credit: difference, description: "Contrepartie soldes d'ouverture" });
  } else if (difference < 0) {
    lignes.push({ compteNumero: "3010", debit: -difference, description: "Contrepartie soldes d'ouverture" });
  }

  return enregistrerEcriture({
    date: new Date(),
    description: "Soldes d'ouverture",
    source: "OUVERTURE",
    lignes,
  });
}

// Compare la valeur du stock du menu Inventaire (Σ qté × coûtant) au solde du
// compte 1200 au grand livre. Une pièce ajoutée à un bon sort du stock tout de
// suite, mais le grand livre n'est crédité qu'à l'émission de la facture : la
// valeur des pièces sur des bons NON facturés explique donc un écart normal
// et temporaire, déduit du solde attendu (jamais aligné de force).
async function calculerAlignementInventaire() {
  const arrondi = (x) => Math.round(x * 100) / 100;
  const [pieces, agregat, utilisees, lignesHorsInventaire] = await Promise.all([
    prisma.piece.findMany({ select: { qte: true, coutant: true } }),
    prisma.ligneEcriture.aggregate({ where: { compte: { numero: "1200" } }, _sum: { debit: true, credit: true } }),
    prisma.pieceUtilisee.findMany({
      where: { bo: false, probleme: { bon: { facture: null } } }, // B/O : pas encore sortie du stock
      select: { qte: true, coutant: true, piece: { select: { coutant: true } } },
    }),
    // Pièces hors inventaire des bons non facturés : achetées (portées au
    // 1200), pas encore sorties du grand livre
    prisma.probleme.findMany({
      where: { categorieRevenu: "4010", factureCoutant: { not: null }, bon: { facture: null } },
      select: { categorieRevenu: true, factureCoutant: true, factureQte: true },
    }),
  ]);
  const valeurStock = arrondi(pieces.reduce((s, p) => s + p.qte * p.coutant, 0));
  const soldeGL = arrondi((agregat._sum.debit || 0) - (agregat._sum.credit || 0));
  const surBonsNonFactures = arrondi(utilisees.reduce((s, u) => s + u.qte * (u.coutant ?? u.piece?.coutant ?? 0), 0) + coutLignesPieces(lignesHorsInventaire));
  const ecart = arrondi(valeurStock - (soldeGL - surBonsNonFactures));
  return { valeurStock, soldeGL, surBonsNonFactures, ecart };
}

// Ramène le compte 1200 à la valeur réelle du stock par UNE écriture dont la
// contrepartie est toujours "Soldes d'ouverture" (3010) — jamais un compte de
// résultat, donc aucun effet sur le bénéfice. Comme l'écart est calculé à
// partir du solde réel du 1200, un solde d'ouverture déjà saisi (ou des
// achats déjà reçus par facture fournisseur) est pris en compte : on ne
// comptabilise jamais deux fois la même valeur. Retourne null si rien à faire.
async function alignerInventaireAuGL(creePar, motif) {
  if (!(await moduleComptabiliteActif())) return null;
  await assurerPlanComptable();

  const a = await calculerAlignementInventaire();
  if (Math.abs(a.ecart) < 0.005) return null;

  const hausse = a.ecart > 0;
  const montant = Math.abs(a.ecart);
  const description = `${motif} — alignement inventaire / grand livre (stock ${argent(a.valeurStock)}, G/L ${argent(a.soldeGL)})`;
  return enregistrerEcriture({
    date: new Date(),
    description,
    source: "ALIGNEMENT_INVENTAIRE",
    lignes: [
      { compteNumero: "1200", debit: hausse ? montant : 0, credit: hausse ? 0 : montant, description },
      { compteNumero: "3010", debit: hausse ? 0 : montant, credit: hausse ? montant : 0, description: "Contrepartie inventaire" },
    ],
    creePar,
  });
}

// Comptabilise une paie versée — dépense de salaire + charges sociales
// employeur, contrepartie au montant net payé (banque) et aux sommes dues
// au gouvernement (retenues à la source, part employé ET employeur)
async function posterPaie(paie, creePar) {
  if (!(await moduleComptabiliteActif())) return; // module désactivé — aucune écriture créée
  await assurerPlanComptable();

  // RRQ : cotisation de base et 1re supplémentaire, plus la 2e supplémentaire
  const rrqEmploye = paie.rrqEmploye + (paie.rrq2Employe || 0);
  const rrqEmployeur = paie.rrqEmployeur + (paie.rrq2Employeur || 0);
  // Cotisations de l'employeur seulement (0 sur les paies d'avant leur ajout)
  const fss = paie.fssEmployeur || 0;
  const cnt = paie.cntEmployeur || 0;
  const cnesst = paie.cnesstEmployeur || 0;
  const chargesSociales = rrqEmployeur + paie.rqapEmployeur + paie.aeEmployeur + fss + cnt + cnesst;
  // Retenues propres à l'employé (REER, assurance collective…) : retenues
  // sur son net, dues au régime ou à l'assureur
  const reer = paie.retenuesDeductibles || 0;
  const autresRetenues = paie.retenuesApresImpot || 0;
  const vacances = paie.vacancesAccumulees || 0;
  const estPaieVacances = paie.typePaie === "VACANCES";

  // Le montant réellement versé à la banque est calculé comme le solde qui
  // équilibre l'écriture, plutôt que paie.salaireNet tel quel — évite les
  // écarts d'un cent quand plusieurs déductions sont arrondies séparément
  const totalDebitAvantBanque = paie.salaireBrut + chargesSociales + vacances;
  const totalCreditAutresQueBanque =
    (rrqEmploye + rrqEmployeur) +
    (paie.rqapEmploye + paie.rqapEmployeur) +
    (paie.aeEmploye + paie.aeEmployeur) +
    paie.impotFederal + paie.impotQuebec + vacances + fss + cnt + cnesst + reer + autresRetenues;
  const versementBanque = Math.round((totalDebitAvantBanque - totalCreditAutresQueBanque) * 100) / 100;

  const lignes = estPaieVacances
    // Paie de vacances : puise dans ce qu'on doit déjà à l'employé (pas une
    // nouvelle dépense — la dépense a été comptée au moment de l'accumulation)
    ? [{ compteNumero: "2070", debit: paie.salaireBrut, description: "Versement de vacances accumulées" }]
    // Paie régulière : vraie dépense de salaire
    : [{ compteNumero: "5200", debit: paie.salaireBrut, description: "Salaire brut" }];

  if (chargesSociales > 0) {
    lignes.push({ compteNumero: "5210", debit: chargesSociales, description: "Charges sociales employeur" });
  }
  lignes.push({ compteNumero: "1000", credit: versementBanque, description: "Versement net" });
  if (rrqEmploye + rrqEmployeur > 0) {
    lignes.push({ compteNumero: "2020", credit: rrqEmploye + rrqEmployeur, description: "RRQ à remettre" });
  }
  if (paie.rqapEmploye + paie.rqapEmployeur > 0) {
    lignes.push({ compteNumero: "2030", credit: paie.rqapEmploye + paie.rqapEmployeur, description: "RQAP à remettre" });
  }
  if (paie.aeEmploye + paie.aeEmployeur > 0) {
    lignes.push({ compteNumero: "2040", credit: paie.aeEmploye + paie.aeEmployeur, description: "AE à remettre" });
  }
  if (reer > 0) lignes.push({ compteNumero: "2095", credit: reer, description: "REER des employés à remettre" });
  if (autresRetenues > 0) lignes.push({ compteNumero: "2096", credit: autresRetenues, description: "Autres retenues des employés à remettre" });
  if (fss > 0) lignes.push({ compteNumero: "2080", credit: fss, description: "FSS à remettre" });
  if (cnt > 0) lignes.push({ compteNumero: "2085", credit: cnt, description: "Normes du travail à remettre" });
  if (cnesst > 0) lignes.push({ compteNumero: "2090", credit: cnesst, description: "CNESST à remettre" });
  if (paie.impotFederal > 0) {
    lignes.push({ compteNumero: "2050", credit: paie.impotFederal, description: "Impôt fédéral à remettre" });
  }
  if (paie.impotQuebec > 0) {
    lignes.push({ compteNumero: "2060", credit: paie.impotQuebec, description: "Impôt Québec à remettre" });
  }
  // Vacances accumulées sur une paie RÉGULIÈRE seulement — une paie de
  // vacances n'accumule pas de nouvelles vacances sur elle-même
  if (vacances > 0 && !estPaieVacances) {
    lignes.push({ compteNumero: "5215", debit: vacances, description: "Vacances accumulées" });
    lignes.push({ compteNumero: "2070", credit: vacances, description: "Vacances accumulées" });
  }

  await enregistrerEcriture({
    date: paie.dateVersement || new Date(),
    description: estPaieVacances ? `Paie de vacances versée` : `Paie versée`,
    source: "PAIE",
    sourceId: paie.id,
    lignes,
    creePar,
  });
}

// Crée un compte avec le prochain numéro disponible dans une plage donnée
// (ex. "REVENU" → 4xxx, "DEPENSE" → 5xxx). Réessaie automatiquement si le
// numéro est pris entretemps (deux créations presque simultanées), pour
// ne jamais planter sur une simple collision de numéro.
async function creerCompteAvecProchainNumero(type, nom, depart) {
  for (let essai = 0; essai < 8; essai++) {
    const comptes = await prisma.compte.findMany({ where: { type } });
    const max = comptes.reduce((m, c) => Math.max(m, parseInt(c.numero, 10) || 0), depart);
    const numero = String(max + 10);
    try {
      await prisma.compte.create({ data: { numero, nom, type } });
      return numero;
    } catch (e) {
      if (e.code === "P2002") continue; // numéro pris entretemps — réessaie avec le suivant
      throw e;
    }
  }
  throw new Error("Impossible de générer un numéro de compte disponible.");
}

// Trouve le prochain numéro de compte de revenu disponible (4xxx),
// en incrémentant de 10 à partir du plus élevé existant
async function prochainNumeroRevenu() {
  const comptes = await prisma.compte.findMany({ where: { type: "REVENU" } });
  const max = comptes.reduce((m, c) => Math.max(m, parseInt(c.numero, 10) || 0), 4010);
  return String(max + 10);
}

// Trouve le prochain numéro de compte de dépense disponible (5xxx),
// en incrémentant de 10 à partir du plus élevé existant
async function prochainNumeroDepense() {
  const comptes = await prisma.compte.findMany({ where: { type: "DEPENSE" } });
  const max = comptes.reduce((m, c) => Math.max(m, parseInt(c.numero, 10) || 0), 5100);
  return String(max + 10);
}

// Plage de départ par type de compte, utilisée quand aucun compte de ce
// type n'existe encore (borne basse de la convention 1xxx=Actif, 2xxx=Passif,
// 3xxx=Capitaux propres, 4xxx=Revenus, 5xxx=Dépenses)
const DEPART_NUMERO_PAR_TYPE = { ACTIF: 1000, PASSIF: 2000, CAPITAUX_PROPRES: 3000, REVENU: 4010, DEPENSE: 5100 };

// Suggère le prochain numéro disponible pour un type de compte donné, sans
// créer le compte (contrairement à creerCompteAvecProchainNumero) — utilisé
// pour pré-remplir le formulaire "+ Compte" du plan comptable, que
// l'utilisateur reste libre de modifier avant de sauvegarder.
async function prochainNumeroCompte(type) {
  const depart = DEPART_NUMERO_PAR_TYPE[type] ?? 1000;
  const comptes = await prisma.compte.findMany({ where: { type } });
  const max = comptes.reduce((m, c) => Math.max(m, parseInt(c.numero, 10) || 0), depart);
  return String(max + 10);
}

// Catégories de dépenses créées par défaut — d'autres ajoutables depuis l'interface
async function assurerCategoriesDepense() {
  const defauts = [
    { code: "GENERAL", nom: "Dépenses générales", compteDepenseNumero: "5100" },
    { code: "ELECTRICITE", nom: "Électricité", compteDepenseNumero: "5220" },
    { code: "LOYER", nom: "Loyer", compteDepenseNumero: "5230" },
    { code: "ASSURANCES", nom: "Assurances", compteDepenseNumero: "5240" },
    { code: "TELEPHONE_INTERNET", nom: "Téléphone et Internet", compteDepenseNumero: "5250" },
    { code: "ENTRETIEN_REPARATIONS", nom: "Entretien et réparations", compteDepenseNumero: "5260" },
    { code: "FOURNITURES_BUREAU", nom: "Fournitures de bureau", compteDepenseNumero: "5270" },
    { code: "PUBLICITE_MARKETING", nom: "Publicité et marketing", compteDepenseNumero: "5280" },
    { code: "FRAIS_BANCAIRES", nom: "Frais bancaires et professionnels", compteDepenseNumero: "5290" },
    // Achat d'une pièce hors inventaire (lib/piecesSoumission.js) : débite
    // l'actif 1200, comme une réception d'inventaire ; la facture du bon le
    // passe ensuite au coût des pièces vendues (5000) avec le coûtant de la
    // ligne. Offert dans la liste, contrairement à INVENTAIRE_PIECES.
    { code: "PIECES_POUR_BON", nom: "Pièces achetées pour un bon (actif)", compteDepenseNumero: "1200" },
  ];
  await creerManquants("categorieDepense", "code", defauts);

  // Un compte de dépense ajouté directement au plan comptable (Comptabilité
  // → Ajouter un compte) devient aussi un poste offert dans les comptes à
  // payer — l'inverse se fait déjà à la création d'un poste. Les comptes du
  // plan standard (coût des pièces, salaires, amortissement…) sont alimentés
  // par le logiciel lui-même et restent hors de la liste. Un compte déjà
  // relié à un poste, même désactivé, n'est jamais recréé : désactiver le
  // poste reste donc permanent.
  const numerosStandard = new Set(PLAN_COMPTABLE_STANDARD.map((c) => c.numero));
  const [comptes, postes] = await Promise.all([
    prisma.compte.findMany({ where: { type: "DEPENSE", actif: true } }),
    prisma.categorieDepense.findMany({ select: { code: true, compteDepenseNumero: true } }),
  ]);
  const numerosRelies = new Set(postes.map((p) => p.compteDepenseNumero));
  const codesPris = new Set(postes.map((p) => p.code));
  for (const compte of comptes) {
    if (numerosStandard.has(compte.numero) || numerosRelies.has(compte.numero)) continue;
    let code = compte.nom.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Z0-9]/g, "_").slice(0, 30);
    if (codesPris.has(code)) code = `${code.slice(0, 25)}_${compte.numero}`;
    codesPris.add(code);
    await prisma.categorieDepense.upsert({
      where: { code },
      update: {},
      create: { code, nom: compte.nom, compteDepenseNumero: compte.numero },
    });
  }
}

// Poste système utilisé uniquement quand une ligne de facture fournisseur
// est liée à une réception d'inventaire (voir app/api/depenses/route.js) —
// débite l'actif "Inventaire de pièces" (1200) plutôt qu'une dépense, pour
// que l'achat augmente la valeur de l'inventaire au bilan au lieu de passer
// directement en charge. Le coût ne devient une dépense (5000) qu'au moment
// de la vente, via l'écriture de coût des marchandises vendues déjà en place
// dans posterFactureEmise. Non offert dans la liste normale des postes de
// dépenses (voir CODE_CATEGORIE_INVENTAIRE) — assigné automatiquement par
// l'interface, jamais choisi manuellement.
const CODE_CATEGORIE_INVENTAIRE = "INVENTAIRE_PIECES";
async function assurerCategorieInventairePieces() {
  return prisma.categorieDepense.upsert({
    where: { code: CODE_CATEGORIE_INVENTAIRE },
    update: {},
    create: { code: CODE_CATEGORIE_INVENTAIRE, nom: "Réception d'inventaire (actif)", compteDepenseNumero: "1200" },
  });
}

// Appelé quand une dépense/facture fournisseur est reçue — enregistre le
// montant dû, peu importe si elle est payée tout de suite ou plus tard.
// `depense.lignesPourEcriture` : une entrée par poste de dépense (une même
// facture peut être fractionnée sur plusieurs comptes, ex. pneus + papeterie).
async function posterDepenseRecue(depense, creePar) {
  if (!(await moduleComptabiliteActif())) return;
  await assurerPlanComptable();

  const tps = depense.tpsPayee || 0;
  const tvq = depense.tvqPayee || 0;

  const lignes = depense.lignesPourEcriture.map((l) => ({
    compteNumero: l.compteDepenseNumero,
    debit: l.montant,
    description: l.description || depense.description,
  }));
  // La taxe payée sur un achat est récupérable — elle réduit directement ce
  // qu'on doit remettre au gouvernement (débite le même compte que celui où
  // la taxe perçue sur les ventes est créditée)
  if (tps > 0) lignes.push({ compteNumero: "2000", debit: tps, description: `TPS payée — ${depense.description}` });
  if (tvq > 0) lignes.push({ compteNumero: "2010", debit: tvq, description: `TVQ payée — ${depense.description}` });
  lignes.push({ compteNumero: "2100", credit: depense.montant, description: depense.description });

  await enregistrerEcriture({
    date: depense.dateFacture,
    description: `Dépense — ${depense.description}`,
    source: "DEPENSE_RECUE",
    sourceId: depense.id,
    lignes,
    creePar,
  });
}

// Appelé quand une dépense est marquée payée — sort l'argent du compte de
// trésorerie choisi (compte GL "1000" par défaut si aucun n'est précisé, pour
// les appels existants qui ne passent pas encore ce choix).
async function posterDepensePayee(depense, creePar, compteNumero = "1000", modePaiement = null) {
  if (!(await moduleComptabiliteActif())) return;
  await assurerPlanComptable();
  const { LABEL_MODE_PAIEMENT } = require("./modesPaiement");
  const suffixe = modePaiement && LABEL_MODE_PAIEMENT[modePaiement] ? ` — ${LABEL_MODE_PAIEMENT[modePaiement]}` : "";
  const description = `Paiement — ${depense.description}${depense.referenceVersement ? ` (réf. ${depense.referenceVersement})` : ""}${suffixe}`;
  await enregistrerEcriture({
    date: depense.datePaiement || new Date(),
    description,
    source: "DEPENSE_PAYEE",
    sourceId: depense.id,
    lignes: [
      { compteNumero: "2100", debit: depense.montant, description },
      { compteNumero, credit: depense.montant, description },
    ],
    creePar,
  });
}

// Comptabilise l'achat d'une immobilisation — payé comptant par défaut
// (sort directement de la banque). Pour un achat à crédit, enregistre plutôt
// une dépense normale et ajoute l'immobilisation séparément si nécessaire.
async function posterAcquisitionImmobilisation(immobilisation, creePar) {
  if (!(await moduleComptabiliteActif())) return;
  await assurerPlanComptable();
  await enregistrerEcriture({
    date: immobilisation.dateAcquisition,
    description: `Achat immobilisation — ${immobilisation.nom}`,
    source: "IMMOBILISATION_ACQUISE",
    sourceId: immobilisation.id,
    lignes: [
      { compteNumero: "1400", debit: immobilisation.coutAcquisition, description: immobilisation.nom },
      { compteNumero: "1000", credit: immobilisation.coutAcquisition, description: immobilisation.nom },
    ],
    creePar,
  });
}

// Calcule et comptabilise l'amortissement linéaire de TOUTES les
// immobilisations actives pour un mois donné ("YYYY-MM"). Refuse de le
// refaire deux fois pour le même mois.
async function posterAmortissementMensuel(mois, creePar) {
  if (!(await moduleComptabiliteActif())) throw new Error("Le module Comptabilité est désactivé.");
  await assurerPlanComptable();

  const deja = await prisma.amortissementMensuel.findUnique({ where: { mois } });
  if (deja) throw new Error(`L'amortissement de ${mois} a déjà été comptabilisé (${argent(deja.montant)}).`);

  const immobilisations = await prisma.immobilisation.findMany({ where: { actif: true } });
  let total = 0;
  for (const im of immobilisations) {
    const baseAmortissable = Math.max(0, im.coutAcquisition - im.valeurResiduelle);
    total += baseAmortissable / im.dureeVieAns / 12;
  }
  total = Math.round(total * 100) / 100;

  if (total <= 0) {
    await prisma.amortissementMensuel.create({ data: { mois, montant: 0 } });
    return 0;
  }

  const [an, m] = mois.split("-");
  const dateEcriture = new Date(Date.UTC(Number(an), Number(m), 0, 12)); // dernier jour du mois, à midi UTC (voir lireJour, lib/temps.js)

  await enregistrerEcriture({
    date: dateEcriture,
    description: `Amortissement — ${mois}`,
    source: "AMORTISSEMENT",
    sourceId: mois,
    lignes: [
      { compteNumero: "5300", debit: total, description: `Amortissement ${mois}` },
      { compteNumero: "1410", credit: total, description: `Amortissement ${mois}` },
    ],
    creePar,
  });

  await prisma.amortissementMensuel.create({ data: { mois, montant: total } });
  return total;
}

// Renverse une écriture existante (débit ↔ crédit inversés) — utilisé pour
// corriger une paie sans jamais supprimer l'original, gardant une trace
// complète de ce qui a été annulé et pourquoi
async function renverserEcriture(sourceType, sourceId, description, creePar) {
  const originale = await prisma.ecritureComptable.findFirst({
    where: { source: sourceType, sourceId },
    include: { lignes: { include: { compte: true } } },
  });
  if (!originale) return; // rien à renverser (comptabilité désactivée à l'époque, par exemple)

  await enregistrerEcriture({
    date: new Date(),
    description,
    source: `${sourceType}_CORRECTION`,
    sourceId,
    lignes: originale.lignes.map((l) => ({
      compteNumero: l.compte.numero,
      debit: l.credit,
      credit: l.debit,
      description: l.description,
    })),
    creePar,
  });
}

// Enregistre le paiement d'une remise gouvernementale (DAS, TPS/TVQ) — règle
// une dette déjà comptabilisée, débite directement les comptes de passif
// concernés plutôt que de créer une nouvelle dépense
// Remise payée (TPS/TVQ, retenues à la source, REER, assurance collective…) :
// débit des comptes à remettre, crédit du compte de banque d'où part le
// paiement (un compte de trésorerie actif, 1000 par défaut), à la date du
// paiement. La référence (no de chèque ou de transaction) va dans la
// description, comme avant, et dans `reference` pour l'historique.
async function posterRemiseGouvernementale(paiements, description, creePar, { date, compteBanque, reference } = {}) {
  if (!(await moduleComptabiliteActif())) throw new Error("Le module Comptabilité est désactivé.");
  await assurerPlanComptable();

  const total = Math.round(paiements.reduce((s, p) => s + p.montant, 0) * 100) / 100;
  if (total <= 0) throw new Error("Aucun montant à payer.");

  const numeroBanque = compteBanque || "1000";
  if (numeroBanque !== "1000") {
    const tresorerie = await prisma.compteTresorerie.findFirst({ where: { actif: true, compte: { numero: numeroBanque } } });
    if (!tresorerie) throw new Error("Compte de banque introuvable.");
  }

  const lignes = paiements
    .filter((p) => p.montant > 0)
    .map((p) => ({ compteNumero: p.compteNumero, debit: p.montant, description: p.description }));
  lignes.push({ compteNumero: numeroBanque, credit: total, description });

  await enregistrerEcriture({
    date: date || new Date(),
    description,
    source: "REMISE_GOUVERNEMENTALE",
    sourceId: null,
    reference: reference || null,
    lignes,
    creePar,
  });
  return total;
}

module.exports = { moduleComptabiliteActif, creerManquants, assurerPlanComptable, assurerCategoriesInventaire, assurerCategoriesDepense, assurerCategorieInventairePieces, CODE_CATEGORIE_INVENTAIRE, prochainNumeroDepense, prochainNumeroRevenu, prochainNumeroCompte, creerCompteAvecProchainNumero, obtenirStatutPeriode, verifierPeriodeModifiable, enregistrerEcriture, renverserEcriture, posterFactureEmise, posterPaiementFacture, posterPaie, calculerAlignementInventaire, alignerInventaireAuGL, posterDepenseRecue, posterDepensePayee, posterAcquisitionImmobilisation, posterAmortissementMensuel, posterRemiseGouvernementale, enregistrerSoldesOuverture, PLAN_COMPTABLE_STANDARD, COMPTE_MAIN_OEUVRE, COMPTES_REVENU_RESERVES };
