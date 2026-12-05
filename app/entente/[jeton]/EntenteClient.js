"use client";

import { useState } from "react";
import CaseSignature from "@/app/components/CaseSignature";

const DATE_HEURE = new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Toronto" });

// Entente de service à lire, puis signer ou refuser
export default function EntenteClient({ jeton, entente, telephone }) {
  const [statut, setStatut] = useState(entente.statut);
  const [nom, setNom] = useState(entente.signataireNom || "");
  const [signature, setSignature] = useState(null);
  const [consentement, setConsentement] = useState(false);
  const [note, setNote] = useState("");
  const [refusOuvert, setRefusOuvert] = useState(false);
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [reponduLe, setReponduLe] = useState(entente.reponduLe);
  const aRepondre = statut === "ENVOYEE";
  const lienPdf = `/api/entente/${jeton}`;

  async function envoyer(action) {
    setErreur("");
    if (action === "SIGNER") {
      if (!nom.trim()) return setErreur("Entrez votre nom.");
      if (!signature) return setErreur("Signez dans la case.");
      if (!consentement) return setErreur("Cochez la case de consentement.");
    }
    setEnCours(true);
    const res = await fetch(lienPdf, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, nom, signature, consentement, note }),
    }).catch(() => null);
    setEnCours(false);
    if (!res?.ok) {
      const data = await res?.json().catch(() => ({}));
      return setErreur(data?.erreur || "Envoi impossible. Vérifiez votre connexion et réessayez.");
    }
    setReponduLe(new Date().toISOString());
    setStatut(action === "SIGNER" ? "SIGNEE" : "REFUSEE");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div>
      {statut === "SIGNEE" && (
        <Bandeau couleur="var(--success)" titre="Entente signée — merci !">
          Signée par {entente.nomInscrit || nom}{reponduLe ? ` le ${DATE_HEURE.format(new Date(reponduLe))}` : ""}. Votre copie signée vous est envoyée par courriel ; vous pouvez aussi la télécharger ci-dessous.
        </Bandeau>
      )}
      {statut === "REFUSEE" && (
        <Bandeau couleur="var(--danger)" titre="Entente refusée">
          Votre réponse a été transmise{reponduLe ? ` le ${DATE_HEURE.format(new Date(reponduLe))}` : ""}. Pour en discuter{telephone ? `, appelez au ${telephone}` : ", communiquez avec nous"}.
        </Bandeau>
      )}

      <h1 style={{ fontSize: 22, margin: "0 0 4px" }}>{entente.titre}</h1>
      <div style={{ fontSize: 13.5, color: "var(--text-muted)", marginBottom: 12 }}>{entente.client}</div>

      <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 14, padding: "16px 18px", marginBottom: 12, fontSize: 14, lineHeight: 1.6, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
        {entente.contenu}
      </div>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", justifyContent: "center", marginBottom: 18 }}>
        <a href={lienPdf} target="_blank" rel="noreferrer" style={lien}>📄 {statut === "SIGNEE" ? "Copie signée en PDF" : "Lire en PDF"}</a>
        <a href={`${lienPdf}?telecharger`} style={lien}>⬇️ Télécharger</a>
      </div>
      {entente.fournisseur && (
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 4 }}>
            Déjà signée pour {entente.fournisseur.entreprise} par {entente.fournisseur.nom}{entente.fournisseur.le ? ` le ${DATE_HEURE.format(new Date(entente.fournisseur.le))}` : ""}
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={entente.fournisseur.signature} alt={`Signature de ${entente.fournisseur.nom}`} style={{ display: "block", width: "100%", maxWidth: 280, height: "auto", background: "#fff", border: "1px solid var(--border)", borderRadius: 10 }} />
        </div>
      )}
      {statut === "SIGNEE" && entente.empreinteSignee && (
        <p style={{ fontSize: 11.5, color: "var(--text-muted)", textAlign: "center", margin: "-8px 0 18px", overflowWrap: "anywhere" }}>
          Empreinte SHA-256 de la copie signée : <code>{entente.empreinteSignee}</code>
        </p>
      )}
      {statut === "SIGNEE" && (entente.signature || signature) && (
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 4 }}>Signature de {entente.nomInscrit || nom}</div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={entente.signature || signature} alt="Signature" style={{ display: "block", width: "100%", maxWidth: 360, height: "auto", background: "#fff", border: "1px solid var(--border)", borderRadius: 10 }} />
        </div>
      )}

      {aRepondre && (
        <div>
          <h2 style={{ fontSize: 17, margin: "0 0 10px" }}>Signer l&apos;entente</h2>
          <label style={etiquette}>Votre nom</label>
          <input value={nom} onChange={(e) => setNom(e.target.value)} autoComplete="name" style={champ} />
          <label style={etiquette}>Votre signature</label>
          <CaseSignature onChange={setSignature} />
          <label style={etiquette}>Message (facultatif)</label>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={1000} style={{ ...champ, resize: "vertical", fontFamily: "inherit" }} />
          <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 13.5, marginBottom: 14, cursor: "pointer" }}>
            <input type="checkbox" checked={consentement} onChange={(e) => setConsentement(e.target.checked)} style={{ width: 20, height: 20, flexShrink: 0, accentColor: "var(--success)" }} />
            <span>J&apos;ai lu l&apos;entente au complet, j&apos;ai l&apos;autorité pour la signer au nom de {entente.client}, et je consens à la signer électroniquement. Ma signature électronique a la même valeur que ma signature à la main.</span>
          </label>
          {erreur && <p role="alert" style={{ color: "var(--danger)", fontSize: 13.5, margin: "0 0 10px" }}>{erreur}</p>}
          <button onClick={() => envoyer("SIGNER")} disabled={enCours} style={{ width: "100%", padding: 15, borderRadius: 14, border: "none", background: "var(--success)", color: "#fff", fontSize: 16, fontWeight: 800, cursor: "pointer" }}>
            {enCours ? "Envoi…" : "Signer l'entente"}
          </button>
          {refusOuvert ? (
            <div style={{ marginTop: 16, padding: 14, border: "1px solid var(--danger)", borderRadius: 14 }}>
              <p style={{ fontSize: 13.5, margin: "0 0 10px" }}>Refuser de signer ? Dites-nous pourquoi dans le message plus haut : nous pourrons corriger l&apos;entente.</p>
              <div style={{ display: "flex", gap: 8 }}>
                <button onClick={() => envoyer("REFUSER")} disabled={enCours} style={{ ...boutonSecondaire, flex: 1, borderColor: "var(--danger)", color: "var(--danger)" }}>Oui, refuser</button>
                <button onClick={() => setRefusOuvert(false)} disabled={enCours} style={{ ...boutonSecondaire, flex: 1 }}>Annuler</button>
              </div>
            </div>
          ) : (
            <button onClick={() => setRefusOuvert(true)} style={{ ...boutonSecondaire, width: "100%", marginTop: 14, color: "var(--text-muted)" }}>Refuser de signer</button>
          )}
        </div>
      )}
      <p style={{ fontSize: 12, color: "var(--text-muted)", textAlign: "center", margin: "24px 0 0" }}>🔒 Ce lien vous est personnel : ne le partagez pas.</p>
    </div>
  );
}

function Bandeau({ couleur, titre, children }) {
  return (
    <div role="status" style={{ border: `1px solid ${couleur}`, borderLeft: `5px solid ${couleur}`, borderRadius: 12, padding: "12px 14px", marginBottom: 16, background: "var(--surface)" }}>
      <div style={{ fontSize: 15.5, fontWeight: 800, color: couleur }}>{titre}</div>
      <div style={{ fontSize: 13.5, marginTop: 3 }}>{children}</div>
    </div>
  );
}

const lien = { fontSize: 13.5, fontWeight: 700, color: "var(--accent-ombre)" };
const etiquette = { display: "block", fontSize: 12.5, color: "var(--text-muted)", marginBottom: 4 };
const champ = {
  width: "100%", padding: "12px 12px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface)",
  color: "var(--text)", fontSize: 16, marginBottom: 12, boxSizing: "border-box",
};
const boutonSecondaire = {
  padding: 12, borderRadius: 12, border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", fontSize: 14, fontWeight: 700, cursor: "pointer",
};
