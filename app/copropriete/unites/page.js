import { redirect } from "next/navigation";
import { rappelsFenetres } from "@/lib/memos";
import { prisma } from "@/lib/prisma";
import { comptesDesUnites } from "@/lib/copropriete";
import EnTete from "../../components/EnTete";
import { exigerAccesCopro, simple } from "../acces";
import UnitesClient from "./UnitesClient";

export default async function UnitesCopro(props) {
  const searchParams = await props.searchParams;
  // Les bâtiments ont leur page à eux (ancien onglet de cette page)
  if (searchParams?.onglet === "BATIMENTS") redirect("/copropriete/batiments");
  const session = await exigerAccesCopro();
  const [unites, batiments, espaces, comptes, demandes] = await Promise.all([
    prisma.uniteCopro.findMany({
      include: {
        batiment: { select: { nom: true } },
        proprietes: { where: { dateFin: null }, include: { coproprietaire: { select: { id: true, nom: true, clesMagnetiques: true, mobiliteReduite: true } } } },
        occupants: { where: { dateFin: null }, select: { type: true, nom: true, clesMagnetiques: true, mobiliteReduite: true } },
        _count: { select: { espaces: true } },
      },
    }),
    prisma.batimentCopro.findMany({ include: { _count: { select: { unites: true } }, photo: { select: { ajouteeLe: true } } }, orderBy: { nom: "asc" } }),
    prisma.espaceCopro.findMany({ include: { unite: { select: { id: true, numero: true, batiment: { select: { nom: true } } } }, batiment: { select: { nom: true } } }, orderBy: [{ type: "asc" }, { numero: "asc" }] }),
    // Solde et retard de chaque unité, comme Charges → Comptes à recevoir
    comptesDesUnites(),
    // Demandes ouvertes de chaque unité (état sur le plan par étages)
    prisma.demandeCopro.groupBy({ by: ["uniteId"], where: { statut: { in: ["NOUVELLE", "ACCEPTEE", "EN_COURS"] }, uniteId: { not: null } }, _count: true }),
  ]);
  const demandesDe = Object.fromEntries(demandes.map((d) => [d.uniteId, d._count]));
  const soldes = Object.fromEntries(Object.entries(comptes).map(([id, c]) => [id, c.solde]));
  const retards = Object.fromEntries(Object.entries(comptes).map(([id, c]) => [id, c.enRetard]));
  // Tri naturel : 101, 102, 201… avant 1001
  unites.sort((a, b) => a.numero.localeCompare(b.numero, "fr", { numeric: true }));
  espaces.sort((a, b) => a.type.localeCompare(b.type) || a.numero.localeCompare(b.numero, "fr", { numeric: true }));

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <UnitesClient {...simple({ unites, batiments, espaces, soldes, retards, demandesDe, rappelsFen: await rappelsFenetres("COPRO", session) })} ongletInitial={searchParams?.onglet} />
    </div>
  );
}
