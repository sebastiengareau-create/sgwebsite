import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { adresseDeLaRequete } from "@/lib/adressePublique";
import EnTete from "../../components/EnTete";
import { lireReglagesAbo, lienEntente, accesPourEcran } from "@/lib/abonnements";
import { obtenirInfosEntreprise } from "@/lib/config";
import { lireMaSignature } from "@/lib/signatureImmo";
import { lireReglagesAboAuto } from "@/lib/abonnementsAuto";
import { aujourdhuiQuebec } from "@/lib/abonnementsCalculs";
import { exigerAccesAbo, simple } from "../acces";
import { prelevementGestionAbo } from "@/lib/prelevements";
import AbonnementClient from "./AbonnementClient";

// Fiche d'un abonnement : forfait, facturation, factures, lettre d'entente,
// accès et bienvenue, prélèvement automatique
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
        select: { id: true, titre: true, contenu: true, statut: true, jeton: true, signataireNom: true, courriel: true, demandeLe: true, vuLe: true, reponduLe: true, nomInscrit: true, note: true, empreinte: true, empreinteSignee: true, creeLe: true, fournisseurNom: true, fournisseurSigneLe: true, fournisseurSignePar: true },
      },
      acces: true,
    },
  });
  if (!abonnement) notFound();
  const [reglages, base, entreprise, maSignature, auto] = await Promise.all([lireReglagesAbo(), adresseDeLaRequete(), obtenirInfosEntreprise(), lireMaSignature(session.id), lireReglagesAboAuto()]);
  const prelevement = await prelevementGestionAbo(id, base);
  const ententes = abonnement.ententes.map(({ jeton, ...e }) => ({ ...e, lien: jeton && e.statut === "ENVOYEE" ? lienEntente(jeton, base) : null }));
  // Accès à l'appli du client : jamais le mot de passe vers l'écran
  const { acces, ...abo } = abonnement;
  const bienvenue = {
    acces: accesPourEcran(acces),
    modele: reglages.modeleBienvenue,
    entreprise: Object.fromEntries(["nomEntreprise", "personneResponsable", "telephone", "courriel"].map((k) => [k, entreprise[k] || ""])),
  };
  // Signature du fournisseur sur l'entente : la signature enregistrée de la
  // personne connectée (la même que celle du locateur, lib/signatureImmo.js)
  const signataire = { maSignature, nomDefaut: maSignature?.nom || entreprise.personneResponsable || session.nom || "" };
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <AbonnementClient {...simple({ abonnement: { ...abo, ententes }, bienvenue, signataire, prelevement, auto, aujourdhui: aujourdhuiQuebec(), taxes: reglages.taxes, courriel: Boolean(process.env.RESEND_API_KEY) })} />
    </div>
  );
}
