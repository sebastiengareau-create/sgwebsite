import EnTete from "../../components/EnTete";
import { prisma } from "@/lib/prisma";
import { listeAssemblees } from "@/lib/assemblees";
import { exigerAccesCopro, simple } from "../acces";
import AssembleesClient from "./AssembleesClient";

// Copropriété → Assemblées (lib/assemblees.js) : les prochaines d'abord,
// puis les passées, et une nouvelle assemblée
export default async function AssembleesCopro() {
  const session = await exigerAccesCopro();
  const [assemblees, batiments, nbUnites] = await Promise.all([
    listeAssemblees(),
    prisma.batimentCopro.findMany({ select: { id: true, nom: true }, orderBy: { nom: "asc" } }),
    prisma.uniteCopro.count(),
  ]);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <AssembleesClient {...simple({ assemblees, batiments })} nbUnites={nbUnites} />
    </div>
  );
}
