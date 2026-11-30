import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { lireFeuille, analyserFeuille } from "@/lib/importFichier";
import { ALIAS_CATALOGUE, MAX_ARTICLES, cleNumero, lireArticles, comparerCatalogue, piecesTouchees, filtreRecherche } from "@/lib/catalogueFournisseur";

const LOT = 2000; // articles écrits par requête
const APERCU = 15; // lignes montrées par liste dans l'aperçu

// Liste de prix d'un fournisseur (lib/catalogueFournisseur.js).
// POST, formulaire { fichier, mode: "apercu" | "appliquer", majCoutants: "1" | "0" } :
//   aperçu — ce qui change, sans rien écrire ; appliquer — remplace sa liste
//   et, avec majCoutants, met à jour le coûtant chez ce fournisseur des
//   pièces de l'inventaire qu'elle touche (pas leur coût moyen en stock).
export async function POST(request, props) {
  const { id } = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "fournisseurs"))) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const fournisseur = await prisma.fournisseur.findUnique({ where: { id }, select: { id: true, nom: true } });
  if (!fournisseur) return NextResponse.json({ erreur: "Fournisseur introuvable." }, { status: 404 });

  const formulaire = await request.formData();
  const fichier = formulaire.get("fichier");
  const appliquer = formulaire.get("mode") === "appliquer";
  const majCoutants = formulaire.get("majCoutants") !== "0";
  if (!fichier || typeof fichier === "string") return NextResponse.json({ erreur: "Aucun fichier reçu." }, { status: 400 });

  let feuille;
  try {
    feuille = await lireFeuille(fichier);
  } catch {
    return NextResponse.json({ erreur: "Fichier illisible — choisis un fichier .xlsx, .xls ou .csv valide." }, { status: 400 });
  }
  if (!feuille || feuille.rowCount < 2) return NextResponse.json({ erreur: "Le fichier est vide ou n'a pas de ligne d'en-têtes." }, { status: 400 });

  const analyse = analyserFeuille(feuille, ALIAS_CATALOGUE, { champPrincipal: "description" });
  const colonnes = [...analyse.champs];
  if (!colonnes.includes("numero")) {
    return NextResponse.json({ erreur: "Aucune colonne de numéro reconnue — nomme-la « Numéro », « No pièce », « Part number » ou « SKU »." }, { status: 400 });
  }
  if (!colonnes.includes("coutant") && !colonnes.includes("prixSuggere")) {
    return NextResponse.json({ erreur: "Aucune colonne de prix reconnue — nomme-la « Coûtant », « Prix net », « Dealer » ou « PDSF »." }, { status: 400 });
  }
  if (feuille.rowCount - analyse.premiereLigne + 1 > MAX_ARTICLES) {
    return NextResponse.json({ erreur: `Fichier trop long : ${MAX_ARTICLES.toLocaleString("fr-CA")} articles au plus.` }, { status: 400 });
  }

  const lues = [];
  for (let n = analyse.premiereLigne; n <= feuille.rowCount; n++) {
    const ligne = feuille.getRow(n);
    if (ligne.hasValues) lues.push({ ligne: n, ...analyse.lire(ligne) });
  }
  const { articles, ignores, doublons } = lireArticles(lues);
  if (articles.length === 0) return NextResponse.json({ erreur: "Aucun article lisible dans ce fichier (il faut au moins un numéro par ligne)." }, { status: 400 });

  const [anciens, pieces] = await Promise.all([
    prisma.articleCatalogue.findMany({ where: { fournisseurId: id }, select: { numeroCle: true, numero: true, description: true, coutant: true } }),
    prisma.piece.findMany({
      where: { actif: true, estKit: false },
      select: { id: true, nom: true, numero: true, codeBarre: true, autresNumeros: true, fournisseurs: { where: { fournisseurId: id }, select: { id: true, numeroFournisseur: true, coutant: true } } },
    }),
  ]);
  const changements = comparerCatalogue(articles, anciens);
  const touchees = piecesTouchees(articles, pieces.map(({ fournisseurs, ...p }) => ({ ...p, lien: fournisseurs[0] || null })));

  const resume = {
    fichier: String(fichier.name || "liste.xlsx").slice(0, 120), colonnes, nbArticles: articles.length, doublons,
    nbIgnores: ignores.length, ignores: ignores.slice(0, APERCU),
    nouveaux: changements.nouveaux, inchanges: changements.inchanges,
    nbHausses: changements.hausses.length, hausses: changements.hausses.slice(0, APERCU),
    nbBaisses: changements.baisses.length, baisses: changements.baisses.slice(0, APERCU),
    nbRetires: changements.retires.length, retires: changements.retires.slice(0, APERCU),
    nbPieces: touchees.length, pieces: touchees.slice(0, APERCU), premierImport: anciens.length === 0,
  };
  if (!appliquer) return NextResponse.json(resume);

  await prisma.$transaction(async (tx) => {
    await tx.articleCatalogue.deleteMany({ where: { fournisseurId: id } });
    const majLe = new Date();
    for (let i = 0; i < articles.length; i += LOT) {
      await tx.articleCatalogue.createMany({ data: articles.slice(i, i + LOT).map((a) => ({ ...a, fournisseurId: id, majLe })) });
    }
    if (majCoutants && touchees.length) {
      // Un numéro chez ce fournisseur n'appartient qu'à une pièce
      const pris = new Set((await tx.pieceFournisseur.findMany({ where: { fournisseurId: id, numeroFournisseur: { not: null } }, select: { numeroFournisseur: true } }))
        .map((l) => cleNumero(l.numeroFournisseur)));
      for (const t of touchees) {
        if (t.lienId) {
          await tx.pieceFournisseur.update({ where: { id: t.lienId }, data: { coutant: t.apres } });
        } else {
          const libre = !pris.has(cleNumero(t.numeroArticle));
          if (libre) pris.add(cleNumero(t.numeroArticle));
          await tx.pieceFournisseur.create({ data: { pieceId: t.pieceId, fournisseurId: id, numeroFournisseur: libre ? t.numeroArticle : null, coutant: t.apres } });
        }
      }
    }
    await tx.importCatalogue.create({
      data: {
        fournisseurId: id, fichier: resume.fichier, nbArticles: articles.length, nbNouveaux: changements.nouveaux,
        nbHausses: changements.hausses.length, nbBaisses: changements.baisses.length, nbRetires: changements.retires.length,
        nbPiecesMaj: majCoutants ? touchees.length : 0, creePar: session.nom || null,
      },
    });
  }, { timeout: 120000, maxWait: 10000 });

  return NextResponse.json({ ...resume, applique: true, piecesMaj: majCoutants ? touchees.length : 0 });
}

// Recherche dans la liste de ce fournisseur : ?q=<numéro ou mots>
export async function GET(request, props) {
  const { id } = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "inventaire")) && !(await aAccesSection(session, "fournisseurs"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }
  const q = String(new URL(request.url).searchParams.get("q") || "").trim().slice(0, 80);
  if (q.length < 2) return NextResponse.json({ articles: [] });
  const articles = await prisma.articleCatalogue.findMany({ where: { fournisseurId: id, ...filtreRecherche(q) }, orderBy: { numero: "asc" }, take: 20 });
  return NextResponse.json({ articles });
}

// Vider la liste de ce fournisseur
export async function DELETE(request, props) {
  const { id } = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "fournisseurs"))) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const { count } = await prisma.articleCatalogue.deleteMany({ where: { fournisseurId: id } });
  return NextResponse.json({ ok: true, retires: count });
}
