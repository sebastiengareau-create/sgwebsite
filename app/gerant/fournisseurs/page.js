import { obtenirSession, aAccesSection, estDeveloppeur } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { obtenirInfosEntreprise } from "@/lib/config";
import { momentQuebec } from "@/lib/immobilierVisuel";
import { dateAujourdhuiQuebec } from "@/lib/temps";
import { STATUTS_EN_ATTENTE } from "@/lib/commandesFournisseurs";
import EnTete from "../../components/EnTete";
import FournisseursClient from "./FournisseursClient";

export default async function GestionFournisseurs() {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "fournisseurs"))) redirect("/gerant");

  // En retard (échéance avant aujourd'hui — ancrées à midi UTC, comme
  // etatEcheance) et achats de l'année, pour l'en-tête et la liste
  const aujourdhui = dateAujourdhuiQuebec();
  const midi = new Date(`${aujourdhui}T12:00:00Z`);
  const debutAnnee = new Date(`${aujourdhui.slice(0, 4)}-01-01T00:00:00Z`);
  const [fournisseursBruts, impayees, retards, achats, commandes, entreprise] = await Promise.all([
    prisma.fournisseur.findMany({
      include: { _count: { select: { depenses: true } } },
      orderBy: { nom: "asc" },
    }),
    // Factures fournisseurs impayées — même source que la procédure de
    // fermeture (lib/checklistFermeture.js), pour l'affichage seulement
    prisma.depense.groupBy({ by: ["fournisseurId"], where: { statut: "IMPAYEE" }, _sum: { montant: true } }),
    prisma.depense.groupBy({ by: ["fournisseurId"], where: { statut: "IMPAYEE", dateEcheance: { lt: midi } }, _sum: { montant: true } }),
    prisma.depense.groupBy({ by: ["fournisseurId"], where: { dateFacture: { gte: debutAnnee } }, _sum: { montant: true } }),
    // Commandes envoyées, pas encore reçues : son camion en route
    prisma.commandeFournisseur.groupBy({ by: ["fournisseurId"], where: { statut: { in: STATUTS_EN_ATTENTE } }, _count: true }),
    obtenirInfosEntreprise(),
  ]);
  const par = (liste, f) => Object.fromEntries(liste.map((d) => [d.fournisseurId, f(d)]));
  const aPayerPar = par(impayees, (d) => d._sum.montant || 0);
  const retardPar = par(retards, (d) => d._sum.montant || 0);
  const achatsPar = par(achats, (d) => d._sum.montant || 0);
  const routePar = par(commandes, (d) => d._count || 0);
  const fournisseurs = fournisseursBruts.map((f) => ({
    ...f, aPayer: aPayerPar[f.id] || 0, enRetard: retardPar[f.id] || 0, achatsAnnee: achatsPar[f.id] || 0, enRoute: routePar[f.id] || 0,
  }));

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <FournisseursClient
        fournisseurs={fournisseurs} peutImporter={estDeveloppeur(session)} nomEntreprise={entreprise.nomEntreprise}
        visuel={{ ...momentQuebec(), prenom: (session.nom || "").trim().split(/\s+/)[0] || "" }}
      />
    </div>
  );
}
