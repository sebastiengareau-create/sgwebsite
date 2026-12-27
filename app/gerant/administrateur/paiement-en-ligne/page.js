import { redirect } from "next/navigation";
import { obtenirSession, estAdministrateur } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sectionRetiree } from "@/lib/client";
import { paiementEnLigneActif, lirePourcentDepot, modeTestStripe } from "@/lib/paiementEnLigne";
import PageReglage from "../PageReglage";
import PaiementEnLigneSection from "./PaiementEnLigneSection";

// Administrateur → Paiement en ligne (Stripe) : mode, dépôt demandé et
// derniers paiements, avec ce qu'ils paient — développeur et
// super-administrateur seulement
export default async function ReglagesPaiementEnLigne() {
  const session = await obtenirSession();
  if (!session) redirect("/login");
  if (!(await estAdministrateur(session))) redirect("/gerant");

  const entete = { session, icone: "💳", titre: "Paiement en ligne (Stripe)", sousTitre: "Avis de Stripe, dépôt demandé et derniers paiements." };
  if (!(await paiementEnLigneActif())) {
    return <PageReglage {...entete} inactif="Le module Paiement en ligne est inactif : active-le dans Administrateur → Modules. Il exige les clés de Stripe dans Railway." />;
  }

  const recents = await prisma.paiementEnLigne.findMany({ orderBy: { creeLe: "desc" }, take: 15 });
  const ids = (cle) => ({ where: { id: { in: recents.map((p) => p[cle]).filter(Boolean) } }, select: { id: true, numero: true } });
  const [factures, soumissions, bons, unites, facturesAbo] = await Promise.all([
    prisma.facture.findMany(ids("factureId")),
    prisma.soumission.findMany(ids("soumissionId")),
    prisma.bonTravail.findMany(ids("bonId")),
    prisma.uniteCopro.findMany(ids("uniteCoproId")),
    prisma.factureAbonnement.findMany(ids("factureAboId")),
  ]);
  const numero = (liste, id) => liste.find((x) => x.id === id)?.numero || "?";
  const LIBELLES = {
    FACTURE: (p) => `Facture ${numero(factures, p.factureId)}`,
    DEPOT_SOUMISSION: (p) => `Dépôt — soumission ${numero(soumissions, p.soumissionId)}`,
    DEPOT_BON: (p) => `Dépôt — bon ${numero(bons, p.bonId)}`,
    COPRO_UNITE: (p) => `Charges communes — unité ${numero(unites, p.uniteCoproId)}`,
    IMMO_BAIL: () => "Loyer",
    ABO_FACTURE: (p) => `Facture ${numero(facturesAbo, p.factureAboId)}`,
  };

  return (
    <PageReglage {...entete}>
      <PaiementEnLigneSection
        atelier={!sectionRetiree("operations")}
        modeTest={modeTestStripe()}
        adresseAvis={`${(process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "")}/api/stripe/webhook`}
        pourcentInitial={await lirePourcentDepot()}
        paiements={recents.map((p) => ({ ...p, libelle: LIBELLES[p.type]?.(p) || "Paiement" }))}
      />
    </PageReglage>
  );
}
