import { prisma } from "@/lib/prisma";
import { obtenirInfosEntreprise, lignesEnteteEntreprise } from "@/lib/config";
import { lireParametres } from "@/lib/parametres";
import { peutRepondre } from "@/lib/approbationSoumission";
import { paiementEnLigneActif, lirePourcentDepot, depotSoumission, modeTestStripe } from "@/lib/paiementEnLigne";
import { totauxTaches } from "@/lib/approbationCalculs";
import { argent } from "@/lib/format";
import { estVr } from "@/lib/client";
import { momentQuebec } from "@/lib/immobilierVisuel";
import { SECTEUR } from "@/lib/marque";
import { VARIANTE_SECTEUR } from "../../components/BandeauSection";
import { StylePortail } from "../../components/EnTetePortail";
import EnTeteDocument, { PiedDocument } from "../../components/EnTeteDocument";
import ApprobationClient from "./ApprobationClient";

// Page publique d'une soumission : le client la consulte, coche les travaux
// qu'il accepte, signe et approuve (lib/approbationSoumission.js). Protégée
// par le lien secret propre à la soumission ; jamais indexée.
export const metadata = { robots: { index: false, follow: false } };

export default async function SoumissionClient(props) {
  const { jeton } = await props.params;
  const { paiement } = await props.searchParams;
  const [entreprise, soumission, dict, paiementActif, pourcentDepot] = await Promise.all([
    obtenirInfosEntreprise(),
    prisma.soumission.findUnique({
      where: { jetonClient: jeton },
      omit: { signatureClient: false }, // masquée par défaut (lib/prisma.js)
      include: {
        taches: { orderBy: { id: "asc" }, include: { pieces: { orderBy: { id: "asc" }, select: { id: true, nom: true, prixEstime: true, qte: true } } } },
        depots: { select: { montant: true } },
      },
    }),
    lireParametres(["taux_horaire_client", "tps_taux", "tvq_taux"]),
    paiementEnLigneActif(),
    lirePourcentDepot(),
  ]);

  if (!soumission) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, background: "var(--bg)" }}>
        <div style={{ maxWidth: 420, textAlign: "center", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 18, padding: 24 }}>
          <div style={{ fontSize: 34, marginBottom: 8 }}>🔒</div>
          <h1 style={{ fontSize: 20, margin: "0 0 10px" }}>{entreprise.nomEntreprise}</h1>
          <p style={{ fontSize: 14, margin: 0, color: "var(--text-muted)" }}>
            Ce lien n&apos;est plus valide. Communiquez avec nous pour recevoir votre soumission{entreprise.telephone ? ` (${entreprise.telephone})` : ""}.
          </p>
        </div>
      </div>
    );
  }

  // État montré au client : il peut répondre, il a déjà répondu, ou la
  // soumission a suivi son cours (travaux en cours, facturée)
  const etat = peutRepondre(soumission) ? "A_REPONDRE" : soumission.reponseClient || "TRAITEE";
  // Dépôt en ligne après l'approbation (lib/paiementEnLigne.js)
  const depotEnLigne = paiementActif && pourcentDepot
    ? { depot: await depotSoumission(soumission, pourcentDepot), pourcent: pourcentDepot, retour: typeof paiement === "string" ? paiement : null, modeTest: modeTestStripe() }
    : null;

  // En-tête des portails, aux couleurs de l'installation : le véhicule dans
  // la cour en attendant la réponse, à une porte une fois approuvée
  const taux = {
    tauxHoraire: Number(dict.taux_horaire_client || 195),
    tpsTaux: Number(dict.tps_taux || 5),
    tvqTaux: Number(dict.tvq_taux || 9.975),
  };
  const retenues = etat === "A_REPONDRE" ? soumission.taches : soumission.taches.filter((t) => !t.refusee);
  const total = totauxTaches(retenues, taux).total;
  const nomVehicule = estVr ? "VR" : "véhicule";
  const phrase = {
    A_REPONDRE: "Voici votre soumission : cochez les travaux voulus, signez et approuvez.",
    APPROUVEE: "Merci ! Vos travaux sont approuvés, nous communiquerons avec vous pour la suite.",
    REFUSEE: "Votre réponse est reçue. Appelez-nous pour en discuter ou la faire ajuster.",
  }[etat] || "Cette soumission a déjà été prise en charge par notre équipe.";
  return (
    <StylePortail variante={VARIANTE_SECTEUR} couleur={SECTEUR.couleur}>
      <div className="portail-page" style={{ maxWidth: 680 }}>
        <EnTeteDocument
          entreprise={{ nom: entreprise.nomEntreprise, telephone: entreprise.telephone, courriel: entreprise.courriel }}
          espace="Votre soumission" badge="📝 SOUMISSION" cle="soumission"
          visuel={{ ...momentQuebec(), prenom: String(soumission.clientNom || "").trim().split(/\s+/)[0] || "" }}
          phrase={phrase}
          puces={[
            `📝 Soumission #${soumission.numero}`,
            `🔧 ${retenues.length} travau${retenues.length > 1 ? "x" : ""}`,
            `💲 ${argent(total)} estimé`,
            etat === "A_REPONDRE" ? "✍️ À approuver" : etat === "APPROUVEE" ? "✅ Approuvée" : null,
          ].filter(Boolean)}
          vehicule={{ cle: soumission.vehiculeId || soumission.id, etat: etat === "APPROUVEE" ? "COURS" : "ATTENTE", aLaPorte: etat === "APPROUVEE", texte: soumission.vehiculeInfo || nomVehicule }}
        />

        <ApprobationClient
          jeton={jeton}
          etat={etat}
          soumission={{
            numero: soumission.numero,
            clientNom: soumission.clientNom,
            vehiculeInfo: soumission.vehiculeInfo,
            creeLe: soumission.creeLe,
            reponseLe: soumission.reponseLe,
            signataireNom: soumission.signataireNom,
            signatureClient: soumission.signatureClient,
            noteClient: soumission.noteClient,
            totalDepots: soumission.depots.reduce((s, d) => s + d.montant, 0),
            taches: soumission.taches.map((t) => ({ id: t.id, description: t.description, tempsEstime: t.tempsEstime, refusee: t.refusee, pieces: t.pieces })),
          }}
          taux={taux}
          conditions={entreprise.conditionsGenerales}
          telephone={entreprise.telephone}
          depotEnLigne={depotEnLigne}
        />
        <PiedDocument nom={entreprise.nomEntreprise} lignes={lignesEnteteEntreprise(entreprise)} />
      </div>
    </StylePortail>
  );
}
