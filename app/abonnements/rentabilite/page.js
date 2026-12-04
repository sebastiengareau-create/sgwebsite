import { prisma } from "@/lib/prisma";
import EnTete from "../../components/EnTete";
import { aujourdhuiQuebec, revenuMensuel } from "@/lib/abonnementsCalculs";
import { exigerAccesAbo, simple } from "../acces";
import RentabiliteClient from "./RentabiliteClient";

// Rentabilité par client : ses factures moins sa part des dépenses
export default async function RentabiliteAbonnements(props) {
  const session = await exigerAccesAbo();
  const params = await props.searchParams;
  const [factures, depenses, clients] = await Promise.all([
    prisma.factureAbonnement.findMany({ where: { statut: { not: "ANNULEE" } }, select: { clientId: true, statut: true, dateEmission: true, sousTotal: true } }),
    prisma.depenseAbonnement.findMany({ select: { date: true, montant: true, tpsPayee: true, tvqPayee: true, categorie: true, parts: { select: { clientId: true, montant: true } } } }),
    prisma.client.findMany({
      where: { OR: [{ abonnements: { some: {} } }, { facturesAbonnement: { some: {} } }, { partsDepenseAbonnement: { some: {} } }] },
      select: { id: true, nom: true, abonnements: { where: { statut: "ACTIF" }, select: { frequence: true, lignes: { select: { quantite: true, prixUnitaire: true } } } } },
    }),
  ]);
  const fiches = clients.map((c) => ({ id: c.id, nom: c.nom, actif: c.abonnements.length > 0, parMois: c.abonnements.reduce((s, a) => s + revenuMensuel(a), 0) }));
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <RentabiliteClient {...simple({ factures, depenses, clients: fiches, aujourdhui: aujourdhuiQuebec(), periode: params?.periode || "12-mois", du: params?.du || "", au: params?.au || "" })} />
    </div>
  );
}
