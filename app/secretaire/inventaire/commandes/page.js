import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { CLIENT } from "@/lib/client";
import { VUES_COMMANDES } from "@/lib/commandesVisuel";
import { prisma } from "@/lib/prisma";
import { CLE as CLE_SITES_PIECES, lireSites } from "@/lib/recherchePieces";
import { chargerCommandes } from "@/lib/tableauCommandes";
import EnTete from "../../../components/EnTete";
import CommandesClient from "./CommandesClient";

// Commandes de pièces : le tableau de ce qui est à commander, à envoyer, en
// route et reçu, à côté de l'aperçu de ce qui est choisi. ?vue= et ?etat= : le
// choix de la liste ; ?fournisseur=<id> : une nouvelle commande chez lui.
export default async function CommandesFournisseurs(props) {
  const { vue, etat, fournisseur } = (await props.searchParams) || {};
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "inventaire"))) redirect("/mecanicien");

  const chercher = CLIENT.rechercheFournisseursInventaire;
  const [donnees, voirFournisseurs, voirBons, parametreSites] = await Promise.all([
    chargerCommandes(), aAccesSection(session, "fournisseurs"), aAccesSection(session, "operations"),
    chercher ? prisma.parametre.findUnique({ where: { cle: CLE_SITES_PIECES } }) : null,
  ]);
  const choisi = typeof fournisseur === "string" ? fournisseur : "";

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <CommandesClient
        key={choisi} {...donnees} fournisseurInitial={choisi} voirFournisseurs={voirFournisseurs} voirBons={voirBons}
        choixInitial={VUES_COMMANDES[vue] ? { vue, etat: typeof etat === "string" ? etat : "" } : null}
        sitesPieces={chercher ? lireSites(parametreSites?.valeur) : null} heure={new Date().toISOString()}
      />
    </div>
  );
}
