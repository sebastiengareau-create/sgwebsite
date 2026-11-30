import { obtenirSession, aAccesSection } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import EnTete from "../../../components/EnTete";
import FournisseurDetailClient from "./FournisseurDetailClient";
import { voisinsFiche } from "@/lib/navigationFiches";
import { dateAujourdhuiQuebec } from "@/lib/temps";
import NavigationFiches from "../../../components/NavigationFiches";
import { obtenirInfosEntreprise } from "@/lib/config";
import { momentQuebec } from "@/lib/immobilierVisuel";
import { STATUTS_EN_ATTENTE } from "@/lib/commandesFournisseurs";
import { achatsParAnnee } from "@/lib/fournisseurVisuel";

export default async function FicheFournisseur(props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "fournisseurs"))) redirect("/gerant");

  const fournisseur = await prisma.fournisseur.findUnique({
    where: { id: params.id },
    include: { depenses: { orderBy: { dateFacture: "desc" }, take: 20 } },
  });
  if (!fournisseur) notFound();

  const ordre = await prisma.fournisseur.findMany({ select: { id: true }, orderBy: { nom: "asc" } });

  // Solde calculé sur toutes les impayées, pas seulement les 20 affichées
  const impayees = await prisma.depense.aggregate({
    where: { fournisseurId: fournisseur.id, statut: "IMPAYEE" },
    _sum: { montant: true }, _count: true,
  });

  // En retard (échéance avant aujourd'hui, comme etatEcheance — les
  // échéances sont ancrées à midi UTC) et achats de l'année, sur toutes ses
  // factures
  const aujourdhui = dateAujourdhuiQuebec();
  const maintenant = new Date(`${aujourdhui}T12:00:00Z`);
  const debutAnnee = new Date(`${aujourdhui.slice(0, 4)}-01-01T00:00:00Z`);
  const [enRetard, achatsAnnee, toutes, enRoute, entreprise, nbArticles, imports] = await Promise.all([
    prisma.depense.aggregate({
      where: { fournisseurId: fournisseur.id, statut: "IMPAYEE", dateEcheance: { lt: maintenant } },
      _sum: { montant: true }, _count: true,
    }),
    prisma.depense.aggregate({
      where: { fournisseurId: fournisseur.id, dateFacture: { gte: debutAnnee } },
      _sum: { montant: true }, _count: true,
    }),
    // Historique par année : toutes ses factures (date et montant seulement)
    prisma.depense.findMany({ where: { fournisseurId: fournisseur.id }, select: { dateFacture: true, montant: true } }),
    // En-tête : son camion en route quand des commandes sont envoyées
    prisma.commandeFournisseur.count({ where: { fournisseurId: fournisseur.id, statut: { in: STATUTS_EN_ATTENTE } } }),
    obtenirInfosEntreprise(),
    // Sa liste de prix (lib/catalogueFournisseur.js) et ses derniers imports
    prisma.articleCatalogue.count({ where: { fournisseurId: fournisseur.id } }),
    prisma.importCatalogue.findMany({ where: { fournisseurId: fournisseur.id }, orderBy: { creeLe: "desc" }, take: 5 }),
  ]);

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <FournisseurDetailClient
        fournisseur={fournisseur} soldeDu={impayees._sum.montant || 0} nbImpayees={impayees._count}
        enRetard={enRetard._sum.montant || 0} nbEnRetard={enRetard._count}
        achatsAnnee={achatsAnnee._sum.montant || 0} nbAchatsAnnee={achatsAnnee._count}
        parAnnee={achatsParAnnee(toutes)} enRoute={enRoute} nomEntreprise={entreprise.nomEntreprise} visuel={momentQuebec()}
        listePrix={{ nbArticles, imports }}
      />
      <NavigationFiches cle="fournisseurs" idCourant={fournisseur.id} base="/gerant/fournisseurs" voisinsParDefaut={voisinsFiche(ordre.map((f) => f.id), fournisseur.id)} />
    </div>
  );
}
