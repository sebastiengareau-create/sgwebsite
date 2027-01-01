import { prisma } from "@/lib/prisma";
import EnTete from "../components/EnTete";
import { CLIENT } from "@/lib/client";
import { ajouterMois, aujourdhuiQuebec, dateMidi, resume } from "@/lib/abonnementsCalculs";
import { lireReglagesAboAuto, dernierResultatAboAuto } from "@/lib/abonnementsAuto";
import { courrielFacturation, lireReglagesAbo } from "@/lib/abonnements";
import { exigerAccesAbo, simple } from "./acces";
import TableauBordClient from "./TableauBordClient";
import { lireReglagesInterac, declarationsGestion } from "@/lib/interac";
import { parcOffert, lireParc } from "@/lib/parcInstallations";
import { alertesInstallation } from "@/lib/parcCalculs";

// Tableau de bord des abonnements : chiffres, à faire, abonnements
export default async function TableauBordAbonnements() {
  const session = await exigerAccesAbo();
  const aujourdhui = aujourdhuiQuebec();
  const debutMois = `${aujourdhui.slice(0, 7)}-01`;
  const [abonnements, factures, paiements, auto, dernierAuto, reglages] = await Promise.all([
    prisma.abonnement.findMany({
      include: {
        client: { select: { id: true, nom: true, courriel: true, telephone: true } },
        lignes: { orderBy: { ordre: "asc" } },
        ententes: { select: { statut: true }, orderBy: { creeLe: "desc" } },
        factures: { select: { id: true, numero: true, statut: true, total: true, montantPaye: true, dateEmission: true, dateEcheance: true }, orderBy: { dateEmission: "desc" }, take: 4 },
      },
      orderBy: [{ statut: "asc" }, { client: { nom: "asc" } }],
    }),
    prisma.factureAbonnement.findMany({
      where: { OR: [{ statut: "IMPAYEE" }, { dateEmission: { gte: dateMidi(debutMois) } }] },
      include: { client: { select: { id: true, nom: true, courriel: true, telephone: true } }, lignes: { orderBy: { ordre: "asc" } }, abonnement: { select: { id: true, titre: true, contactCourriel: true } } },
      orderBy: { dateEcheance: "asc" },
    }),
    prisma.paiementAbonnement.findMany({ where: { date: { gte: dateMidi(ajouterMois(debutMois, -5, 1)) }, facture: { statut: { not: "ANNULEE" } } }, select: { date: true, montant: true } }),
    lireReglagesAboAuto(),
    dernierResultatAboAuto(),
    lireReglagesAbo(),
  ]);
  const [interacReglages, interacDonnees, installations] = await Promise.all([lireReglagesInterac("ABO"), declarationsGestion("ABO"), parcOffert() ? lireParc() : null]);
  // Parc des installations : les alertes graves, dans « À faire »
  const maintenant = new Date();
  const alertesParc = installations ? installations.flatMap((i) => alertesInstallation(i, maintenant)).filter((a) => a.niveau === "danger").map((a) => a.texte) : [];
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <TableauBordClient
        {...simple({
          abonnements, paiements, auto, dernierAuto, aujourdhui, alertesParc, chiffres: resume(abonnements, factures, aujourdhui),
          factures: factures.filter((f) => f.statut === "IMPAYEE").map((f) => ({ ...f, a: courrielFacturation(f) })),
          taxes: reglages.taxes, modalites: Boolean(reglages.modalites), interac: { actif: interacReglages.actif, donnees: interacDonnees },
          courriel: Boolean(process.env.RESEND_API_KEY), parc: Boolean(CLIENT.parcInstallations),
        })}
      />
    </div>
  );
}
