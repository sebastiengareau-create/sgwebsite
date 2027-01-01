import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sourceEcriture, texteEcriture } from "@/lib/comptaVisuel";
import { dateAujourdhuiQuebec, dateQuebecStr } from "@/lib/temps";
import EnTete from "../../../components/EnTete";
import JournalClient from "./JournalClient";

export default async function Journal() {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "comptabilite"))) redirect("/gerant");

  const ecritures = await prisma.ecritureComptable.findMany({
    include: { lignes: { include: { compte: true } } },
    orderBy: { date: "desc" },
  });

  const lignes = ecritures.map((e) => {
    const debit = e.lignes.reduce((s, l) => s + l.debit, 0), credit = e.lignes.reduce((s, l) => s + l.credit, 0), source = sourceEcriture(e.source);
    return {
      id: e.id, numero: e.numero, date: e.date, mois: dateQuebecStr(e.date).slice(0, 7), description: texteEcriture(e.description), reference: e.reference, source: e.source, creePar: e.creePar, creeLe: e.creeLe,
      main: source.main, nomSource: source.nom, total: Math.max(debit, credit), ecart: Math.abs(debit - credit) > 0.02,
      lignes: e.lignes.map((l) => ({ id: l.id, compteId: l.compteId, numero: l.compte.numero, nom: l.compte.nom, debit: l.debit, credit: l.credit })),
    };
  });

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <JournalClient ecritures={lignes} mois={dateAujourdhuiQuebec().slice(0, 7)} estDev={session.role === "DEVELOPPEUR"} />
    </div>
  );
}
