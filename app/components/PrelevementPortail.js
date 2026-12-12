"use client";

// Prélèvement bancaire préautorisé au portail (copropriétaire ou locataire,
// lib/prelevements.js) : adhérer sur la page de Stripe, suivre, annuler.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { argent } from "@/lib/format";
import { STATUTS_DEBIT, libelleDebit } from "@/lib/prelevementCalculs";
import { Pastille } from "./StyleSection";
import { boutonPrincipal } from "@/app/elevage/ui";

const lienTexte = { background: "none", border: "none", padding: 0, cursor: "pointer", fontWeight: 700, fontSize: 12.5, fontFamily: "inherit" };

// url : route POST du portail ; cible : { uniteId } ou { bailId } (rien pour
// un abonnement) ; prelevement : celui de ce compte (en vérification ou
// actif), ou null ; feminin : accord de « quoi » (« vos factures … »)
export default function PrelevementPortail({ url, cible = {}, prelevement, quoi = "vos charges du mois", feminin = false, retour = null }) {
  const preleves = feminin ? "prélevées" : "prélevés";
  const router = useRouter();
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  async function envoyer(corps, redirection) {
    setErreur("");
    setEnCours(true);
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    if (!res?.ok) { setEnCours(false); return setErreur(data?.erreur || "Ça n'a pas fonctionné. Vérifiez votre connexion et réessayez."); }
    if (redirection && data.url) return void (window.location.href = data.url);
    setEnCours(false);
    router.refresh();
  }
  const cadre = { padding: "10px 12px", margin: "0 0 10px", borderRadius: 12, background: "var(--surface-alt)", border: "1px solid var(--border)", fontSize: 13.5 };

  if (prelevement?.statut === "ACTIF") {
    const debits = (prelevement.debits || []).filter((d) => d.montant > 0);
    return (
      <div style={cadre}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <span>✅ <strong>Prélèvement automatique actif</strong>{prelevement.sien ? (prelevement.banque ? ` · ${prelevement.banque}` : "") : ` · compte de ${prelevement.nom}`}
            <span style={{ display: "block", fontSize: 12.5, color: "var(--text-muted)" }}>{quoi[0].toUpperCase() + quoi.slice(1)} sont {preleves} le jour de l&apos;échéance ; votre banque vous avise de chaque débit.</span>
          </span>
          {prelevement.sien && <button type="button" disabled={enCours} style={{ ...lienTexte, color: "var(--danger)" }}
            onClick={() => window.confirm("Annuler le prélèvement automatique ? Aucun autre débit ne sera fait ; vous paierez autrement.") && envoyer({ action: "annuler", id: prelevement.id })}>
            {enCours ? "…" : "Annuler le prélèvement"}
          </button>}
        </div>
        {debits.length > 0 && (
          <div style={{ marginTop: 8, display: "grid", gap: 4 }}>
            {debits.map((d) => {
              const s = STATUTS_DEBIT.find((x) => x.code === d.statut);
              return (
                <div key={d.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12.5 }}>
                  <span>{argent(d.montant)} · {libelleDebit(d.periode)}</span>
                  <Pastille couleur={s?.couleur} fond={`${s?.couleur}22`}>{s?.label}</Pastille>
                </div>
              );
            })}
          </div>
        )}
        {erreur && <div role="alert" style={{ fontSize: 13, color: "var(--danger)", marginTop: 6 }}>{erreur}</div>}
      </div>
    );
  }
  if (prelevement?.statut === "VERIFICATION") {
    return (
      <div style={cadre}>
        🏦 <strong>Vérification de votre compte de banque en cours.</strong>
        <span style={{ display: "block", fontSize: 12.5, color: "var(--text-muted)" }}>Deux petits dépôts arrivent dans votre compte d&apos;ici 1 ou 2 jours ouvrables ; confirmez leurs montants avec le lien reçu par courriel de Stripe.</span>
      </div>
    );
  }
  if (retour === "reussi") {
    return (
      <div style={cadre}>
        ⏳ <strong>Adhésion reçue.</strong>
        <span style={{ display: "block", fontSize: 12.5, color: "var(--text-muted)" }}>Le prélèvement automatique s&apos;active dès que Stripe le confirme ; rechargez la page dans quelques minutes. Stripe vous envoie la confirmation de votre accord par courriel.</span>
      </div>
    );
  }
  return (
    <div style={{ ...cadre, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 14px" }}>
      <span style={{ flex: "1 1 220px" }}>
        🏦 <strong>Prélèvement automatique</strong> : {quoi} {preleves} dans votre compte de banque le jour de l&apos;échéance, sans y penser.
        <span style={{ display: "block", fontSize: 12.5, color: "var(--text-muted)" }}>Accord de débit préautorisé signé en ligne sur la page sécurisée de Stripe ; annulable en tout temps.</span>
      </span>
      <button type="button" onClick={() => envoyer(cible, true)} disabled={enCours} className="bouton-3d" style={{ ...boutonPrincipal, width: "auto", padding: "9px 16px", fontSize: 14 }}>
        {enCours ? "Ouverture…" : "Adhérer"}
      </button>
      {erreur && <span role="alert" style={{ flexBasis: "100%", fontSize: 13, color: "var(--danger)" }}>{erreur}</span>}
    </div>
  );
}
