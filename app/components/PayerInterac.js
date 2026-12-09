"use client";

// Paiement par virement Interac au portail (copropriétaire ou locataire,
// lib/interac.js) : où envoyer le virement, puis « J'ai envoyé le virement »
// — le gestionnaire le confirme quand l'argent est déposé.
import { useState } from "react";
import { argent } from "@/lib/format";
import { STATUTS_INTERAC } from "@/lib/interacCalculs";
import { Pastille } from "./StyleSection";
import { champStyle, boutonPrincipal, Erreur } from "@/app/elevage/ui";

const aujourdhui = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date());
const jour = (d) => new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(d));

// url : route POST du portail ; cible : { uniteId } ou { bailId } ;
// declarations : celles de ce compte ; onDeclarations(liste) après l'envoi
export default function PayerInterac({ interac, url, cible, solde, declarations = [], onDeclarations }) {
  const [ouvert, setOuvert] = useState(false);
  const [montant, setMontant] = useState(solde > 0 ? solde.toFixed(2).replace(".", ",") : "");
  const [date, setDate] = useState(aujourdhui());
  const [reference, setReference] = useState("");
  const [message, setMessage] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const [merci, setMerci] = useState(false);
  const [copie, setCopie] = useState(false);

  async function envoyer() {
    setErreur("");
    setEnCours(true);
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...cible, montant, dateEnvoi: date, reference, message }) }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setEnCours(false);
    if (!res?.ok) return setErreur(data?.erreur || "L'envoi n'a pas fonctionné. Vérifiez votre connexion et réessayez.");
    setMerci(true);
    setOuvert(false);
    setReference("");
    setMessage("");
    onDeclarations?.(data.declarations || []);
  }
  async function copier() {
    try { await navigator.clipboard.writeText(interac.courriel); setCopie(true); setTimeout(() => setCopie(false), 2000); } catch { /* copie impossible */ }
  }

  return (
    <div style={{ padding: "10px 12px", margin: "0 0 10px", borderRadius: 12, background: "var(--surface-alt)", border: "1px solid var(--border)", fontSize: 13.5 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 14px" }}>
        <span style={{ flex: "1 1 220px" }}>
          <strong>💸 Virement Interac</strong> à <strong style={{ wordBreak: "break-all" }}>{interac.courriel}</strong>
          {" "}<button type="button" onClick={copier} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", color: "var(--accent)", fontWeight: 700, fontSize: 12.5, fontFamily: "inherit" }}>{copie ? "✓ copié" : "Copier"}</button>
          {interac.beneficiaire && <span style={{ display: "block", fontSize: 12.5, color: "var(--text-muted)" }}>Bénéficiaire : {interac.beneficiaire}</span>}
          {interac.instructions && <span style={{ display: "block", fontSize: 12.5, color: "var(--text-muted)", whiteSpace: "pre-wrap" }}>{interac.instructions}</span>}
        </span>
        {!ouvert && (
          <button type="button" onClick={() => { setOuvert(true); setMerci(false); }} className="bouton-3d" style={{ ...boutonPrincipal, width: "auto", padding: "9px 16px", fontSize: 14 }}>
            J&apos;ai envoyé le virement
          </button>
        )}
      </div>
      {merci && <div role="status" style={{ marginTop: 8, color: "var(--success)", fontWeight: 700 }}>Merci ! Le paiement sera inscrit à votre compte dès que le virement sera reçu, et votre reçu vous sera envoyé.</div>}
      {ouvert && (
        <div style={{ marginTop: 10, display: "grid", gap: 6 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 8 }}>
            <label style={{ fontSize: 12.5, fontWeight: 700 }}>Montant envoyé<input value={montant} onChange={(e) => setMontant(e.target.value)} inputMode="decimal" style={champStyle} /></label>
            <label style={{ fontSize: 12.5, fontWeight: 700 }}>Date de l&apos;envoi<input type="date" value={date} max={aujourdhui()} onChange={(e) => setDate(e.target.value)} style={champStyle} /></label>
            <label style={{ fontSize: 12.5, fontWeight: 700 }}>N° de référence (facultatif)<input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="ex. CA1MRx9…" style={champStyle} /></label>
          </div>
          <label style={{ fontSize: 12.5, fontWeight: 700 }}>Message (facultatif)<input value={message} onChange={(e) => setMessage(e.target.value)} style={champStyle} /></label>
          <Erreur texte={erreur} />
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <button type="button" onClick={envoyer} disabled={enCours} className="bouton-3d" style={{ ...boutonPrincipal, width: "auto", padding: "9px 16px", fontSize: 14 }}>{enCours ? "Envoi…" : "Déclarer le virement"}</button>
            <button type="button" onClick={() => setOuvert(false)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", fontFamily: "inherit" }}>Annuler</button>
          </div>
          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Le virement se fait depuis votre banque ; cette déclaration avise seulement le gestionnaire.</div>
        </div>
      )}
      {declarations.length > 0 && (
        <div style={{ marginTop: 8, display: "grid", gap: 4 }}>
          {declarations.map((d) => {
            const s = STATUTS_INTERAC.find((x) => x.code === d.statut);
            return (
              <div key={d.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12.5, flexWrap: "wrap" }}>
                <span>{argent(d.montant)} envoyé le {jour(d.dateEnvoi)}{d.statut === "REFUSEE" && d.motif ? ` — ${d.motif}` : ""}</span>
                <Pastille couleur={s?.couleur} fond={`${s?.couleur}22`}>{s?.label}</Pastille>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
