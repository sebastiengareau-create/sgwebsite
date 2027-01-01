import { prisma } from "@/lib/prisma";
import EnTete from "../../components/EnTete";
import { courrielFacturation } from "@/lib/abonnements";
import { ajouterMois, aujourdhuiQuebec, dateMidi } from "@/lib/abonnementsCalculs";
import { exigerAccesAbo, simple } from "../acces";
import FacturesClient from "./FacturesClient";

// Toutes les factures d'abonnement et ponctuelles
export default async function FacturesAbonnements(props) {
  const session = await exigerAccesAbo();
  const params = await props.searchParams;
  const [factures, paiements] = await Promise.all([
    prisma.factureAbonnement.findMany({
      include: {
        client: { select: { id: true, nom: true, courriel: true, telephone: true } }, abonnement: { select: { id: true, titre: true, contactCourriel: true } },
        lignes: { orderBy: { ordre: "asc" }, select: { id: true, description: true, quantite: true, prixUnitaire: true, montant: true } }, paiements: { orderBy: { date: "desc" }, take: 1, select: { id: true, date: true, mode: true } },
      },
      orderBy: { dateEmission: "desc" },
      take: 5000,
    }),
    prisma.paiementAbonnement.findMany({ where: { date: { gte: dateMidi(ajouterMois(`${aujourdhuiQuebec().slice(0, 7)}-01`, -5, 1)) }, facture: { statut: { not: "ANNULEE" } } }, select: { date: true, montant: true } }),
  ]);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <FacturesClient {...simple({ factures: factures.map((f) => ({ ...f, a: courrielFacturation(f) })), paiements, courriel: Boolean(process.env.RESEND_API_KEY), aujourdhui: aujourdhuiQuebec(), vue: params?.vue || "ouvertes" })} />
    </div>
  );
}
