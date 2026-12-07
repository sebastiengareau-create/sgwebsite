import { notFound } from "next/navigation";
import EnTete from "../../../components/EnTete";
import { prisma } from "@/lib/prisma";
import { chargerAssemblee } from "@/lib/assemblees";
import { courrielConfigure } from "@/lib/courrielDocuments";
import { exigerAccesCopro, simple } from "../../acces";
import AssembleeClient from "./AssembleeClient";

// Fiche d'une assemblée (lib/assemblees.js) : ordre du jour, convocation,
// registre des présences et votes, procès-verbal
export default async function AssembleeCopro(props) {
  const session = await exigerAccesCopro();
  const { id } = await props.params;
  const [c, batiments] = await Promise.all([
    chargerAssemblee(id),
    prisma.batimentCopro.findMany({ select: { id: true, nom: true }, orderBy: { nom: "asc" } }),
  ]);
  if (!c) notFound();
  const { points, ...a } = c.a;
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <AssembleeClient key={a.id} {...simple({ a, points, unites: c.unites, comptes: c.comptes, batiments })} courriel={courrielConfigure()} />
    </div>
  );
}
