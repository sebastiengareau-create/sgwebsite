import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import EnTete from "../../../../components/EnTete";
import { infosLocateur as obtenirInfosEntreprise } from "@/lib/locateurImmo";
import { bailOfficielDe } from "@/lib/immobilier";
import { exigerAccesImmo, simple } from "../../../acces";
import { locateurDuBail } from "../locateur";
import CoteACote from "./CoteACote";

// Bail officiel sur la plateforme du TAL, en mode côte à côte : notre menu et
// la fiche à recopier à gauche, la plateforme du TAL dans une fenêtre posée
// sur la partie droite de la page (CoteACote.js)
export default async function BailTalCoteACote(props) {
  const { id } = await props.params;
  const session = await exigerAccesImmo();
  const bail = await prisma.bailImmo.findUnique({
    where: { id },
    include: {
      logement: { select: { id: true, numero: true, type: true, pieces: true, etage: true, adresseCivique: true, immeuble: { select: { id: true, nom: true, adresse: true, ville: true, codePostal: true, anneeConstruction: true } } } },
      locataires: { select: { id: true, nom: true, telephone: true, telephone2: true, courriel: true, adresse: true, appartement: true, ville: true, codePostal: true } },
    },
  });
  if (!bail) notFound();
  const [officiel, entreprise] = await Promise.all([bailOfficielDe(bail), obtenirInfosEntreprise()]);
  const locateur = await locateurDuBail(entreprise);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <CoteACote {...simple({ bail, officiel, locateur })} />
    </div>
  );
}
