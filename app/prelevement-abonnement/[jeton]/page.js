import { obtenirInfosEntreprise, lignesEnteteEntreprise } from "@/lib/config";
import { abonnementParJetonPrelevement, prelevementOffert, prelevementAboPublic } from "@/lib/prelevements";
import { montantPeriode, FREQUENCES } from "@/lib/abonnementsCalculs";
import { argent } from "@/lib/format";
import LogoClient from "../../components/LogoClient";
import PrelevementPortail from "../../components/PrelevementPortail";

// Lien d'adhésion au prélèvement automatique d'un abonnement
// (lib/prelevements.js, module « ABO ») : copié ou envoyé par courriel depuis
// la fiche de l'abonnement. Le client y adhère (page de Stripe, accord de DPA
// « entreprise »), suit son adhésion et peut l'annuler. Protégée par le lien
// secret ; jamais indexée.
export const metadata = { title: "Prélèvement automatique", robots: { index: false, follow: false } };

function Verrou({ entreprise, texte }) {
  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, background: "var(--bg)" }}>
      <div style={{ maxWidth: 420, textAlign: "center", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 18, padding: 24 }}>
        <div style={{ fontSize: 34, marginBottom: 8 }}>🔒</div>
        <h1 style={{ fontSize: 20, margin: "0 0 10px" }}>{entreprise.nomEntreprise}</h1>
        <p style={{ fontSize: 14, margin: 0, color: "var(--text-muted)" }}>
          {texte} Communiquez avec nous{entreprise.telephone ? ` (${entreprise.telephone})` : ""}.
        </p>
      </div>
    </div>
  );
}

export default async function PageAdhesionPrelevement(props) {
  const { jeton } = await props.params;
  const { prelevement: retour } = await props.searchParams;
  const [entreprise, abo] = await Promise.all([obtenirInfosEntreprise(), abonnementParJetonPrelevement(jeton)]);
  if (!abo) return <Verrou entreprise={entreprise} texte="Ce lien n'est plus valide." />;
  const [offert, prelevement] = await Promise.all([prelevementOffert("ABO"), prelevementAboPublic(abo.id)]);
  if (!prelevement && (abo.statut !== "ACTIF" || !offert)) {
    return <Verrou entreprise={entreprise} texte={abo.statut !== "ACTIF" ? "Cet abonnement n'est plus actif." : "Le prélèvement automatique n'est pas offert pour l'instant."} />;
  }
  const frequence = FREQUENCES.find((x) => x.code === abo.frequence) || FREQUENCES[0];
  const montant = montantPeriode(abo.lignes);
  const points = [
    "Vous entrez votre compte de banque sur la page sécurisée de Stripe, notre service de paiement : vos informations bancaires ne passent pas par nous.",
    "Vous signez en ligne l'accord de débit préautorisé (DPA) ; Stripe vous en envoie la confirmation par courriel.",
    "Chaque facture de votre abonnement est ensuite prélevée à sa date d'échéance — le solde de la facture, rien d'autre. Vous recevez la facture d'avance, puis votre reçu.",
    "Vous pouvez l'annuler en tout temps, ici ou en communiquant avec nous.",
  ];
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
        <h1 style={{ fontSize: 22, margin: "0 0 6px" }}>Prélèvement automatique</h1>
        <div style={{ fontSize: 14, marginBottom: 16 }}>
          <div style={{ fontWeight: 700 }}>{abo.client.nom}</div>
          <div style={{ color: "var(--text-muted)" }}>
            {abo.titre}{montant > 0 ? ` · ${argent(montant)} par ${frequence.court}, avant taxes` : ""}
          </div>
        </div>
        <div style={{ background: "var(--surface)", border: "1.5px solid color-mix(in srgb, var(--marque) 45%, var(--border))", borderRadius: 16, padding: "14px 16px", marginBottom: 16, boxShadow: "0 8px 20px color-mix(in srgb, var(--marque) 12%, transparent)" }}>
          <div style={{ fontSize: 15, fontWeight: 800, marginBottom: 6 }}>Comment ça marche</div>
          <ol style={{ margin: 0, paddingLeft: 20, fontSize: 13.5, lineHeight: 1.6 }}>
            {points.map((p) => <li key={p}>{p}</li>)}
          </ol>
        </div>
        <PrelevementPortail
          url={`/api/prelevement-abonnement/${jeton}`}
          prelevement={prelevement ? JSON.parse(JSON.stringify(prelevement)) : null}
          quoi="vos factures d'abonnement" feminin
          retour={typeof retour === "string" ? retour : null}
        />
        {retour === "annule" && !prelevement && (
          <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "4px 0 0" }}>Adhésion abandonnée : rien n&apos;a été enregistré. Vous pouvez recommencer quand vous voulez.</p>
        )}
      </div>
    </div>
  );
}
