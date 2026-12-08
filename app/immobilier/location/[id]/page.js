import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import EnTete from "../../../components/EnTete";
import { exigerAccesImmo, simple } from "../../acces";
import { facadeImmeubles } from "@/lib/immobilierFacade";
import { lienAnnonce } from "@/lib/relocation";
import { adresseDeLaRequete } from "@/lib/adressePublique";
import AnnonceClient from "./AnnonceClient";

// Annonce d'un logement à louer et ses demandes (lib/relocation.js).
// ?candidat=<id> (lien de la cloche) : cette demande en évidence.
export default async function AnnonceImmo(props) {
  const session = await exigerAccesImmo();
  const { id } = await props.params;
  const params = await props.searchParams;
  const annonce = await prisma.annonceImmo.findUnique({
    where: { id },
    select: {
      id: true, statut: true, jeton: true, titre: true, description: true, loyer: true, disponibleLe: true, dureeMois: true, services: true, animaux: true, fumeur: true,
      stationnement: true, visites: true, publieeLe: true, bailId: true, creePar: true, creeLe: true,
      logement: { select: { id: true, numero: true, type: true, pieces: true, etage: true, superficie: true, immeuble: { select: { id: true, nom: true, adresse: true, ville: true } } } },
      photos: { select: { id: true, ordre: true }, orderBy: [{ ordre: "asc" }, { creeLe: "asc" }] },
      candidats: {
        select: {
          id: true, nom: true, courriel: true, telephone: true, adresseActuelle: true, locateurActuel: true, occupants: true, animaux: true, emmenagementLe: true, message: true,
          consentementCredit: true, dateNaissance: true, statut: true, visiteLe: true, note: true, locataireId: true, creeLe: true,
        },
      },
    },
  });
  if (!annonce) notFound();
  const lien = lienAnnonce(annonce.jeton, await adresseDeLaRequete());
  const [facade, qr] = await Promise.all([
    facadeImmeubles([annonce.logement.immeuble.id]),
    QRCode.toString(lien, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#2d1b5e", light: "#ffffff" } }),
  ]);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <AnnonceClient
        {...simple({ annonce, facade })}
        lien={lien} qr={qr} courriel={Boolean(process.env.RESEND_API_KEY)}
        candidatInitial={typeof params?.candidat === "string" ? params.candidat : null}
      />
    </div>
  );
}
