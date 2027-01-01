import { redirect, notFound } from "next/navigation";
import { obtenirSession, aAccesSection, estGerantOuDev } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dateQuebecStr, limitesMoisQuebec } from "@/lib/temps";
import { cleMois, etapesFermeture } from "@/lib/comptaVisuel";
import { calculerResumeFermeture } from "@/lib/rapportsComptables";
import { obtenirChecklist } from "@/lib/checklistFermeture";
import EnTete from "../../../../../components/EnTete";
import AssistantFermetureClient from "./AssistantFermetureClient";

export default async function AssistantFermeture(props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "comptabilite"))) redirect("/gerant");

  const annee = Number(params.annee);
  const mois = Number(params.mois);
  if (!annee || !mois || mois < 1 || mois > 12) notFound();

  const { debut, fin } = limitesMoisQuebec(annee, mois);

  const [periode, resume, checklist, comptes] = await Promise.all([
    prisma.periodeComptable.findUnique({ where: { annee_mois: { annee, mois } } }),
    calculerResumeFermeture({ debut, fin }),
    obtenirChecklist(annee, mois),
    // Les comptes à concilier : ceux qui ont des écritures, sans la caisse
    prisma.compteTresorerie.findMany({
      where: { actif: true, categorie: { not: "CAISSE" }, compte: { lignes: { some: {} } } },
      orderBy: { ordre: "asc" },
      select: { id: true, nom: true, rapprochements: { orderBy: { dateRapprochement: "desc" }, take: 1, select: { dateRapprochement: true } } },
    }),
  ]);

  const banques = comptes.map((c) => ({ id: c.id, nom: c.nom, derniere: c.rapprochements[0] ? dateQuebecStr(c.rapprochements[0].dateRapprochement) : null }));
  const statut = periode?.statut || "OUVERTE";

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <AssistantFermetureClient
        annee={annee}
        mois={mois}
        statut={statut}
        statutParNom={periode?.statutParNom || null}
        statutLe={periode?.statutLe || null}
        resume={resume}
        etapes={etapesFermeture({ checklist, banques, cle: cleMois(annee, mois) })}
        peutFermer={checklist.peutFermer}
        peutRouvrir={estGerantOuDev(session)}
      />
    </div>
  );
}
