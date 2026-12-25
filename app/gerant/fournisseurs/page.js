import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection, estDeveloppeur } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CLIENT } from "@/lib/client";
import { assurerPlanComptable } from "@/lib/comptabilite";
import { assurerComptesTresorerie, obtenirComptesTresoreriePourSelection } from "@/lib/tresorerie";
import { CLE as CLE_SITES_PIECES, lireSites } from "@/lib/recherchePieces";
import { chargerFournisseurs } from "@/lib/tableauFournisseurs";
import EnTete from "../../components/EnTete";
import FournisseursClient from "./FournisseursClient";

// Fournisseurs : le tableau de ce qu'il y a à faire chez chacun, à côté de
// l'aperçu de celui choisi. ?voir=<id> : celui à montrer. Sans accès à
// l'Inventaire (ou dans une déclinaison qui n'en a pas), il ne reste que les
// factures et les achats.
export default async function GestionFournisseurs(props) {
  const { voir } = (await props.searchParams) || {};
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "fournisseurs"))) redirect("/gerant");

  await assurerPlanComptable();
  await assurerComptesTresorerie();
  const stock = await aAccesSection(session, "inventaire");
  const chercher = stock && CLIENT.rechercheFournisseursInventaire;
  const [donnees, comptesTresorerie, parametreSites] = await Promise.all([
    chargerFournisseurs({ stock }), obtenirComptesTresoreriePourSelection(),
    chercher ? prisma.parametre.findUnique({ where: { cle: CLE_SITES_PIECES } }) : null,
  ]);

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <FournisseursClient
        key={typeof voir === "string" ? voir : ""} {...donnees} stock={stock} demande={typeof voir === "string" ? voir : null} comptesTresorerie={comptesTresorerie}
        sitesPieces={chercher ? lireSites(parametreSites?.valeur) : null} peutImporter={estDeveloppeur(session)} heure={new Date().toISOString()}
      />
    </div>
  );
}
