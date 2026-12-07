import { prisma } from "@/lib/prisma";
import { plusieursBatiments } from "@/lib/copropriete";
import EnTete from "../../components/EnTete";
import { exigerAccesCopro, simple } from "../acces";
import CoproprietairesClient from "./CoproprietairesClient";

export default async function CoproprietairesCopro() {
  const session = await exigerAccesCopro();
  const [coproprietaires, plusieurs] = await Promise.all([
    prisma.coproprietaireCopro.findMany({
      select: {
        id: true, nom: true, courriel: true, telephone: true, jetonPortail: true, mobiliteReduite: true, clesMagnetiques: true,
        _count: { select: { proprietes: true } }, // anciennes comprises : ancien copropriétaire ou pas encore relié
        proprietes: { where: { dateFin: null }, select: { partDetenue: true, unite: { select: { id: true, numero: true, quotePart: true, batimentId: true, batiment: { select: { nom: true } } } } } },
      },
      orderBy: { nom: "asc" },
    }),
    plusieursBatiments(),
  ]);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <CoproprietairesClient coproprietaires={simple(coproprietaires.map(({ jetonPortail, ...c }) => ({ ...c, portail: Boolean(jetonPortail) })))} plusieurs={plusieurs} />
    </div>
  );
}
