import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { infosLocateur as obtenirInfosEntreprise } from "@/lib/locateurImmo";
import { exigerAccesImmo } from "../../../acces";
import { lienAnnonce } from "@/lib/relocation";
import { adresseDeLaRequete } from "@/lib/adressePublique";
import { argent } from "@/lib/immobilierCalculs";
import { disponibiliteLisible, faitsAnnonce, servicesAnnonce } from "@/lib/relocationCalculs";
import BoutonImprimerAffiche from "./BoutonImprimerAffiche";

// Affiche « À LOUER » d'une annonce, à imprimer (lettre) : titre, loyer,
// disponibilité, ce que le loyer comprend, première photo et code QR de la
// page de l'annonce, téléphone de l'entreprise.
export const metadata = { title: "Affiche — à louer" };

export default async function AfficheAnnonce(props) {
  await exigerAccesImmo();
  const { id } = await props.params;
  const a = await prisma.annonceImmo.findUnique({
    where: { id },
    select: {
      id: true, jeton: true, titre: true, loyer: true, disponibleLe: true, dureeMois: true, services: true, animaux: true, fumeur: true, stationnement: true, visites: true,
      logement: { select: { pieces: true, etage: true, superficie: true, immeuble: { select: { adresse: true, ville: true } } } },
      photos: { select: { id: true }, orderBy: [{ ordre: "asc" }, { creeLe: "asc" }], take: 1 },
    },
  });
  if (!a) notFound();
  const [entreprise, base] = await Promise.all([obtenirInfosEntreprise(), adresseDeLaRequete()]);
  const lien = lienAnnonce(a.jeton, base);
  const qr = await QRCode.toString(lien, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#1d1238", light: "#ffffff" } });
  const faits = faitsAnnonce(a, a.logement);
  const services = servicesAnnonce(a.services);
  const adresse = [a.logement.immeuble.adresse, a.logement.immeuble.ville].filter(Boolean).join(", ");
  return (
    <div style={{ background: "#fff", color: "#1d1238", minHeight: "100vh", padding: "24px 16px" }}>
      <style>{"@page { size: letter; margin: 12mm; } @media print { .ne-pas-imprimer { display: none !important; } }"}</style>
      <div style={{ maxWidth: 760, margin: "0 auto", fontFamily: "inherit" }}>
        <BoutonImprimerAffiche retour={`/immobilier/location/${a.id}`} />
        <div style={{ background: "linear-gradient(120deg, #4a2c8a, #7c5cc4)", color: "#fff", borderRadius: 18, padding: "18px 24px", textAlign: "center", WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" }}>
          <div style={{ fontSize: 64, fontWeight: 900, letterSpacing: "0.04em", lineHeight: 1 }}>À LOUER</div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 8 }}>{a.titre}</div>
        </div>
        {a.photos[0] && (
          <img src={`/api/immobilier/annonces/${a.id}/photos/${a.photos[0].id}`} alt="" style={{ width: "100%", maxHeight: 330, objectFit: "cover", borderRadius: 14, marginTop: 14, display: "block" }} />
        )}
        <div style={{ display: "flex", gap: 20, alignItems: "center", marginTop: 16 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 44, fontWeight: 900, color: "#4a2c8a" }}>{argent(a.loyer)}<span style={{ fontSize: 20, fontWeight: 700 }}> / mois</span></div>
            <div style={{ fontSize: 20, fontWeight: 700, marginTop: 2 }}>{disponibiliteLisible(a.disponibleLe)}</div>
            {adresse && <div style={{ fontSize: 16, marginTop: 6 }}>📍 {adresse}</div>}
            <ul style={{ margin: "10px 0 0", paddingLeft: 20, fontSize: 15, lineHeight: 1.6 }}>
              {faits.map((f) => <li key={f.texte}>{f.texte}</li>)}
              {services.length > 0 && <li>Comprend : {services.join(", ")}</li>}
            </ul>
          </div>
          <div style={{ textAlign: "center", flexShrink: 0 }}>
            <div style={{ width: 180, height: 180 }} dangerouslySetInnerHTML={{ __html: qr }} />
            <div style={{ fontSize: 13, fontWeight: 700, marginTop: 6 }}>Photos et demande<br />en ligne</div>
          </div>
        </div>
        <div style={{ marginTop: 18, borderTop: "3px solid #4a2c8a", paddingTop: 12, textAlign: "center" }}>
          <div style={{ fontSize: 15 }}>{a.visites || "Visites sur rendez-vous"}</div>
          <div style={{ fontSize: 30, fontWeight: 900, marginTop: 4 }}>{entreprise.telephone || entreprise.courriel || entreprise.nomEntreprise}</div>
          <div style={{ fontSize: 14, marginTop: 2 }}>{entreprise.nomEntreprise}</div>
        </div>
      </div>
    </div>
  );
}
