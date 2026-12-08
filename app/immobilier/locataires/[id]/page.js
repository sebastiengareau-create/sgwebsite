import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import EnTete from "../../../components/EnTete";
import { comptesDesBaux, lienPortailLocataire, bailOfficielDe } from "@/lib/immobilier";
import { adresseDeLaRequete } from "@/lib/adressePublique";
import { exigerAccesImmo, simple, DOC_SANS_DONNEES } from "../../acces";
import { donneesFil } from "@/lib/memos";
import { facadeImmeubles } from "@/lib/immobilierFacade";
import LocataireClient from "./LocataireClient";

const CHAMPS_DOC_BAIL = { id: true, titre: true, genre: true, typeMime: true, signeLe: true, signatures: { select: { statut: true } } };

export default async function FicheLocataire(props) {
  const { id } = await props.params;
  const session = await exigerAccesImmo();
  const [locataire, comptes] = await Promise.all([
    prisma.locataireImmo.findUnique({
      where: { id },
      include: {
        baux: {
          include: { logement: { select: { id: true, numero: true, type: true, immeuble: { select: { id: true, nom: true } } } }, locataires: { select: { id: true, nom: true } } },
          orderBy: { dateDebut: "desc" },
        },
        reparations: { select: { id: true, numero: true, source: true, titre: true, statut: true, priorite: true, entrepreneur: true, coutEstime: true, coutReel: true, creeLe: true, immeuble: { select: { nom: true } }, logement: { select: { numero: true, type: true } } }, orderBy: { creeLe: "desc" } },
        documents: { select: DOC_SANS_DONNEES, orderBy: [{ date: "desc" }, { creeLe: "desc" }] },
      },
    }),
    comptesDesBaux({ bail: { locataires: { some: { id } } } }),
  ]);
  if (!locataire) notFound();
  // Le bail de chaque bail, à ouvrir d'ici : le bail officiel (celui du bail
  // d'origine pour une reconduction), sinon le dernier bail signé déposé
  const docsBaux = await Promise.all(locataire.baux.map(async (b) => {
    const officiel = await bailOfficielDe(b);
    if (officiel.document) return [b.id, officiel.document];
    if (officiel.origine?.document) return [b.id, { ...officiel.origine.document, reconduit: true }];
    const papier = await prisma.documentImmo.findFirst({ where: { bailId: b.id, categorie: "BAIL" }, select: CHAMPS_DOC_BAIL, orderBy: [{ date: "desc" }, { creeLe: "desc" }] });
    return [b.id, papier];
  }));
  for (const [bailId, doc] of docsBaux) {
    const b = locataire.baux.find((x) => x.id === bailId);
    b.document = doc ? { id: doc.id, titre: doc.titre, genre: doc.genre, typeMime: doc.typeMime, signeLe: doc.signeLe, reconduit: Boolean(doc.reconduit), signatures: (doc.signatures || []).map((x) => ({ statut: x.statut })) } : null;
  }
  // En-tête illustré : l'immeuble de ses baux en cours (sinon du dernier)
  const enCours = locataire.baux.filter((b) => b.statut === "ACTIF");
  const [memos, facade] = await Promise.all([
    donneesFil("IMMO", { type: "LOCATAIRE", id }, session),
    facadeImmeubles((enCours.length ? enCours : locataire.baux.slice(0, 1)).map((b) => b.logement.immeuble.id)),
  ]);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <LocataireClient {...simple({ locataire, comptes, memos, facade })} lien={locataire.jetonPortail ? lienPortailLocataire(locataire.jetonPortail, await adresseDeLaRequete()) : null} courrielConfigure={Boolean(process.env.RESEND_API_KEY)} />
    </div>
  );
}
