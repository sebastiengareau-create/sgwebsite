import { prisma } from "@/lib/prisma";
import EnTete from "../components/EnTete";
import { aujourdhuiQuebec, dateMidi, resume, periodeDue, revenuMensuel, arrondi } from "@/lib/abonnementsCalculs";
import { lireReglagesAboAuto, dernierResultatAboAuto } from "@/lib/abonnementsAuto";
import { lireReglagesAbo } from "@/lib/abonnements";
import { exigerAccesAbo, simple } from "./acces";
import TableauBordClient from "./TableauBordClient";
import { lireReglagesInterac, declarationsGestion } from "@/lib/interac";
import { parcOffert, lireParc } from "@/lib/parcInstallations";
import { alertesInstallation } from "@/lib/parcCalculs";

// Tableau de bord des abonnements : chiffres, à faire, abonnements
export default async function TableauBordAbonnements() {
  const session = await exigerAccesAbo();
  const aujourdhui = aujourdhuiQuebec();
  const debutMois = dateMidi(`${aujourdhui.slice(0, 7)}-01`);
  const [abonnements, factures, encaisse, auto, dernierAuto, reglages] = await Promise.all([
    prisma.abonnement.findMany({
      include: {
        client: { select: { id: true, nom: true, courriel: true } },
        lignes: { orderBy: { ordre: "asc" } },
        ententes: { select: { statut: true }, orderBy: { creeLe: "desc" } },
      },
      orderBy: [{ statut: "asc" }, { client: { nom: "asc" } }],
    }),
    prisma.factureAbonnement.findMany({
      where: { OR: [{ statut: "IMPAYEE" }, { dateEmission: { gte: debutMois } }] },
      include: { client: { select: { id: true, nom: true } } },
      orderBy: { dateEcheance: "asc" },
    }),
    prisma.paiementAbonnement.aggregate({ where: { date: { gte: debutMois }, facture: { statut: { not: "ANNULEE" } } }, _sum: { montant: true } }),
    lireReglagesAboAuto(),
    dernierResultatAboAuto(),
    lireReglagesAbo(),
  ]);
  const [interacReglages, interacDonnees, installations] = await Promise.all([lireReglagesInterac("ABO"), declarationsGestion("ABO"), parcOffert() ? lireParc() : null]);
  // Parc des installations : les alertes graves, dans « À faire »
  const maintenant = new Date();
  const alertesParc = installations ? installations.flatMap((i) => alertesInstallation(i, maintenant)).filter((a) => a.niveau === "danger").map((a) => a.texte) : [];
  const chiffres = { ...resume(abonnements, factures, aujourdhui), encaisseMois: arrondi(encaisse._sum.montant || 0) };
  const dus = abonnements.filter((a) => periodeDue(a, aujourdhui)).map((a) => a.id);
  const pasEnvoyees = factures.filter((f) => f.statut === "IMPAYEE" && !f.envoyeeLe).length;
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <TableauBordClient
        {...simple({ abonnements: abonnements.map((a) => ({ ...a, revenuMensuel: revenuMensuel(a) })), factures: factures.filter((f) => f.statut === "IMPAYEE"), chiffres, dus, pasEnvoyees, auto, dernierAuto, aujourdhui, taxes: reglages.taxes, modalites: Boolean(reglages.modalites), interac: { actif: interacReglages.actif, donnees: interacDonnees }, alertesParc })}
      />
    </div>
  );
}
