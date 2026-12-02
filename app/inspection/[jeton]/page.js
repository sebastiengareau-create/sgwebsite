import { prisma } from "@/lib/prisma";
import { obtenirInfosEntreprise, lignesEnteteEntreprise } from "@/lib/config";
import { lireParametres } from "@/lib/parametres";
import { libelleVehicule } from "@/lib/vehicules";
import { nomClientBon } from "@/lib/nomClient";
import { peutRepondreInspection, resume } from "@/lib/grillesInspection";
import { paiementEnLigneActif, lirePourcentDepot, depotInspection, modeTestStripe } from "@/lib/paiementEnLigne";
import { estVr } from "@/lib/client";
import { momentQuebec } from "@/lib/immobilierVisuel";
import { SECTEUR } from "@/lib/marque";
import { VARIANTE_SECTEUR } from "../../components/BandeauSection";
import { StylePortail } from "../../components/EnTetePortail";
import EnTeteDocument, { PiedDocument } from "../../components/EnTeteDocument";
import RapportClient from "./RapportClient";

// Page publique d'un rapport d'inspection : le client voit l'état de son
// véhicule, les photos et les travaux recommandés, coche ceux qu'il accepte,
// signe et approuve (lib/inspections.js). Protégée par le lien secret du
// rapport ; jamais indexée.
export const metadata = { title: "Rapport d'inspection", robots: { index: false, follow: false } };

export default async function PageRapportInspection(props) {
  const { jeton } = await props.params;
  const { paiement } = await props.searchParams;
  const [entreprise, inspection, dict, paiementActif, pourcentDepot] = await Promise.all([
    obtenirInfosEntreprise(),
    prisma.inspection.findUnique({
      where: { jetonClient: jeton },
      include: {
        points: { orderBy: { ordre: "asc" }, include: { photos: { select: { id: true }, orderBy: { ajouteeLe: "asc" } } } },
        bon: { select: { numero: true, clientNomAffiche: true, client: { select: { nom: true } }, vehicule: true, depots: { select: { montant: true } } } },
      },
    }),
    lireParametres(["tps_taux", "tvq_taux"]),
    paiementEnLigneActif(),
    lirePourcentDepot(),
  ]);

  // Lien inconnu, ou inspection rouverte pour modification
  if (!inspection || inspection.statut !== "TERMINEE") {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, background: "var(--bg)" }}>
        <div style={{ maxWidth: 420, textAlign: "center", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 18, padding: 24 }}>
          <div style={{ fontSize: 34, marginBottom: 8 }}>🔒</div>
          <h1 style={{ fontSize: 20, margin: "0 0 10px" }}>{entreprise.nomEntreprise}</h1>
          <p style={{ fontSize: 14, margin: 0, color: "var(--text-muted)" }}>
            {inspection
              ? "Ce rapport est en cours de mise à jour. Réessayez un peu plus tard"
              : "Ce lien n'est plus valide. Communiquez avec nous pour recevoir votre rapport"}
            {entreprise.telephone ? ` (${entreprise.telephone})` : ""}.
          </p>
        </div>
      </div>
    );
  }

  const etat = peutRepondreInspection(inspection) ? "A_REPONDRE" : inspection.reponseClient || "CONSULTATION";
  // Dépôt en ligne sur les travaux approuvés (lib/paiementEnLigne.js)
  const depotEnLigne = paiementActif && pourcentDepot
    ? { depot: await depotInspection(inspection, inspection.bon.depots, pourcentDepot), pourcent: pourcentDepot, retour: typeof paiement === "string" ? paiement : null, modeTest: modeTestStripe() }
    : null;

  // En-tête des portails, aux couleurs de l'installation : le véhicule
  // inspecté à sa porte, et le résumé des points
  const r = resume(inspection.points);
  const vehicule = inspection.bon.vehicule ? libelleVehicule(inspection.bon.vehicule) : "";
  const clientNom = nomClientBon(inspection.bon);
  const sujet = vehicule ? `Votre ${vehicule}` : estVr ? "Votre VR" : "Votre véhicule";
  const phrase = {
    A_REPONDRE: `${sujet} a été inspecté point par point : cochez les travaux voulus, signez et approuvez.`,
    APPROUVEE: "Merci ! Les travaux approuvés sont au programme.",
    REFUSEE: "Votre réponse est reçue : pas de travaux pour l'instant.",
  }[etat] || `${sujet} a été inspecté point par point.`;
  return (
    <StylePortail variante={VARIANTE_SECTEUR} couleur={SECTEUR.couleur}>
      <div className="portail-page" style={{ maxWidth: 720 }}>
        <EnTeteDocument
          entreprise={{ nom: entreprise.nomEntreprise, telephone: entreprise.telephone, courriel: entreprise.courriel }}
          espace="Rapport d'inspection" badge="🔍 INSPECTION" cle="inspection"
          visuel={{ ...momentQuebec(), prenom: String(clientNom || "").trim().split(/\s+/)[0] || "" }}
          phrase={phrase}
          puces={[
            r.URGENT > 0 && `🔴 ${r.URGENT} à faire maintenant`,
            r.SURVEILLER > 0 && `🟠 ${r.SURVEILLER} à surveiller`,
            `🟢 ${r.OK} en bon état`,
          ].filter(Boolean)}
          vehicule={{ cle: inspection.bon.vehicule?.id || inspection.id, etat: "COURS", aLaPorte: true, texte: vehicule }}
        />

        <RapportClient
          jeton={jeton}
          etat={etat}
          rapport={{
            titre: inspection.titre,
            date: inspection.termineeLe || inspection.creeLe,
            clientNom: nomClientBon(inspection.bon),
            vehicule: inspection.bon.vehicule ? libelleVehicule(inspection.bon.vehicule) : "",
            kilometrage: inspection.kilometrage,
            technicienNom: inspection.technicienNom,
            noteGenerale: inspection.noteGenerale,
            mention: inspection.mention,
            reponseLe: inspection.reponseLe,
            signataireNom: inspection.signataireNom,
            signatureClient: inspection.signatureClient,
            noteClient: inspection.noteClient,
            points: inspection.points.map((p) => ({
              id: p.id, section: p.section, libelle: p.libelle, ordre: p.ordre, unite: p.unite, etat: p.etat, mesure: p.mesure,
              constat: p.constat, recommandation: p.recommandation, prixEstime: p.prixEstime, approbation: p.approbation,
              photos: p.photos.map((ph) => ph.id),
            })),
          }}
          taux={{ tpsTaux: Number(dict.tps_taux || 5), tvqTaux: Number(dict.tvq_taux || 9.975) }}
          conditions={entreprise.conditionsGenerales}
          telephone={entreprise.telephone}
          depotEnLigne={depotEnLigne}
        />
        <PiedDocument nom={entreprise.nomEntreprise} lignes={lignesEnteteEntreprise(entreprise)} />
      </div>
    </StylePortail>
  );
}
