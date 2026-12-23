import { rappelsFenetres } from "@/lib/memos";
import { prisma } from "@/lib/prisma";
import { comptesDesUnites } from "@/lib/copropriete";
import EnTete from "../../components/EnTete";
import { exigerAccesCopro, simple } from "../acces";
import BatimentsClient from "./BatimentsClient";
import { vueRueDisponible } from "@/lib/photoBatimentServeur";
import { momentQuebec } from "@/lib/immobilierVisuel";

// Bâtiments de la copropriété : photo, vue de la rue ou façade illustrée,
// renseignements, et lien vers le plan par étages de chacun.
export default async function BatimentsCopro() {
  const session = await exigerAccesCopro();
  const [unites, batiments, comptes, vueRue, demandes] = await Promise.all([
    prisma.uniteCopro.findMany({
      select: {
        id: true, numero: true, type: true, etage: true, batimentId: true,
        proprietes: { where: { dateFin: null }, select: { dateFin: true, coproprietaire: { select: { nom: true } } } },
      },
    }),
    prisma.batimentCopro.findMany({ include: { _count: { select: { unites: true } }, photo: { select: { ajouteeLe: true } } }, orderBy: { nom: "asc" } }),
    comptesDesUnites(),
    vueRueDisponible(),
    // État de chaque unité sur la façade illustrée des bâtiments
    prisma.demandeCopro.groupBy({ by: ["uniteId"], where: { statut: { in: ["NOUVELLE", "ACCEPTEE", "EN_COURS"] }, uniteId: { not: null } }, _count: true }),
  ]);
  const demandesDe = Object.fromEntries(demandes.map((d) => [d.uniteId, d._count]));
  const retards = Object.fromEntries(Object.entries(comptes).map(([id, c]) => [id, c.enRetard]));
  unites.sort((a, b) => a.numero.localeCompare(b.numero, "fr", { numeric: true }));

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <BatimentsClient {...simple({ unites, batiments, retards, vueRue, demandesDe, rappelsFen: await rappelsFenetres("COPRO", session) })} visuel={momentQuebec()} />
    </div>
  );
}
