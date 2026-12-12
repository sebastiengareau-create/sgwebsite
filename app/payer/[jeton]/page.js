import { obtenirInfosEntreprise, lignesEnteteEntreprise } from "@/lib/config";
import { libelleVehicule } from "@/lib/vehicules";
import { soldeFacture } from "@/lib/paiementsFactures";
import { factureParJeton, paiementEnLigneActif, modeTestStripe, verifierPaiementsOuverts } from "@/lib/paiementEnLigne";
import { estVr as CLIENT_VR } from "@/lib/client";
import { argent } from "@/lib/format";
import { momentQuebec } from "@/lib/immobilierVisuel";
import { SECTEUR } from "@/lib/marque";
import { VARIANTE_SECTEUR } from "../../components/BandeauSection";
import { StylePortail } from "../../components/EnTetePortail";
import EnTeteDocument, { PiedDocument } from "../../components/EnTeteDocument";
import PaiementClient from "./PaiementClient";

// Page publique de paiement d'une facture : le solde, le PDF, et « Payer par
// carte » vers la page de paiement de Stripe (lib/paiementEnLigne.js).
// Protégée par le lien secret de la facture ; jamais indexée.
export const metadata = { title: "Paiement de facture", robots: { index: false, follow: false } };

export default async function PagePaiement(props) {
  const { jeton } = await props.params;
  const { paiement } = await props.searchParams;
  let [entreprise, facture, actif] = await Promise.all([obtenirInfosEntreprise(), factureParJeton(jeton), paiementEnLigneActif()]);
  // Paiement fait mais avis de Stripe pas encore arrivé : vérifié ici
  if (facture && facture.statut !== "ANNULEE" && actif && (await verifierPaiementsOuverts({ factureId: facture.id }).catch(() => 0))) facture = await factureParJeton(jeton);

  if (!facture || facture.statut === "ANNULEE") {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, background: "var(--bg)" }}>
        <div style={{ maxWidth: 420, textAlign: "center", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 18, padding: 24 }}>
          <div style={{ fontSize: 34, marginBottom: 8 }}>🔒</div>
          <h1 style={{ fontSize: 20, margin: "0 0 10px" }}>{entreprise.nomEntreprise}</h1>
          <p style={{ fontSize: 14, margin: 0, color: "var(--text-muted)" }}>
            Ce lien n&apos;est plus valide. Communiquez avec nous{entreprise.telephone ? ` (${entreprise.telephone})` : ""}.
          </p>
        </div>
      </div>
    );
  }

  // En-tête des portails, aux couleurs de l'installation : le véhicule de la
  // facture, prêt dans la cour
  const client = (facture.bon.clientNomAffiche || "").trim() || facture.bon.client.nom;
  const vehicule = facture.bon.vehicule ? libelleVehicule(facture.bon.vehicule) : "";
  const solde = soldeFacture(facture);
  const reglee = facture.statut === "PAYEE" || paiement === "reussi";
  return (
    <StylePortail variante={VARIANTE_SECTEUR} couleur={SECTEUR.couleur}>
      <div className="portail-page" style={{ maxWidth: 620 }}>
        <EnTeteDocument
          entreprise={{ nom: entreprise.nomEntreprise, telephone: entreprise.telephone, courriel: entreprise.courriel }}
          espace="Paiement de facture" badge="💳 FACTURE" cle="payer"
          visuel={{ ...momentQuebec(), prenom: String(client || "").trim().split(/\s+/)[0] || "" }}
          phrase={reglee ? `Merci ! La facture ${facture.numero} est payée.` : `Facture ${facture.numero} : il reste ${argent(solde)} à payer.`}
          puces={[reglee ? "✅ Payée" : `💳 ${argent(solde)} à payer`, `🧾 Facture ${facture.numero}`, vehicule && `${CLIENT_VR ? "🚐" : "🚗"} ${vehicule}`].filter(Boolean)}
          vehicule={{ cle: facture.bon.vehicule?.id || facture.bon.id, etat: "PRET", texte: vehicule }}
        />
        <PaiementClient
          jeton={jeton}
          retour={typeof paiement === "string" ? paiement : null}
          facture={{
            numero: facture.numero, date: facture.dateEmission, total: facture.totalAvecTaxes, paye: facture.montantPaye || 0,
            solde: soldeFacture(facture), payee: facture.statut === "PAYEE",
            client: (facture.bon.clientNomAffiche || "").trim() || facture.bon.client.nom,
            vehicule: facture.bon.vehicule ? libelleVehicule(facture.bon.vehicule) : "",
          }}
          actif={actif}
          modeTest={actif && modeTestStripe()}
          telephone={entreprise.telephone}
        />
        <PiedDocument nom={entreprise.nomEntreprise} lignes={lignesEnteteEntreprise(entreprise)} />
      </div>
    </StylePortail>
  );
}
