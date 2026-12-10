import { donneesFil, rappelsFenetres, memosParFiche } from "@/lib/memos";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import EnTete from "../../../components/EnTete";
import { comptesDesBaux, soldesDe, donneesRendement } from "@/lib/immobilier";
import { periodeCourante } from "@/lib/immobilierCalculs";
import { exigerAccesImmo, simple, DOC_SANS_DONNEES } from "../../acces";
import { momentQuebec } from "@/lib/immobilierVisuel";
import ImmeubleClient from "./ImmeubleClient";
import { lienComptaActif } from "@/lib/immobilierCompta";
import { vueRueDisponible } from "@/lib/photoBatimentServeur";

export default async function FicheImmeuble(props) {
  const { id } = await props.params;
  const session = await exigerAccesImmo();
  const annee = Number(periodeCourante().slice(0, 4));
  const [immeuble, comptes, donnees, locataires, vueRue, fournisseurs, compta] = await Promise.all([
    prisma.immeubleImmo.findUnique({
      where: { id },
      include: {
        logements: {
          include: { baux: { where: { statut: "ACTIF" }, select: { id: true, loyer: true, statut: true, dateDebut: true, dateFin: true, avisEnvoyeLe: true, reponseAvis: true, nouveauLoyer: true, locataires: { select: { id: true, nom: true } } } } },
        },
        depenses: { orderBy: { date: "desc" }, take: 40 },
        reparations: { select: { id: true, numero: true, source: true, titre: true, statut: true, priorite: true, entrepreneur: true, coutEstime: true, coutReel: true, creeLe: true, logement: { select: { id: true, numero: true, type: true } } }, orderBy: { creeLe: "desc" } },
        entretiens: { where: { actif: true }, select: { id: true, titre: true, type: true, prochaineDate: true, frequenceMois: true, obligatoire: true, dansLogements: true }, orderBy: { prochaineDate: "asc" } },
        documents: { select: DOC_SANS_DONNEES, orderBy: [{ date: "desc" }, { creeLe: "desc" }] },
        photo: { select: { ajouteeLe: true } },
      },
    }),
    comptesDesBaux({ bail: { logement: { immeubleId: id } } }),
    donneesRendement(annee),
    prisma.locataireImmo.findMany({ select: { id: true, nom: true }, orderBy: { nom: "asc" } }),
    vueRueDisponible(),
    // « Payé à » d'une dépense : choisi dans les fournisseurs
    prisma.fournisseur.findMany({ where: { actif: true }, select: { id: true, nom: true }, orderBy: { nom: "asc" } }),
    lienComptaActif(),
  ]);
  if (!immeuble) notFound();
  const [memos, rappelsFen, memosLogements] = await Promise.all([donneesFil("IMMO", { type: "IMMEUBLE", id }, session), rappelsFenetres("IMMO", session), memosParFiche("IMMO", session, immeuble.logements.map((l) => l.id))]);
  immeuble.logements.sort((a, b) => a.numero.localeCompare(b.numero, "fr", { numeric: true }));
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <ImmeubleClient {...simple({ immeuble, soldes: soldesDe(comptes), comptes, donnees, annee, locataires, vueRue, visuel: momentQuebec(), memos, rappelsFen, memosLogements, fournisseurs })} compta={Boolean(compta)} />
    </div>
  );
}
