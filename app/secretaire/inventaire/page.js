import { obtenirSession, estGerantOuDev, aAccesSection, estDeveloppeur } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { assurerPlanComptable, assurerCategoriesInventaire, calculerAlignementInventaire } from "@/lib/comptabilite";
import { CLE as CLE_SITES_PIECES, lireSites } from "@/lib/recherchePieces";
import { premierePiece } from "@/lib/inventaireVisuel";
import { apercuPiece, chargerInventaire, chargerKits } from "@/lib/tableauInventaire";
import { CLIENT } from "@/lib/client";
import EnTete from "../../components/EnTete";
import InventaireClient from "./InventaireClient";

// ?voir=<id> : la pièce à montrer ; ?scanner=1 et ?nouveau=1 : recherche rapide
export default async function GestionInventaire(props) {
  const { voir, scanner, nouveau } = await props.searchParams;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "inventaire"))) redirect("/mecanicien");

  await assurerPlanComptable();
  await assurerCategoriesInventaire();

  const moduleCompta = await prisma.parametre.findUnique({ where: { cle: "module_comptabilite" } });
  const alignement = moduleCompta?.valeur === "inactif" ? null : await calculerAlignementInventaire();

  const [{ pieces, mois }, kits, categories, comptesRevenu, fournisseurs, parametreSites, coutHoraire, lienFournisseurs] = await Promise.all([
    chargerInventaire(),
    chargerKits(),
    prisma.categorieInventaire.findMany({ orderBy: [{ actif: "desc" }, { nom: "asc" }] }),
    prisma.compte.findMany({ where: { type: "REVENU", actif: true }, orderBy: { numero: "asc" } }),
    prisma.fournisseur.findMany({ where: { actif: true }, orderBy: { nom: "asc" }, select: { id: true, nom: true } }),
    CLIENT.rechercheFournisseursInventaire ? prisma.parametre.findUnique({ where: { cle: CLE_SITES_PIECES } }) : null,
    prisma.parametre.findUnique({ where: { cle: "cout_horaire_mecanicien" } }),
    aAccesSection(session, "fournisseurs"),
  ]);
  const demandee = typeof voir === "string" ? await apercuPiece(voir) : null;
  const premiere = demandee ? null : premierePiece(pieces);

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <InventaireClient
        pieces={pieces} kits={kits} mois={mois} categories={categories} comptesRevenu={comptesRevenu} fournisseurs={fournisseurs} alignement={alignement}
        apercuInitial={demandee || (premiere && (await apercuPiece(premiere.id)))} demandee={!!demandee} lienFournisseurs={lienFournisseurs} coutHoraireDefaut={Number(coutHoraire?.valeur || 95)}
        peutGererCategories={estGerantOuDev(session)} peutImporter={estDeveloppeur(session)} scannerInitial={scanner === "1"} nouvelleInitiale={nouveau === "1"}
        sitesPieces={CLIENT.rechercheFournisseursInventaire ? lireSites(parametreSites?.valeur) : null} heure={new Date().toISOString()}
      />
    </div>
  );
}
