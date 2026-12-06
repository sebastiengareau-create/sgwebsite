import { prisma } from "@/lib/prisma";
import EnTete from "../../components/EnTete";
import { lienComptaCoproActif } from "@/lib/coproprieteCompta";
import { comptesDesUnites } from "@/lib/copropriete";
import { exigerAccesCopro, simple } from "../acces";
import FinancesClient from "./FinancesClient";

export default async function FinancesCopro(props) {
  const searchParams = await props.searchParams;
  const session = await exigerAccesCopro();
  const depuis = new Date();
  depuis.setMonth(depuis.getMonth() - 24);
  // Mois courant au Québec (« 2026-12 ») et début des 12 derniers mois
  const periode = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date()).slice(0, 7);
  const [a, m] = periode.split("-").map(Number);
  const debutHistorique = new Date(Date.UTC(a, m - 12, 1));
  const [budgets, unites, comptes, cotisations, paiements, batiments, duCeMois] = await Promise.all([
    prisma.budgetCopro.findMany({ orderBy: { annee: "desc" } }),
    prisma.uniteCopro.findMany({ select: { id: true, numero: true, quotePart: true, batimentId: true, batiment: { select: { nom: true } }, proprietes: { where: { dateFin: null }, select: { coproprietaire: { select: { id: true, nom: true, telephone: true } } } } } }),
    comptesDesUnites(),
    prisma.chargeCopro.groupBy({ by: ["periode", "type"], where: { periode: { not: null }, date: { gte: depuis } }, _sum: { montant: true }, _count: true }),
    // Paiements reçus des 12 derniers mois, mois courant compris
    prisma.paiementCopro.findMany({
      where: { date: { gte: debutHistorique } },
      select: { id: true, date: true, montant: true, mode: true, reference: true, note: true, unite: { select: { id: true, numero: true, batiment: { select: { nom: true } } } } },
      orderBy: [{ date: "desc" }, { creeLe: "desc" }], take: 3000,
    }),
    prisma.batimentCopro.findMany({ select: { id: true, nom: true }, orderBy: { nom: "asc" } }),
    // Ce qui est facturé à chaque unité pour le mois courant (cotisation, stationnement…)
    prisma.chargeCopro.groupBy({ by: ["uniteId"], where: { periode }, _sum: { montant: true } }),
  ]);
  unites.sort((a, b) => (a.batiment?.nom || "").localeCompare(b.batiment?.nom || "", "fr") || a.numero.localeCompare(b.numero, "fr", { numeric: true }));
  const compta = await lienComptaCoproActif();
  const duMois = Object.fromEntries(duCeMois.map((c) => [c.uniteId, Math.round((c._sum.montant || 0) * 100) / 100]));
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <FinancesClient {...simple({ budgets, unites, comptes, cotisations, paiements, batiments, duMois, periode })} ongletInitial={searchParams?.onglet} compta={compta} courriel={Boolean(process.env.RESEND_API_KEY)} />
    </div>
  );
}
