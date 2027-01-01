import { redirect } from "next/navigation";
import { obtenirSession, estAdministrateur } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sectionRetiree } from "@/lib/client";
import { paiementEnLigneActif, lirePourcentDepot, modeTestStripe } from "@/lib/paiementEnLigne";
import EnTete from "../../../components/EnTete";
import { limitesMoisQuebec, dateAujourdhuiQuebec } from "@/lib/temps";
import ModuleInactif from "../ModuleInactif";
import PaiementEnLigneSection from "./PaiementEnLigneSection";

// Administrateur → Paiement en ligne (Stripe) : mode, dépôt demandé et derniers
// paiements, avec ce qu'ils paient — développeur et super-administrateur seulement
export default async function ReglagesPaiementEnLigne() {
  const session = await obtenirSession();
  if (!session) redirect("/login");
  if (!(await estAdministrateur(session))) redirect("/gerant");

  if (!(await paiementEnLigneActif())) return <ModuleInactif session={session} titre="Paiement en ligne" adresse="/gerant/administrateur/paiement-en-ligne" phrase="Le module est inactif. Active-le dans Modules ; il exige les clés de Stripe dans Railway." />;

  const { debut, fin } = limitesMoisQuebec(...dateAujourdhuiQuebec().split("-").map(Number).slice(0, 2));
  const [recents, mois, aTraiter, pourcent] = await Promise.all([
    prisma.paiementEnLigne.findMany({ orderBy: { creeLe: "desc" }, take: 30 }),
    prisma.paiementEnLigne.aggregate({ where: { statut: "PAYE", payeLe: { gte: debut, lte: fin } }, _sum: { montant: true, fraisStripe: true }, _count: true }),
    prisma.paiementEnLigne.count({ where: { statut: "A_TRAITER" } }),
    lirePourcentDepot(),
  ]);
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
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <PaiementEnLigneSection
        atelier={!sectionRetiree("operations")} modeTest={modeTestStripe()}
        adresseAvis={`${(process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "")}/api/stripe/webhook`}
        depot={pourcent} aTraiter={aTraiter} mois={{ n: mois._count, total: mois._sum.montant || 0, frais: mois._sum.fraisStripe || 0 }}
        paiements={recents.map((p) => ({ ...p, libelle: LIBELLES[p.type]?.(p) || "Paiement" }))}
      />
    </div>
  );
}
