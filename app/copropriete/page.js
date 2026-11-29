import { rappelsDus, rappelsFenetres } from "@/lib/memos";
import { prisma } from "@/lib/prisma";
import EnTete from "../components/EnTete";
import { momentQuebec } from "@/lib/immobilierVisuel";
import { vueRueDisponible } from "@/lib/photoBatimentServeur";
import { exigerAccesCopro, simple } from "./acces";
import TableauBordClient from "./TableauBordClient";

export default async function TableauBordCopro() {
  const session = await exigerAccesCopro();
  // Mois en cours (heure du Québec) : cotisations du mois et paiements reçus
  const periode = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date()).slice(0, 7);
  const [a, m] = periode.split("-").map(Number);
  const [unites, nbCoproprietaires, demandes, travaux, entretiens, budgets, documents, sommeCharges, sommePaiements, batiments, chargesDuMois, paiementsDuMois, vueRue] = await Promise.all([
    prisma.uniteCopro.findMany({ select: { id: true, numero: true, type: true, quotePart: true, etage: true, batimentId: true, proprietes: { where: { dateFin: null }, select: { id: true, coproprietaire: { select: { nom: true } } } } } }),
    prisma.coproprietaireCopro.count(),
    prisma.demandeCopro.findMany({
      where: { statut: { in: ["NOUVELLE", "ACCEPTEE", "EN_COURS"] } },
      select: { id: true, numero: true, titre: true, priorite: true, statut: true, creeLe: true, source: true, uniteId: true, unite: { select: { numero: true } }, emplacement: true },
      orderBy: { creeLe: "desc" },
    }),
    prisma.travailCopro.findMany({
      where: { statut: { in: ["A_PLANIFIER", "PLANIFIE", "EN_COURS"] } },
      select: { id: true, numero: true, titre: true, priorite: true, statut: true, datePrevue: true, coutEstime: true, fournisseur: { select: { nom: true } } },
      orderBy: [{ datePrevue: "asc" }, { creeLe: "asc" }],
    }),
    prisma.entretienCopro.findMany({ where: { actif: true }, select: { id: true, titre: true, type: true, prochaineDate: true, obligatoire: true }, orderBy: { prochaineDate: "asc" } }),
    prisma.budgetCopro.findMany({ orderBy: { annee: "desc" } }),
    prisma.documentCopro.findMany({ select: { id: true, titre: true, categorie: true, date: true, creeLe: true }, orderBy: { creeLe: "desc" }, take: 5 }),
    prisma.chargeCopro.groupBy({ by: ["uniteId"], _sum: { montant: true } }),
    prisma.paiementCopro.groupBy({ by: ["uniteId"], _sum: { montant: true } }),
    prisma.batimentCopro.findMany({ select: { id: true, nom: true, adresse: true, nbEtages: true, photo: { select: { ajouteeLe: true } } }, orderBy: { nom: "asc" } }),
    prisma.chargeCopro.groupBy({ by: ["uniteId"], where: { periode }, _sum: { montant: true } }),
    prisma.paiementCopro.aggregate({ where: { date: { gte: new Date(Date.UTC(a, m - 1, 1)), lt: new Date(Date.UTC(a, m, 1)) } }, _sum: { montant: true } }),
    vueRueDisponible(),
  ]);
  const [rappelsMemos, rappelsFen] = await Promise.all([rappelsDus("COPRO", session), rappelsFenetres("COPRO", session)]);
  const duCeMois = Object.fromEntries(chargesDuMois.map((c) => [c.uniteId, c._sum.montant || 0]));
  const paye = Object.fromEntries(sommePaiements.map((p) => [p.uniteId, p._sum.montant || 0]));
  const soldes = sommeCharges.map((c) => ({ uniteId: c.uniteId, solde: Math.round(((c._sum.montant || 0) - (paye[c.uniteId] || 0)) * 100) / 100 }));

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <TableauBordClient
        {...simple({ unites, nbCoproprietaires, demandes, travaux, entretiens, budgets, documents, soldes, batiments, duCeMois, periode, vueRue, rappelsMemos, rappelsFen })}
        percuCeMois={paiementsDuMois._sum.montant || 0}
        // Rue illustrée : ciel du moment au Québec, salutation par le prénom
        visuel={{ ...momentQuebec(), prenom: (session.nom || "").trim().split(/\s+/)[0] || "" }}
      />
    </div>
  );
}
