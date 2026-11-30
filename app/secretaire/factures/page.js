import { obtenirSession, aAccesSection } from "@/lib/auth";
import { facturesDuQuotidien, moisAnciensFactures, totauxFactures } from "@/lib/listeFactures";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { obtenirInfosEntreprise } from "@/lib/config";
import { limitesMoisQuebec } from "@/lib/temps";
import { cleMoisQuebec } from "@/lib/regroupementDates";
import { momentQuebec } from "@/lib/immobilierVisuel";
import { assurerComptesTresorerie, obtenirComptesTresoreriePourSelection } from "@/lib/tresorerie";
import EnTete from "../../components/EnTete";
import OperationsTabs from "../../components/OperationsTabs";
import FacturationPeriodes from "../../components/FacturationPeriodes";
import FacturesClient from "./FacturesClient";

// Onglet Factures : en-tête illustré (l'échéancier des impayées,
// EcheancierFactures.js), choix Impayées / Payées / Annulées / Toutes
// (?vue=impayees|payees|annulees|toutes) et liste
export default async function ListeFactures(props) {
  const searchParams = await props.searchParams;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "operations"))) redirect("/mecanicien");

  // Factures du quotidien, plus le résumé des mois passés (leurs dossiers se
  // chargent à l'ouverture — voir lib/listeFactures.js) ; pour la caisse de
  // l'en-tête, les paiements inscrits sur les factures ce mois-ci (sans le
  // crédit client appliqué ni le coûtant d'un véhicule à vendre : aucun
  // argent n'entre)
  const [an, mois] = cleMoisQuebec(new Date()).split("-").map(Number);
  const { debut, fin } = limitesMoisQuebec(an, mois);
  const [factures, moisAnciens, totaux, encaisse, entreprise] = await Promise.all([
    facturesDuQuotidien(),
    moisAnciensFactures(),
    totauxFactures(),
    prisma.paiementFacture.aggregate({
      where: {
        datePaiement: { gte: debut, lte: fin },
        OR: [{ modePaiement: null }, { modePaiement: { notIn: ["CREDIT_CLIENT", "COUTANT_VEHICULE"] } }],
        facture: { statut: { not: "ANNULEE" } },
      },
      _sum: { montant: true },
    }),
    obtenirInfosEntreprise(),
  ]);
  await assurerComptesTresorerie();
  const comptesTresorerie = await obtenirComptesTresoreriePourSelection();

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <FacturesClient
        factures={factures} moisAnciens={moisAnciens} totaux={totaux} comptesTresorerie={comptesTresorerie}
        encaisse={encaisse._sum.montant || 0} nomEntreprise={entreprise.nomEntreprise}
        // En-tête illustré : ciel du moment au Québec, salutation par le prénom
        visuel={{ ...momentQuebec(), prenom: (session.nom || "").trim().split(/\s+/)[0] || "" }}
        vueInitiale={searchParams?.vue || "impayees"}
        entre={<><OperationsTabs bandeau={false} /><FacturationPeriodes /></>}
      />
    </div>
  );
}
