import { obtenirInfosEntreprise, lignesEnteteEntreprise } from "@/lib/config";
import { factureAboParJeton, paiementEnLigneActif, modeTestStripe, verifierPaiementsOuverts } from "@/lib/paiementEnLigne";
import { nomPeriode, jourISO } from "@/lib/abonnementsCalculs";
import LogoClient from "../../components/LogoClient";
import PaiementClient from "../../payer/[jeton]/PaiementClient";
import InteracFacture from "./InteracFacture";
import { interacDuPortail, declarationsDeLaFacture } from "@/lib/interac";
import { messageVirement } from "@/lib/interacCalculs";
import { prelevementOffert, prelevementAboPublic, etatPrelevementDeFacture } from "@/lib/prelevements";
import { argent } from "@/lib/format";
import PrelevementPortail from "../../components/PrelevementPortail";

const DATE = new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const dateLongue = (j) => DATE.format(new Date(`${j}T12:00:00Z`));

// Avis du prélèvement automatique de la facture (etatPrelevementFacture)
function avisPrelevement(etat, solde) {
  if (!etat) return null;
  const compte = etat.banque ? ` (${etat.banque})` : "";
  if (etat.code === "PREVU") return { couleur: "#2F6FB0", titre: `🏦 Prélèvement automatique le ${dateLongue(etat.date)}`, texte: `Le solde de ${argent(solde)} sera prélevé dans votre compte de banque${compte} à l'échéance : rien à faire. Vous pouvez aussi la payer maintenant ci-dessous.` };
  if (etat.code === "EN_COURS") return { couleur: "#2F6FB0", titre: "🏦 Prélèvement en cours", texte: `${argent(etat.debit.montant)} prélevés le ${dateLongue(etat.date)} dans votre compte de banque${compte}. La facture sera marquée payée dès que votre banque le confirme (quelques jours ouvrables) : rien à faire.` };
  if (etat.code === "ECHOUE") return { couleur: "var(--danger)", titre: "Prélèvement refusé par votre banque", texte: `Le prélèvement du ${dateLongue(etat.date)} n'a pas passé. Payez le solde ci-dessous, ou communiquez avec nous pour qu'il soit repris.` };
  if (etat.code === "HORS") return { couleur: "var(--text-muted)", titre: "Pas prélevée automatiquement", texte: "Cette facture était échue avant votre adhésion au prélèvement automatique : payez-la ci-dessous, ou demandez-nous de la prélever." };
  return null;
}

// Page publique de paiement d'une facture des Abonnements (FA-…) : le solde,
// le PDF, « Payer par carte » vers la page de paiement de Stripe
// (lib/paiementEnLigne.js, payerFactureAbo) et le virement Interac
// (lib/interac.js, réglage abo_interac). Protégée par le lien secret de
// la facture (courriel et PDF de la facture) ; jamais indexée.
export const metadata = { title: "Paiement de facture", robots: { index: false, follow: false } };

export default async function PagePaiementAbo(props) {
  const { jeton } = await props.params;
  const { paiement, prelevement: retourPrelevement } = await props.searchParams;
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
  // Prélèvement automatique de l'abonnement : où en est cette facture, et
  // l'adhésion offerte (abonnement actif) ou suivie
  const [offert, prelevement, etatPrelevement] = f.abonnementId
    ? await Promise.all([prelevementOffert("ABO"), prelevementAboPublic(f.abonnementId), etatPrelevementDeFacture(f)])
    : [false, null, null];
  const enCours = etatPrelevement?.code === "EN_COURS";
  const blocPrelevement = prelevement || (offert && f.abonnement?.statut === "ACTIF");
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
          avis={avisPrelevement(etatPrelevement, solde)}
          masquerPaiement={enCours}
        >
          {interac && (
            <InteracFacture
              jeton={jeton} interac={interac} solde={solde}
              message={messageVirement(`Facture ${f.numero}`, f.client.nom)}
              declarations={JSON.parse(JSON.stringify(declarations))}
            />
          )}
        </PaiementClient>
        {blocPrelevement && (
          <div style={{ marginTop: 22 }}>
            <PrelevementPortail
              url={`/api/paiement-en-ligne/abonnement/${jeton}/prelevement`}
              prelevement={prelevement ? JSON.parse(JSON.stringify(prelevement)) : null}
              quoi="vos factures d'abonnement" feminin
              retour={typeof retourPrelevement === "string" ? retourPrelevement : null}
            />
          </div>
        )}
      </div>
    </div>
  );
}
