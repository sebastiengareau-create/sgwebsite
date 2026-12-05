"use client";

// Signature enregistrée de la personne connectée (Mon compte → Ma
// signature, lib/signatureImmo.js, /api/moi/signature) : dessinée une fois,
// réutilisée d'un clic partout où l'on signe — baux, lettres et avis de
// l'Immobilier, ententes des Abonnements.

import { useState } from "react";
import CaseSignature from "./CaseSignature";
import { Erreur, champStyle, labelStyle, boutonPrincipal, useApi } from "../elevage/ui";

const DATE = new Intl.DateTimeFormat("fr-CA", { dateStyle: "long", timeZone: "America/Toronto" });

export default function MaSignature({ signature, nomDefaut }) {
  const { appeler, enCours, erreur, setErreur } = useApi();
  const [edition, setEdition] = useState(!signature);
  const [image, setImage] = useState(null);
  const [nom, setNom] = useState(signature?.nom || nomDefaut || "");

  async function enregistrer() {
    if (!image) return setErreur("Signe dans la case.");
    if (await appeler("/api/moi/signature", "POST", { image, nom })) setEdition(false);
  }
  async function supprimer() {
    if (!window.confirm("Effacer ta signature enregistrée ? Les documents déjà signés la gardent.")) return;
    if (await appeler("/api/moi/signature", "DELETE")) { setEdition(true); setImage(null); }
  }

  return (
    <div>
      <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "0 0 10px" }}>
        Dessine ta signature une fois : elle sert ensuite d'un clic, « ✍️ Signer avec ma signature », partout où tu signes un document dans l'appli (bail, lettre, avis, entente de service). Elle est à toi seul — chaque utilisateur a la sienne — et n'est montrée à personne ailleurs que sur les documents que tu signes.
      </p>
      {signature && !edition ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={signature.image} alt="Ma signature" style={{ display: "block", width: "100%", maxWidth: 340, height: "auto", background: "#fff", border: "1px solid var(--border)", borderRadius: 10 }} />
          <div style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "6px 0 10px" }}>Signée au nom de <strong style={{ color: "var(--text)" }}>{signature.nom}</strong>{signature.le ? ` · enregistrée le ${DATE.format(new Date(signature.le))}` : ""}</div>
          <Erreur texte={erreur} />
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
            <button type="button" onClick={() => setEdition(true)} style={lien}>Refaire ma signature</button>
            <button type="button" onClick={supprimer} disabled={enCours} style={{ ...lien, color: "var(--danger)" }}>Effacer</button>
          </div>
        </>
      ) : (
        <>
          <label style={labelStyle}>Nom qui accompagne la signature</label>
          <input value={nom} onChange={(e) => setNom(e.target.value)} maxLength={120} style={champStyle} />
          <label style={labelStyle}>Signe dans la case</label>
          <div style={{ maxWidth: 520 }}><CaseSignature onChange={setImage} /></div>
          <Erreur texte={erreur} />
          <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap", marginTop: 8 }}>
            <button type="button" onClick={enregistrer} disabled={enCours} className="bouton-3d" style={{ ...boutonPrincipal, width: "auto", padding: "9px 16px" }}>{enCours ? "…" : "Enregistrer ma signature"}</button>
            {signature && <button type="button" onClick={() => setEdition(false)} style={lien}>Annuler</button>}
          </div>
        </>
      )}
    </div>
  );
}

const lien = { background: "none", border: "none", cursor: "pointer", padding: 0, fontSize: 13, fontWeight: 700, color: "var(--accent)" };
