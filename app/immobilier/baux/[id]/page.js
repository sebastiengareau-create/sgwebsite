import { donneesFil } from "@/lib/memos";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import EnTete from "../../../components/EnTete";
import { infosLocateur as obtenirInfosEntreprise } from "@/lib/locateurImmo";
import { bailOfficielDe, bienvenueImmeuble, lireModelesImmo } from "@/lib/immobilier";
import { locateurDuBail } from "./locateur";
import { facadeImmeubles } from "@/lib/immobilierFacade";
import { exigerAccesImmo, simple, DOC_SANS_DONNEES } from "../../acces";
import BailClient from "./BailClient";

export default async function FicheBail(props) {
  const { id } = await props.params;
  const session = await exigerAccesImmo();
  const [bail, locataires] = await Promise.all([
    prisma.bailImmo.findUnique({
      where: { id },
      include: {
        logement: { select: { id: true, numero: true, type: true, pieces: true, etage: true, adresseCivique: true, immeuble: { select: { id: true, nom: true, adresse: true, ville: true, codePostal: true, anneeConstruction: true } } } },
        locataires: { select: { id: true, nom: true, telephone: true, telephone2: true, courriel: true, adresse: true, appartement: true, ville: true, codePostal: true } },
        charges: { orderBy: { date: "asc" } },
        paiements: { orderBy: { date: "asc" } },
        documents: {
          select: {
            ...DOC_SANS_DONNEES,
            signatures: { select: { id: true, role: true, nom: true, courriel: true, jeton: true, statut: true, demandeLe: true, envoyeLe: true, relances: true, vuLe: true, reponduLe: true, signataireNom: true, reponseAvis: true, note: true }, orderBy: { ordre: "asc" } },
          },
          orderBy: [{ date: "desc" }, { creeLe: "desc" }],
        },
        envois: { orderBy: { date: "desc" }, take: 30 },
        etatsLieux: { select: { id: true, moment: true, date: true, statut: true, documentId: true, _count: { select: { photos: true } } }, orderBy: { date: "desc" } },
      },
    }),
    prisma.locataireImmo.findMany({ select: { id: true, nom: true }, orderBy: { nom: "asc" } }),
  ]);
  if (!bail) notFound();
  const memos = await donneesFil("IMMO", { type: "BAIL", id }, session, { suggeres: bail.locataires.map((l) => ({ type: "LOCATAIRE", cibleId: l.id })) });
  // Bail qui suit ou précède celui-ci dans le même logement ; bail officiel
  // du TAL (lib/bailTal.js) et infos du locateur pour la fiche à recopier
  const [suivant, precedent, officiel, entreprise, bienvenue, modeles, facade] = await Promise.all([
    prisma.bailImmo.findFirst({ where: { logementId: bail.logementId, dateDebut: { gt: bail.dateDebut } }, orderBy: { dateDebut: "asc" }, select: { id: true, dateDebut: true, loyer: true } }),
    prisma.bailImmo.findFirst({ where: { logementId: bail.logementId, dateDebut: { lt: bail.dateDebut } }, orderBy: { dateDebut: "desc" }, select: { id: true, dateDebut: true, loyer: true } }),
    bailOfficielDe(bail),
    obtenirInfosEntreprise(),
    bienvenueImmeuble(bail.logement.immeuble.id), // lettre de bienvenue : ce qui vaut pour l'immeuble
    lireModelesImmo(), // modèles de lettres (lib/modelesImmo.js)
    facadeImmeubles([bail.logement.immeuble.id]), // en-tête illustré
  ]);
  const params = await props.searchParams;
  // Ce que les modèles de lettres reprennent de l'entreprise
  const entrepriseModeles = Object.fromEntries(["nomEntreprise", "adresseLigne1", "ville", "province", "codePostal", "telephone", "courriel", "personneResponsable"].map((k) => [k, entreprise[k] || ""]));
  const locateur = await locateurDuBail(entreprise);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <BailClient {...simple({ bail, locataires, suivant, precedent, officiel, locateur, memos, bienvenue, modeles, entrepriseModeles, facade })} encaisser={params?.encaisser === "1"} contactEntreprise={[entreprise.personneResponsable || entreprise.nomEntreprise, entreprise.telephone, entreprise.courriel].filter(Boolean).join(" · ")} courriel={Boolean(process.env.RESEND_API_KEY)} />
    </div>
  );
}
