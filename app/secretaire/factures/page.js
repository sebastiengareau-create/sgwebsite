import { obtenirSession, aAccesSection } from "@/lib/auth";
import { facturesDuQuotidien, moisAnciensFactures } from "@/lib/listeFactures";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { limitesMoisQuebec } from "@/lib/temps";
import { cleMoisQuebec } from "@/lib/regroupementDates";
import { momentQuebec } from "@/lib/immobilierVisuel";
import { assurerComptesTresorerie, obtenirComptesTresoreriePourSelection } from "@/lib/tresorerie";
import EnTete from "../../components/EnTete";
import OperationsTabs from "../../components/OperationsTabs";
import FacturationPeriodes from "../../components/FacturationPeriodes";
import FacturesClient from "./FacturesClient";

// Onglet Factures : bandeau mince avec la facturation du jour, de la semaine
// et du mois, choix Impayées / Payées / Annulées / Toutes
// (?vue=impayees|payees|annulees|toutes), échéancier des impayées et liste
export default async function ListeFactures(props) {
  const searchParams = await props.searchParams;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "operations"))) redirect("/mecanicien");

  // Factures du quotidien, plus le résumé des mois passés (leurs dossiers se
  // chargent à l'ouverture — voir lib/listeFactures.js) ; pour la phrase
  // de l'en-tête, les paiements inscrits sur les factures ce mois-ci (sans le
  // crédit client appliqué ni le coûtant d'un véhicule à vendre : aucun
  // argent n'entre)
  const [an, mois] = cleMoisQuebec(new Date()).split("-").map(Number);
  const { debut, fin } = limitesMoisQuebec(an, mois);
  const [factures, moisAnciens, encaisse] = await Promise.all([
    facturesDuQuotidien(),
    moisAnciensFactures(),
    prisma.paiementFacture.aggregate({
      where: {
        datePaiement: { gte: debut, lte: fin },
        OR: [{ modePaiement: null }, { modePaiement: { notIn: ["CREDIT_CLIENT", "COUTANT_VEHICULE"] } }],
        facture: { statut: { not: "ANNULEE" } },
      },
      _sum: { montant: true },
    }),
  ]);
  await assurerComptesTresorerie();
  const comptesTresorerie = await obtenirComptesTresoreriePourSelection();

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <FacturesClient
        factures={factures} moisAnciens={moisAnciens} comptesTresorerie={comptesTresorerie}
        encaisse={encaisse._sum.montant || 0}
        visuel={momentQuebec()} // ciel du moment au Québec
        vueInitiale={searchParams?.vue || "impayees"}
        onglets={<OperationsTabs bandeau={false} />}
        facturation={<FacturationPeriodes bandeau />}
      />
    </div>
  );
}
