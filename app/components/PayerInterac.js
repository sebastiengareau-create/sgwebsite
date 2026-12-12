"use client";

// Paiement par virement Interac au portail (copropriétaire ou locataire,
// lib/interac.js) : « Faire le virement » donne, prêts à copier, le courriel,
// le nom, le montant et le message, puis ouvre le site de la banque choisie
// (retenue sur l'appareil, BANQUES_INTERAC) avec le courriel déjà copié ;
// ensuite « J'ai envoyé le virement » — le gestionnaire le confirme quand
// l'argent est déposé.
import { useEffect, useState } from "react";
import { argent } from "@/lib/format";
import { STATUTS_INTERAC, BANQUES_INTERAC, montantACopier, texteVirement } from "@/lib/interacCalculs";
import { Pastille } from "./StyleSection";
import { champStyle, boutonPrincipal, Erreur } from "@/app/elevage/ui";

const aujourdhui = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date());
const jour = (d) => new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(d));

// url : route POST du portail ; cible : { uniteId } ou { bailId } ;
// declarations : celles de ce compte ; onDeclarations(liste) après l'envoi ;
// message : message suggéré du virement (messageVirement)
const CLE_BANQUE = "interac-banque";

// textes : { merci, avis } propres à la page (facture des Abonnements)
const TEXTES = {
  merci: "Merci ! Le paiement sera inscrit à votre compte dès que le virement sera reçu, et votre reçu vous sera envoyé.",
  avis: "Le virement se fait depuis votre banque ; cette déclaration avise seulement le gestionnaire.",
};

export default function PayerInterac({ interac, url, cible, solde, message: messageSuggere = "", declarations = [], onDeclarations, textes: textesPage }) {
  const textes = { ...TEXTES, ...textesPage };
  const [ouvert, setOuvert] = useState(false);
  const [virement, setVirement] = useState(false);
  const [banqueId, setBanqueId] = useState("");
  const [changerBanque, setChangerBanque] = useState(false);
  const [montant, setMontant] = useState(solde > 0 ? solde.toFixed(2).replace(".", ",") : "");
  const [date, setDate] = useState(aujourdhui());
  const [reference, setReference] = useState("");
  const [message, setMessage] = useState(messageSuggere);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const [merci, setMerci] = useState(false);
  const [copie, setCopie] = useState("");

  useEffect(() => {
    try { setBanqueId(localStorage.getItem(CLE_BANQUE) || ""); } catch { /* stockage refusé */ }
  }, []);
  const banque = BANQUES_INTERAC.find((b) => b.id === banqueId) || null;
  const montantVirement = montantACopier(solde > 0 ? solde : "");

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
    setMessage(messageSuggere);
    setVirement(false);
    onDeclarations?.(data.declarations || []);
  }
  async function copier(texte, cle = "courriel") {
    try { await navigator.clipboard.writeText(texte); setCopie(cle); setTimeout(() => setCopie((c) => (c === cle ? "" : c)), 2500); } catch { /* copie impossible */ }
  }
  // Ouvre la banque (lien, nouvel onglet) en copiant le courriel au passage
  function ouvrirBanque(b) {
    try { localStorage.setItem(CLE_BANQUE, b.id); } catch { /* stockage refusé */ }
    setBanqueId(b.id);
    setChangerBanque(false);
    copier(interac.courriel, "banque");
  }
  const lienCopie = { background: "none", border: "none", padding: 0, cursor: "pointer", color: "var(--accent)", fontWeight: 700, fontSize: 12.5, fontFamily: "inherit" };
  const ligneACopier = (cle, libelle, valeur, texte = valeur) => valeur ? (
    <div key={cle} style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 10px", borderRadius: 10, background: "var(--surface)", border: "1px solid var(--border)" }}>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: 11.5, color: "var(--text-muted)" }}>{libelle}</span>
        <strong style={{ wordBreak: "break-all" }}>{valeur}</strong>
      </span>
      <button type="button" onClick={() => copier(texte, cle)} className="bouton-3d" style={{ ...boutonPrincipal, width: "auto", padding: "6px 12px", fontSize: 13 }}>{copie === cle ? "✓ Copié" : "Copier"}</button>
    </div>
  ) : null;
  const titreEtape = (n, texte) => <div style={{ fontSize: 12.5, fontWeight: 800, margin: "10px 0 6px" }}>{n}. {texte}</div>;

  return (
    <div style={{ padding: "10px 12px", margin: "0 0 10px", borderRadius: 12, background: "var(--surface-alt)", border: "1px solid var(--border)", fontSize: 13.5 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 14px" }}>
        <span style={{ flex: "1 1 220px" }}>
          <strong>💸 Virement Interac</strong> à <strong style={{ wordBreak: "break-all" }}>{interac.courriel}</strong>
          {" "}<button type="button" onClick={() => copier(interac.courriel)} style={lienCopie}>{copie === "courriel" ? "✓ copié" : "Copier"}</button>
          {interac.beneficiaire && <span style={{ display: "block", fontSize: 12.5, color: "var(--text-muted)" }}>Bénéficiaire : {interac.beneficiaire}</span>}
          {interac.instructions && <span style={{ display: "block", fontSize: 12.5, color: "var(--text-muted)", whiteSpace: "pre-wrap" }}>{interac.instructions}</span>}
        </span>
        {!ouvert && (
          <span style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {!virement && (
              <button type="button" onClick={() => { setVirement(true); setMerci(false); }} className="bouton-3d" style={{ ...boutonPrincipal, width: "auto", padding: "9px 16px", fontSize: 14 }}>
                💸 Faire le virement
              </button>
            )}
            <button type="button" onClick={() => { setOuvert(true); setMerci(false); }} className={virement ? "bouton-3d" : undefined} style={virement ? { ...boutonPrincipal, width: "auto", padding: "9px 16px", fontSize: 14 } : { padding: "9px 14px", fontSize: 14, borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", cursor: "pointer", fontFamily: "inherit", fontWeight: 600 }}>
              J&apos;ai envoyé le virement
            </button>
          </span>
        )}
      </div>
      {virement && !ouvert && (
        <div style={{ marginTop: 6 }}>
          {titreEtape(1, "Copiez ces renseignements")}
          <div style={{ display: "grid", gap: 6 }}>
            {ligneACopier("courriel", "Courriel du destinataire", interac.courriel)}
            {ligneACopier("nom", "Nom du destinataire", interac.beneficiaire)}
            {ligneACopier("montant", "Montant", montantVirement && argent(Number(montantVirement)), montantVirement)}
            {ligneACopier("message", "Message (pour qu'on sache à quoi sert le virement)", messageSuggere)}
          </div>
          <button type="button" onClick={() => copier(texteVirement({ courriel: interac.courriel, beneficiaire: interac.beneficiaire, montant: montantVirement, message: messageSuggere }), "tout")} style={{ ...lienCopie, marginTop: 6 }}>
            {copie === "tout" ? "✓ Tout est copié" : "📋 Tout copier"}
          </button>
          {titreEtape(2, "Ouvrez votre banque")}
          {banque && !changerBanque ? (
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <a href={banque.url} target="_blank" rel="noopener noreferrer" onClick={() => ouvrirBanque(banque)} className="bouton-3d" style={{ ...boutonPrincipal, width: "auto", padding: "9px 16px", fontSize: 14, textDecoration: "none", display: "inline-block" }}>
                🏦 Ouvrir {banque.nom} ↗
              </a>
              <button type="button" onClick={() => setChangerBanque(true)} style={lienCopie}>Autre banque</button>
            </div>
          ) : (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {BANQUES_INTERAC.map((b) => (
                <a key={b.id} href={b.url} target="_blank" rel="noopener noreferrer" onClick={() => ouvrirBanque(b)} style={{ padding: "7px 12px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", textDecoration: "none", fontSize: 13, fontWeight: 600 }}>
                  {b.nom} ↗
                </a>
              ))}
            </div>
          )}
          {copie === "banque" && <div role="status" style={{ marginTop: 6, fontSize: 12.5, color: "var(--success)", fontWeight: 700 }}>✓ Courriel copié : collez-le comme destinataire du virement.</div>}
          <div style={{ marginTop: 6, fontSize: 12, color: "var(--text-muted)" }}>
            Dans votre banque (site ou appli) : <strong>Virement Interac</strong> → ajoutez le destinataire avec ce courriel, puis collez le montant et le message.
          </div>
          {titreEtape(3, "Revenez ici et cliquez « J'ai envoyé le virement »")}
          <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <button type="button" onClick={() => setVirement(false)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", fontFamily: "inherit", padding: 0 }}>Fermer</button>
          </div>
        </div>
      )}
      {merci && <div role="status" style={{ marginTop: 8, color: "var(--success)", fontWeight: 700 }}>{textes.merci}</div>}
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
          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{textes.avis}</div>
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
