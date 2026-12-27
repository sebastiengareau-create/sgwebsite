import { obtenirSession, aAccesSection } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import EnTete from "../../../components/EnTete";
import PieceDetailClient from "./PieceDetailClient";
import KitDetailClient from "./KitDetailClient";
import { voisinesPiece } from "@/lib/inventaireVisuel";
import { apercuPiece } from "@/lib/tableauInventaire";
import { voisinsFiche } from "@/lib/navigationFiches";
import NavigationFiches from "../../../components/NavigationFiches";

export default async function DetailPiece(props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "inventaire"))) redirect("/mecanicien");

  const [piece, categories, fournisseurs, lienFournisseurs] = await Promise.all([
    prisma.piece.findUnique({
      where: { id: params.id },
      include: {
        fournisseur: { select: { id: true, nom: true } },
        utilisee: { select: { id: true, qte: true, prix: true, probleme: { select: { bon: { select: { id: true, numero: true, creeLe: true, client: { select: { nom: true } } } } } } }, take: 50, orderBy: { probleme: { bon: { creeLe: "desc" } } } },
        lignesDepense: { where: { qteRecue: { not: null } }, select: { id: true, qteRecue: true, montant: true, depense: { select: { id: true, statut: true, dateFacture: true, fournisseur: { select: { id: true, nom: true } } } } }, take: 50, orderBy: { depense: { dateFacture: "desc" } } },
        mouvements: { take: 100, orderBy: { creeLe: "desc" } },
        historique: { take: 50, orderBy: { modifieLe: "desc" } },
        fournisseurs: { include: { fournisseur: { select: { id: true, nom: true } } }, orderBy: { creeLe: "asc" } },
        composantsKit: { include: { piece: true }, orderBy: { ordre: "asc" } },
        dansKits: { select: { qte: true, kit: { select: { id: true, nom: true } } } },
      },
    }),
    prisma.categorieInventaire.findMany({ orderBy: [{ actif: "desc" }, { nom: "asc" }] }),
    prisma.fournisseur.findMany({ where: { actif: true }, orderBy: { nom: "asc" }, select: { id: true, nom: true } }),
    aAccesSection(session, "fournisseurs"),
  ]);
  if (!piece) notFound();
  // Pour la fusion d'un doublon : les autres fiches, en version légère.
  const autresPieces = await prisma.piece.findMany({
    where: { id: { not: piece.id } },
    select: { id: true, nom: true, numero: true, qte: true, coutant: true, actif: true, estKit: true, fraction: true, autresNumeros: true, codeBarre: true, categorie: true, emplacement: true, qteMin: true },
    orderBy: { nom: "asc" },
  });

  // Ordre par défaut de la liste : par nom, les désactivées cachées
  // (sauf si on est sur l'une d'elles)
  const ordre = [piece, ...autresPieces].filter((p) => p.actif || !piece.actif).sort((a, b) => a.nom.localeCompare(b.nom)).map((p) => p.id);

  if (piece.estKit) {
    const coutHoraire = await prisma.parametre.findUnique({ where: { cle: "cout_horaire_mecanicien" } });
    // Pièces qu'on peut mettre dans le kit : actives, pas des kits — et
    // celles déjà dedans, même désactivées depuis
    const pieces = autresPieces.filter((p) => !p.estKit && (p.actif || piece.composantsKit.some((c) => c.pieceId === p.id)));
    return (
      <div>
        <EnTete nom={session.nom} role={session.role} />
        <KitDetailClient kit={piece} pieces={pieces} categories={categories.filter((c) => c.actif)} coutHoraireDefaut={Number(coutHoraire?.valeur || 95)} />
        <NavigationFiches cle="pieces" idCourant={piece.id} base="/secretaire/inventaire" voisinsParDefaut={voisinsFiche(ordre, piece.id)} />
      </div>
    );
  }

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <PieceDetailClient
        key={piece.id} piece={piece} detail={await apercuPiece(piece.id)} voisines={voisinesPiece(piece, autresPieces)} categories={categories} fournisseurs={fournisseurs}
        autresPieces={autresPieces.filter((p) => !p.estKit)} lienFournisseurs={lienFournisseurs} heure={new Date().toISOString()}
      />
      <NavigationFiches cle="pieces" idCourant={piece.id} base="/secretaire/inventaire" voisinsParDefaut={voisinsFiche(ordre, piece.id)} />
    </div>
  );
}
