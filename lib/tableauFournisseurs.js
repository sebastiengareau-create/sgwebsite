// Fournisseurs (/gerant/fournisseurs) : chacun avec ce qu'il y a à faire chez
// lui — pièces à commander, commandes en route, factures à payer —, ses achats
// des douze derniers mois, son délai de livraison habituel et ce qu'il vend.
// Tout se charge avec la page : l'aperçu n'a rien d'autre à demander. Les
// règles et les textes sont dans lib/fournisseurVisuel.js.
import { prisma } from "./prisma";
import { estVr } from "./client";
import { dateAujourdhuiQuebec } from "./temps";
import { cleJourQuebec } from "./regroupementDates";
import { STATUTS_EN_ATTENTE, resteARecevoir } from "./commandesFournisseurs";
import { trierParUrgence } from "./comptesAPayerVisuel";
import { debutMois, derniersMois, piecesParFournisseur } from "./tableauInventaire";
import { LIGNES_DEPENSE, estDePieces, motsDepense } from "./tableauDepenses";
import { delaiHabituel, suiviLivraison, trierLivraisons } from "./fournisseurVisuel";
import { vignetteFournisseur } from "./visuelBon";

const FUSEAU = "America/Toronto";
const NB_MOIS = 12;
const DERNIERES = 8; // factures lues pour savoir ce qu'il vend
const JOUR = 86400000;
const r2 = (n) => Math.round(n * 100) / 100;

// Achats de chacun (toutes ses factures, taxes comprises) : par mois depuis le
// 1er janvier de l'an dernier ; avant : jusqu'à la même date l'an dernier
async function achatsParMois(annee, aujourdhui) {
  const [, mois, jour] = aujourdhui.split("-").map(Number);
  const memeDate = new Date(Date.UTC(annee - 1, mois - 1, jour, 23, 59, 59)); // les factures sont datées à midi UTC
  return prisma.$queryRaw`
    SELECT "fournisseurId" AS id, to_char("dateFacture" AT TIME ZONE 'UTC' AT TIME ZONE ${FUSEAU}, 'YYYY-MM') AS cle, SUM(montant)::float AS total,
      COALESCE(SUM(montant) FILTER (WHERE "dateFacture" <= (${memeDate}::timestamptz AT TIME ZONE 'UTC')), 0)::float AS avant
    FROM "Depense" WHERE "dateFacture" >= (${debutMois(`${annee - 1}-01`)}::timestamptz AT TIME ZONE 'UTC')
    GROUP BY 1, 2`;
}

async function dernieresFactures() {
  const ids = await prisma.$queryRaw`
    SELECT id FROM (SELECT id, ROW_NUMBER() OVER (PARTITION BY "fournisseurId" ORDER BY "dateFacture" DESC, id) AS rang FROM "Depense") d WHERE rang <= ${DERNIERES}`;
  return prisma.depense.findMany({ where: { id: { in: ids.map((d) => d.id) } }, select: { fournisseurId: true, description: true, commandeFournisseurId: true, lignes: LIGNES_DEPENSE } });
}

// Le poste de dépense qui revient le plus dans ses factures
function posteHabituel(factures) {
  const totaux = new Map();
  for (const l of factures.flatMap((d) => d.lignes)) totaux.set(l.categorieDepense.nom, (totaux.get(l.categorieDepense.nom) || 0) + Math.abs(l.montant));
  return [...totaux].sort((a, b) => b[1] - a[1])[0]?.[0] || "AUCUN";
}

// Livraisons passées de chacun, la plus récente d'abord (une facture par
// réception) → (id) => { delai : delaiHabituel, livraisons : [{ envoyee, recue }] }
export async function livraisonsPassees(fournisseurId) {
  const recues = await prisma.commandeFournisseur.findMany({
    where: { ...(fournisseurId && { fournisseurId }), dateEnvoi: { gte: new Date(Date.now() - 730 * JOUR) }, depenses: { some: {} } }, orderBy: { dateEnvoi: "desc" },
    select: { fournisseurId: true, dateEnvoi: true, depenses: { select: { creeLe: true }, orderBy: { creeLe: "asc" }, take: 1 } },
  });
  const de = parFournisseur(recues);
  return (id) => {
    const livraisons = de(id).map((c) => ({ envoyee: cleJourQuebec(c.dateEnvoi), recue: cleJourQuebec(c.depenses[0].creeLe) }));
    return { livraisons, delai: delaiHabituel(livraisons) };
  };
}

const parFournisseur = (liste, cle = "fournisseurId") => {
  const groupes = new Map();
  for (const x of liste) groupes.set(x[cle], [...(groupes.get(x[cle]) || []), x]);
  return (id) => groupes.get(id) || [];
};

// stock : la personne voit l'Inventaire (sinon : ni pièces à commander, ni
// commandes) → { fournisseurs, mois : ses douze clés « AAAA-MM », sansFournisseur :
// pièces à commander dont personne n'est le fournisseur }
export async function chargerFournisseurs({ stock }) {
  const maintenant = new Date();
  const aujourdhui = dateAujourdhuiQuebec();
  const annee = Number(aujourdhui.slice(0, 4));
  const [fiches, achats, derniers, impayees, factures, imports, pieces, categories, commandes, livraisonsDe] = await Promise.all([
    prisma.fournisseur.findMany({
      orderBy: { nom: "asc" },
      select: { id: true, numero: true, nom: true, telephone: true, courriel: true, adresse: true, ville: true, province: true, codePostal: true, actif: true, creeLe: true, logo: { select: { ajouteLe: true } } },
    }),
    achatsParMois(annee, aujourdhui),
    prisma.depense.groupBy({ by: ["fournisseurId"], _max: { dateFacture: true } }),
    prisma.depense.findMany({ where: { statut: "IMPAYEE" }, select: { id: true, fournisseurId: true, description: true, montant: true, dateFacture: true, dateEcheance: true } }),
    dernieresFactures(),
    prisma.importCatalogue.findMany({ where: { fournisseur: { catalogue: { some: {} } } }, distinct: ["fournisseurId"], orderBy: { creeLe: "desc" }, select: { fournisseurId: true, nbArticles: true, nbHausses: true, creeLe: true } }),
    stock ? piecesParFournisseur() : [],
    stock ? prisma.categorieInventaire.findMany({ select: { code: true, nom: true } }) : [],
    stock ? prisma.commandeFournisseur.findMany({
      where: { statut: { in: ["BROUILLON", ...STATUTS_EN_ATTENTE] } }, orderBy: { creeLe: "asc" },
      select: { id: true, numero: true, statut: true, fournisseurId: true, dateEnvoi: true, creeLe: true, lignes: { select: { qteCommandee: true, qteRecue: true, coutUnitaire: true, piece: { select: { nom: true, numero: true } } } } },
    }) : [],
    stock ? livraisonsPassees() : () => ({ delai: null }),
  ]);

  const cles = derniersMois(maintenant, NB_MOIS);
  const nomCategorie = new Map(categories.map((c) => [c.code, c.nom]));
  const siennes = new Map();
  for (const p of pieces) for (const id of p.chez) siennes.set(id, [...(siennes.get(id) || []), { nom: p.nom, categorie: nomCategorie.get(p.categorie) }]);
  const [achatsDe, impayeesDe, facturesDe, commandesDe] = [parFournisseur(achats, "id"), parFournisseur(impayees), parFournisseur(factures), parFournisseur(commandes)];
  const dernier = new Map(derniers.map((d) => [d.fournisseurId, d._max.dateFacture]));
  const prix = new Map(imports.map(({ fournisseurId, ...i }) => [fournisseurId, i]));
  const aCommander = pieces.filter((p) => p.suggestion);

  const fournisseurs = fiches.map(({ logo, ...f }) => {
    const mois = new Map(achatsDe(f.id).map((m) => [m.cle, m]));
    const total = (an, champ) => r2([...mois].reduce((s, [cle, m]) => s + (cle.startsWith(`${an}-`) ? m[champ] : 0), 0));
    const enregistrees = facturesDe(f.id);
    const { image, rayon } = vignetteFournisseur({
      nom: f.nom, pieces: siennes.get(f.id), factures: enregistrees.map(motsDepense), vendPieces: enregistrees.filter(estDePieces).length * 2 > enregistrees.length,
    }, estVr);
    const { delai } = livraisonsDe(f.id);
    const enCours = commandesDe(f.id).map((c) => {
      const le = c.dateEnvoi || c.creeLe;
      return {
        id: c.id, numero: c.numero, brouillon: c.statut === "BROUILLON", le,
        lignes: c.lignes.map((l) => ({ nom: l.piece.nom, numero: l.piece.numero, reste: resteARecevoir(l), cout: l.coutUnitaire })).filter((l) => l.reste > 0),
      };
    }).filter((c) => c.lignes.length);
    return {
      ...f, logoLe: logo?.ajouteLe.toISOString() || null, image, genre: stock ? rayon : posteHabituel(enregistrees),
      annee: total(annee, "total"), avant: total(annee - 1, "avant"), mois: cles.map((cle) => r2(mois.get(cle)?.total || 0)), dernier: dernier.get(f.id) || null,
      delai, prix: prix.get(f.id) || null,
      commander: aCommander.filter((p) => p.suggestion.fournisseurId === f.id).map((p) => ({ id: p.id, nom: p.nom, numero: p.numero, reste: p.qte, qte: p.suggestion.qte, cout: p.suggestion.cout })),
      brouillons: enCours.filter((c) => c.brouillon).map((c) => ({ id: c.id, numero: c.numero, pieces: c.lignes.flatMap((l) => [l.nom, l.numero]), total: r2(c.lignes.reduce((s, l) => s + l.reste * l.cout, 0)) })),
      route: trierLivraisons(enCours.filter((c) => !c.brouillon).map(({ brouillon, ...c }) => ({ ...c, ...suiviLivraison(cleJourQuebec(c.le), delai, aujourdhui) }))), // eslint-disable-line no-unused-vars
      payer: impayeesDe(f.id).sort(trierParUrgence),
    };
  });
  return { fournisseurs, mois: cles, sansFournisseur: aCommander.filter((p) => !p.suggestion.fournisseurId).length };
}
