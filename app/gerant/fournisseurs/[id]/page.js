import { notFound, redirect } from "next/navigation";
import { aAccesSection, obtenirSession } from "@/lib/auth";
import { achatsParAnnee, genresFournisseurs } from "@/lib/fournisseurVisuel";
import { voisinsFiche } from "@/lib/navigationFiches";
import { prisma } from "@/lib/prisma";
import { chargerFournisseurs } from "@/lib/tableauFournisseurs";
import { assurerComptesTresorerie, obtenirComptesTresoreriePourSelection } from "@/lib/tresorerie";
import EnTete from "../../../components/EnTete";
import NavigationFiches from "../../../components/NavigationFiches";
import FournisseurDetailClient from "./FournisseurDetailClient";

const FACTURES = 40; // les plus récentes, une à une ; les totaux par année les comptent toutes

export default async function FicheFournisseur(props) {
  const { id } = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "fournisseurs"))) redirect("/gerant");

  await assurerComptesTresorerie();
  const stock = await aAccesSection(session, "inventaire");
  const siennes = { fournisseurId: id };
  const [{ fournisseurs, mois }, comptesTresorerie, factures, toutes, nbArticles, imports] = await Promise.all([
    chargerFournisseurs({ stock }), obtenirComptesTresoreriePourSelection(),
    prisma.depense.findMany({ where: siennes, orderBy: { dateFacture: "desc" }, take: FACTURES, select: { id: true, description: true, montant: true, statut: true, dateFacture: true, dateEcheance: true, datePaiement: true } }),
    prisma.depense.findMany({ where: siennes, select: { dateFacture: true, montant: true } }),
    // Sa liste de prix (lib/catalogueFournisseur.js) et ses derniers imports
    prisma.articleCatalogue.count({ where: siennes }), prisma.importCatalogue.findMany({ where: siennes, orderBy: { creeLe: "desc" }, take: 5 }),
  ]);
  const fournisseur = fournisseurs.find((f) => f.id === id);
  if (!fournisseur) notFound();
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <FournisseurDetailClient
        key={id} fournisseur={fournisseur} factures={factures} parAnnee={achatsParAnnee(toutes)} listePrix={{ nbArticles, imports }} mois={mois} stock={stock} comptesTresorerie={comptesTresorerie}
        genre={[...genresFournisseurs(fournisseurs.filter((f) => f.actif)), ...genresFournisseurs(fournisseurs)].find((g) => g.cle === fournisseur.genre)} achats={fournisseurs.reduce((s, f) => s + f.annee, 0)} heure={new Date().toISOString()}
      />
      <NavigationFiches cle="fournisseurs" idCourant={id} base="/gerant/fournisseurs" voisinsParDefaut={voisinsFiche(fournisseurs.map((f) => f.id), id)} />
    </div>
  );
}
