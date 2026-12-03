import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { adresseDeLaRequete } from "@/lib/adressePublique";
import EnTete from "../../components/EnTete";
import { lireReglagesAbo, lienEntente } from "@/lib/abonnements";
import { aujourdhuiQuebec } from "@/lib/abonnementsCalculs";
import { exigerAccesAbo, simple } from "../acces";
import AbonnementClient from "./AbonnementClient";

// Fiche d'un abonnement : forfait, facturation, factures, lettre d'entente
export default async function FicheAbonnement(props) {
  const session = await exigerAccesAbo();
  const { id } = await props.params;
  const abonnement = await prisma.abonnement.findUnique({
    where: { id },
    include: {
      client: true,
      lignes: { orderBy: { ordre: "asc" } },
      factures: { orderBy: { dateEmission: "desc" }, select: { id: true, numero: true, statut: true, dateEmission: true, dateEcheance: true, periodeDebut: true, periodeFin: true, total: true, montantPaye: true, envoyeeLe: true } },
      ententes: {
        orderBy: { creeLe: "desc" },
        select: { id: true, titre: true, contenu: true, statut: true, jeton: true, signataireNom: true, courriel: true, demandeLe: true, vuLe: true, reponduLe: true, nomInscrit: true, note: true, empreinte: true, empreinteSignee: true, creeLe: true },
      },
    },
  });
  if (!abonnement) notFound();
  const [reglages, base] = await Promise.all([lireReglagesAbo(), adresseDeLaRequete()]);
  const ententes = abonnement.ententes.map(({ jeton, ...e }) => ({ ...e, lien: jeton && e.statut === "ENVOYEE" ? lienEntente(jeton, base) : null }));
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <AbonnementClient {...simple({ abonnement: { ...abonnement, ententes }, aujourdhui: aujourdhuiQuebec(), taxes: reglages.taxes, courriel: Boolean(process.env.RESEND_API_KEY) })} />
    </div>
  );
}
