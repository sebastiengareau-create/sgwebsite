import { redirect, notFound } from "next/navigation";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assurerCategoriesDepense, CODE_CATEGORIE_INVENTAIRE } from "@/lib/comptabilite";
import { obtenirComptesTresoreriePourSelection } from "@/lib/tresorerie";
import { apercuDepense } from "@/lib/tableauDepenses";
import { dateAujourdhuiQuebec, limitesJourQuebec } from "@/lib/temps";
import EnTete from "../../../../components/EnTete";
import DepenseDetailClient from "./DepenseDetailClient";

const RANGEE = { id: true, description: true, montant: true, dateFacture: true, dateEcheance: true, datePaiement: true, statut: true };

// Fiche d'une facture fournisseur (compte à payer) — ouverte en touchant
// une facture dans Comptes à payer, la fiche fournisseur ou le rapport.
export default async function FicheDepense(props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "fournisseurs"))) redirect("/gerant");

  const depense = await apercuDepense(params.id);
  if (!depense) notFound();

  await assurerCategoriesDepense();

  const [fournisseurs, categoriesBrutes, parametres, comptesTresorerie, impayees, payees, achats] = await Promise.all([
    prisma.fournisseur.findMany({ where: { OR: [{ actif: true }, { id: depense.fournisseurId }] }, orderBy: { nom: "asc" } }),
    // Classés par numéro de poste (compte), puis par nom
    prisma.categorieDepense.findMany({ where: { actif: true }, orderBy: [{ compteDepenseNumero: "asc" }, { nom: "asc" }] }),
    prisma.parametre.findMany({ where: { cle: { in: ["tps_taux", "tvq_taux"] } } }),
    obtenirComptesTresoreriePourSelection(),
    prisma.depense.findMany({
      where: { fournisseurId: depense.fournisseurId, statut: "IMPAYEE", id: { not: depense.id } },
      select: RANGEE, orderBy: { dateFacture: "asc" },
    }),
    prisma.depense.findMany({ where: { fournisseurId: depense.fournisseurId, statut: { not: "IMPAYEE" }, id: { not: depense.id } }, select: RANGEE, orderBy: { dateFacture: "desc" }, take: 6 }),
    prisma.depense.aggregate({ where: { fournisseurId: depense.fournisseurId, dateFacture: { gte: limitesJourQuebec(`${dateAujourdhuiQuebec().slice(0, 4)}-01-01`).debut } }, _sum: { montant: true }, _count: true }),
  ]);
  const dict = Object.fromEntries(parametres.map((p) => [p.cle, p.valeur]));
  const categories = categoriesBrutes.filter((c) => c.code !== CODE_CATEGORIE_INVENTAIRE);

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <DepenseDetailClient
        key={depense.id} depense={depense} impayees={impayees} payees={payees} achats={{ total: achats._sum.montant || 0, nombre: achats._count }} comptesTresorerie={comptesTresorerie} heure={new Date().toISOString()}
        formulaires={{ fournisseurs, categories, tpsTaux: Number(dict.tps_taux || 5), tvqTaux: Number(dict.tvq_taux || 9.975) }}
      />
    </div>
  );
}
