import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dateAujourdhuiQuebec } from "@/lib/temps";
import EnTete from "../../../components/EnTete";
import JournalPaieClient from "./JournalPaieClient";

const EMPLOYEUR = ["rrqEmployeur", "rrq2Employeur", "rqapEmployeur", "aeEmployeur", "fssEmployeur", "cntEmployeur", "cnesstEmployeur"];
const jour = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || "") ? v : null);

// Journal de paie : les paies versées d'une période (?debut=&fin=, sinon depuis
// le 1er janvier), par personne ou une à une
export default async function JournalPaie(props) {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "paie"))) redirect("/gerant");
  const { debut, fin } = (await props.searchParams) || {}, aujourdhui = dateAujourdhuiQuebec();
  const debutStr = jour(debut) || `${aujourdhui.slice(0, 4)}-01-01`, finStr = jour(fin) || aujourdhui;
  const paies = await prisma.paie.findMany({
    where: { periodeFin: { gte: new Date(`${debutStr}T00:00:00`), lte: new Date(`${finStr}T23:59:59`) }, statut: "VERSEE" },
    include: { employe: { select: { id: true, nom: true } } }, orderBy: { periodeFin: "desc" },
  });
  const lignes = paies.map((p) => ({
    id: p.id, employeId: p.employe.id, nom: p.employe.nom, debut: p.periodeDebut.toISOString(), fin: p.periodeFin.toISOString(), vacances: p.typePaie === "VACANCES",
    brut: p.salaireBrut, net: p.salaireNet, retenues: p.totalDeductions, accumulees: p.typePaie === "VACANCES" ? 0 : p.vacancesAccumulees, versees: p.typePaie === "VACANCES" ? p.salaireBrut : 0, employeur: EMPLOYEUR.reduce((s, c) => s + (p[c] || 0), 0),
  }));
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <JournalPaieClient key={`${debutStr} ${finStr}`} {...{ lignes, debutStr, finStr, aujourdhui }} />
    </div>
  );
}
