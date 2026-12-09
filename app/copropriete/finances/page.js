import { prisma } from "@/lib/prisma";
import EnTete from "../../components/EnTete";
import { lienComptaCoproActif, statutsFactures, ORIGINE_TRAVAIL, ORIGINE_DEPENSE } from "@/lib/coproprieteCompta";
import { filtreCoutsTravaux, dateCoutTravail } from "@/lib/coproprieteCalculs";
import { comptesDesUnites } from "@/lib/copropriete";
import { exigerAccesCopro, simple } from "../acces";
import FinancesClient from "./FinancesClient";
import { declarationsGestion, lireReglagesInterac } from "@/lib/interac";
import { prelevementsGestion, lireReglagesPrelevement } from "@/lib/prelevements";

export default async function FinancesCopro(props) {
  const searchParams = await props.searchParams;
  const session = await exigerAccesCopro();
  const depuis = new Date();
  depuis.setMonth(depuis.getMonth() - 24);
  // Mois courant au Québec (« 2026-12 ») et début des 12 derniers mois
  const periode = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date()).slice(0, 7);
  const [a, m] = periode.split("-").map(Number);
  const debutHistorique = new Date(Date.UTC(a, m - 12, 1));
  // Dépenses et factures des bons de travail des derniers exercices (onglet Dépenses)
  const depuisDepenses = new Date(Date.UTC(a - 7, 0, 1));
  const [budgets, unites, comptes, cotisations, paiements, batiments, duCeMois, depenses, travauxFactures, mouvementsFonds, cotisationsFonds] = await Promise.all([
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
    prisma.depenseCopro.findMany({ where: { date: { gte: depuisDepenses } }, orderBy: { date: "desc" } }),
    prisma.travailCopro.findMany({
      where: filtreCoutsTravaux({ gte: depuisDepenses }),
      select: { id: true, numero: true, titre: true, statut: true, categorie: true, poste: true, fondsPrevoyance: true, coutReel: true, numeroFacture: true, dateFacture: true, dateFin: true, creeLe: true, batimentId: true, unite: { select: { batimentId: true } }, fournisseur: { select: { nom: true } } },
    }),
    // Fonds de prévoyance (onglet Prévoyance) : mouvements inscrits et
    // cotisations facturées, additionnées par unité et par mois
    prisma.mouvementFondsCopro.findMany({ orderBy: { date: "desc" } }),
    prisma.chargeCopro.groupBy({ by: ["uniteId", "periode"], where: { type: "COTISATION", periode: { not: null } }, _sum: { montant: true } }),
  ]);
  // Dernier avis de retard de chaque unité (rangé dans ses documents,
  // lib/coproprieteDocuments.js) : « avis envoyé le … » aux comptes à recevoir
  const avis = await prisma.documentCopro.groupBy({ by: ["uniteId"], where: { uniteId: { not: null }, titre: { startsWith: "Avis de retard" } }, _max: { date: true } });
  const derniersAvis = Object.fromEntries(avis.map((x) => [x.uniteId, x._max.date]));
  // Virements Interac déclarés au portail, à confirmer (lib/interac.js)
  // et prélèvements bancaires (lib/prelevements.js)
  const [interac, reglagesInterac, prelevements, reglagesPrelevement] = await Promise.all([declarationsGestion("COPRO"), lireReglagesInterac("COPRO"), prelevementsGestion("COPRO"), lireReglagesPrelevement("COPRO")]);
  // Cotisations par bâtiment et par mois (le bâtiment de chaque unité)
  const batimentDe = Object.fromEntries(unites.map((u) => [u.id, u.batimentId || null]));
  const parCle = {};
  for (const c of cotisationsFonds) {
    const cle = `${batimentDe[c.uniteId] || ""}|${c.periode}`;
    parCle[cle] = (parCle[cle] || 0) + (c._sum.montant || 0);
  }
  const cotisationsMois = Object.entries(parCle).map(([cle, montant]) => {
    const [b, p] = cle.split("|");
    return { batimentId: b || null, periode: p, montant: Math.round(montant * 100) / 100 };
  });
  // Bâtiment du bon : le sien, sinon celui de son unité
  const travaux = travauxFactures.map(({ unite, fournisseur, ...t }) => ({ ...t, batimentId: t.batimentId || unite?.batimentId || null, fournisseur: fournisseur?.nom || null, date: dateCoutTravail(t) }));
  unites.sort((a, b) => (a.batiment?.nom || "").localeCompare(b.batiment?.nom || "", "fr") || a.numero.localeCompare(b.numero, "fr", { numeric: true }));
  const compta = await lienComptaCoproActif();
  // Reliée à la comptabilité : fournisseurs et état des factures aux comptes à payer
  const [fournisseurs, statuts, statutsTravaux] = compta
    ? await Promise.all([
      prisma.fournisseur.findMany({ where: { actif: true }, select: { id: true, nom: true }, orderBy: { nom: "asc" } }),
      statutsFactures(ORIGINE_DEPENSE, depenses.map((d) => d.id)),
      statutsFactures(ORIGINE_TRAVAIL, travaux.map((t) => t.id)),
    ])
    : [null, {}, {}];
  const duMois = Object.fromEntries(duCeMois.map((c) => [c.uniteId, Math.round((c._sum.montant || 0) * 100) / 100]));
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <FinancesClient {...simple({ budgets, unites, comptes, cotisations, paiements, batiments, duMois, periode, depenses, travaux, fournisseurs, statuts, statutsTravaux, mouvementsFonds, cotisationsMois, derniersAvis, interac, prelevements })} interacActif={reglagesInterac.actif} prelevementActif={reglagesPrelevement.actif} ongletInitial={searchParams?.onglet} compta={compta} courriel={Boolean(process.env.RESEND_API_KEY)} />
    </div>
  );
}
