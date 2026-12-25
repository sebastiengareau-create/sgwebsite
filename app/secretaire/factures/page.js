import { obtenirSession, aAccesSection } from "@/lib/auth";
import { apercuDeFacture, chiffresFactures, facturesDuQuotidien, moisAnciensFactures } from "@/lib/listeFactures";
import { ordonnerImpayees } from "@/lib/facturesVisuel";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { assurerComptesTresorerie, obtenirComptesTresoreriePourSelection } from "@/lib/tresorerie";
import EnTete from "../../components/EnTete";
import FacturesClient from "./FacturesClient";

// Onglet Factures : bandeau photo, chiffres du mois, liste (?vue=impayees |
// payees | annulees | toutes) à côté de l'aperçu de la facture choisie, et
// les douze derniers mois
export default async function ListeFactures(props) {
  const searchParams = await props.searchParams;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "operations"))) redirect("/mecanicien");

  // Factures du quotidien, plus le résumé des mois passés (leurs dossiers se
  // chargent à l'ouverture — voir lib/listeFactures.js)
  const [factures, moisAnciens, chiffres, bonsPrets] = await Promise.all([
    facturesDuQuotidien(),
    moisAnciensFactures(),
    chiffresFactures(),
    prisma.bonTravail.count({ where: { statut: { in: ["EN_ATTENTE", "EN_COURS"] }, pretLe: { not: null }, facture: { is: null } } }),
  ]);
  const vue = searchParams?.vue || "impayees";
  const premiere = vue === "impayees" ? ordonnerImpayees(factures)[0] : null;
  await assurerComptesTresorerie();
  const [comptesTresorerie, apercu] = await Promise.all([
    obtenirComptesTresoreriePourSelection(),
    premiere ? apercuDeFacture(premiere.id) : null,
  ]);

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <FacturesClient
        factures={factures} moisAnciens={moisAnciens} chiffres={chiffres} comptesTresorerie={comptesTresorerie}
        bonsPrets={bonsPrets} apercuInitial={apercu} vueInitiale={vue}
      />
    </div>
  );
}
