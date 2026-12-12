import { obtenirInfosEntreprise, lignesEnteteEntreprise } from "@/lib/config";
import { factureAboParJeton, paiementEnLigneActif, modeTestStripe, verifierPaiementsOuverts } from "@/lib/paiementEnLigne";
import { nomPeriode, jourISO } from "@/lib/abonnementsCalculs";
import LogoClient from "../../components/LogoClient";
import PaiementClient from "../../payer/[jeton]/PaiementClient";
import InteracFacture from "./InteracFacture";
import { interacDuPortail, declarationsDeLaFacture } from "@/lib/interac";
import { messageVirement } from "@/lib/interacCalculs";

// Page publique de paiement d'une facture des Abonnements (FA-…) : le solde,
// le PDF, « Payer par carte » vers la page de paiement de Stripe
// (lib/paiementEnLigne.js, payerFactureAbo) et le virement Interac
// (lib/interac.js, réglage abo_interac). Protégée par le lien secret de
// la facture (courriel et PDF de la facture) ; jamais indexée.
export const metadata = { title: "Paiement de facture", robots: { index: false, follow: false } };

export default async function PagePaiementAbo(props) {
  const { jeton } = await props.params;
  const { paiement } = await props.searchParams;
  let [entreprise, f, actif] = await Promise.all([obtenirInfosEntreprise(), factureAboParJeton(jeton), paiementEnLigneActif()]);
  // Paiement fait mais avis de Stripe pas encore arrivé : vérifié ici
  if (f?.statut === "IMPAYEE" && actif && (await verifierPaiementsOuverts({ factureAboId: f.id }).catch(() => 0))) f = await factureAboParJeton(jeton);

  if (!f || f.statut === "ANNULEE") {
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

  const solde = Math.max(0, Math.round((f.total - f.montantPaye) * 100) / 100);
  const [interac, declarations] = f.statut === "IMPAYEE" ? await Promise.all([interacDuPortail("ABO"), declarationsDeLaFacture(f.id)]) : [null, []];
  const periode = f.periodeDebut ? nomPeriode(jourISO(f.periodeDebut), f.periodeFin && jourISO(f.periodeFin)) : "";
  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", padding: "20px 16px 40px" }}>
      <div style={{ maxWidth: 620, margin: "0 auto" }}>
        <header style={{ display: "flex", alignItems: "center", gap: 14, paddingBottom: 14, marginBottom: 18, borderBottom: "2px solid var(--text)" }}>
          <LogoClient alt={entreprise.nomEntreprise} width={84} height={56} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 18, fontWeight: 800 }}>{entreprise.nomEntreprise}</div>
            <div style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.45 }}>
              {lignesEnteteEntreprise(entreprise).map((l) => <div key={l}>{l}</div>)}
            </div>
          </div>
        </header>
        <PaiementClient
          jeton={jeton}
          api={`/api/paiement-en-ligne/abonnement/${jeton}`}
          retour={typeof paiement === "string" ? paiement : null}
          facture={{
            numero: f.numero, date: f.dateEmission, total: f.total, paye: f.montantPaye || 0,
            solde, payee: f.statut === "PAYEE",
            client: f.client.nom,
            detail: [f.abonnement?.titre, periode].filter(Boolean).join(" · "),
          }}
          actif={actif && solde >= 0.5}
          modeTest={actif && modeTestStripe()}
          telephone={entreprise.telephone}
        >
          {interac && (
            <InteracFacture
              jeton={jeton} interac={interac} solde={solde}
              message={messageVirement(`Facture ${f.numero}`, f.client.nom)}
              declarations={JSON.parse(JSON.stringify(declarations))}
            />
          )}
        </PaiementClient>
      </div>
    </div>
  );
}
