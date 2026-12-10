import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import EnTete from "../../../components/EnTete";
import { comptesDesBaux, soldesDe, fournisseursAChoisir } from "@/lib/immobilier";
import { exigerAccesImmo, simple, DOC_SANS_DONNEES } from "../../acces";
import { donneesFil } from "@/lib/memos";
import { facadeImmeubles } from "@/lib/immobilierFacade";
import { nomLogement, bailActuel } from "@/lib/immobilierCalculs";
import LogementClient from "./LogementClient";

export default async function FicheLogement(props) {
  const { id } = await props.params;
  const session = await exigerAccesImmo();
  const [logement, locataires, comptes, fournisseurs] = await Promise.all([
    prisma.logementImmo.findUnique({
      where: { id },
      include: {
        immeuble: { select: { id: true, nom: true } },
        baux: { include: { locataires: { select: { id: true, nom: true, telephone: true, courriel: true } } }, orderBy: { dateDebut: "desc" } },
        reparations: { select: { id: true, numero: true, source: true, titre: true, statut: true, priorite: true, entrepreneur: true, coutEstime: true, coutReel: true, creeLe: true }, orderBy: { creeLe: "desc" } },
        documents: { select: DOC_SANS_DONNEES, orderBy: [{ date: "desc" }, { creeLe: "desc" }] },
      },
    }),
    prisma.locataireImmo.findMany({ select: { id: true, nom: true }, orderBy: { nom: "asc" } }),
    comptesDesBaux({ bail: { logementId: id } }),
    fournisseursAChoisir(),
  ]);
  if (!logement) notFound();
  // Locataires du bail en cours : à joindre depuis la fiche
  const enCours = bailActuel(logement);
  const [memos, facade] = await Promise.all([
    donneesFil("IMMO", { type: "LOGEMENT", id }, session, { suggeres: (enCours?.locataires || []).map((l) => ({ type: "LOCATAIRE", cibleId: l.id })) }),
    facadeImmeubles([logement.immeuble.id]),
  ]);
  memos.libelle = `${logement.immeuble.nom} · ${nomLogement(logement)}`;
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <LogementClient {...simple({ logement, locataires, fournisseurs, soldes: soldesDe(comptes), comptes, memos, facade })} />
    </div>
  );
}
