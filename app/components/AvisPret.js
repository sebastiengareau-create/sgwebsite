"use client";

// Aviser le client que son véhicule est prêt : sur la fiche du bon
// (BonDetailClient.js) et dans l'aperçu de l'accueil (ApercuBon.js)

import { useState } from "react";
import { dateCourteQuebec, heureQuebec } from "@/lib/regroupementDates";
import { MESSAGES_TEXTO, numeroTexto } from "@/lib/textos";
import { libelleVehicule } from "@/lib/vehicules";
import BoutonTexto from "./BoutonTexto";
import { Icone } from "./StyleSection";

// Ligne d'état sous la carte « Véhicule prêt » : à qui et comment le client a
// été avisé (BonTravail.avisPretLe / avisPretA — courriel, « texto au … »,
// « texto du téléphone »).
export function etatAvisPret(bon) {
  if (!bon.avisPretLe) return "Client pas encore avisé";
  const a = bon.avisPretA || "";
  const parTexto = /^texto/i.test(a);
  const moyen = parTexto ? " par texto" : a ? " par courriel" : "";
  const detail = parTexto ? a.replace(/^texto\s*/i, "") : a;
  return `Client avisé${moyen} le ${dateCourteQuebec(bon.avisPretLe)} à ${heureQuebec(bon.avisPretLe)}${detail ? ` (${detail})` : ""}`;
}

// Deux boutons côte à côte, « 📧 Par courriel » et « 💬 Par texto », pour
// aviser le client que son véhicule est prêt. Le courriel ouvre d'abord le
// champ de l'adresse (celle du dossier, modifiable) ; envoyerCourriel(adresse)
// fait l'envoi. Le texto passe par BoutonTexto (Messages ou Twilio).
export function BoutonsAvisPret({ bon, nomEntreprise, envoyerCourriel, enCours, onTextoEnvoye, onTextoOuvert }) {
  const [courrielOuvert, setCourrielOuvert] = useState(false);
  const [courriel, setCourriel] = useState(bon.client.courriel || "");
  const aTelephone = !!numeroTexto(bon.client.telephone);
  const bouton = { flex: "1 1 0", minWidth: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "10px 12px", borderRadius: 10, fontSize: 13, fontWeight: 700 };

  async function envoyer() {
    const ok = await envoyerCourriel(courriel.trim());
    if (ok) setCourrielOuvert(false);
  }

  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      <button
        type="button" onClick={() => setCourrielOuvert((o) => !o)} disabled={!!enCours}
        aria-expanded={courrielOuvert} title="Courriel au client : son véhicule est prêt"
        className={courrielOuvert ? "bouton-3d" : "bouton-3d-sombre"} style={bouton}
      >
        <Icone nom="courriel" taille={16} /> {enCours === "courriel" ? "Envoi…" : "Par courriel"}
      </button>
      {aTelephone ? (
        <BoutonTexto
          telephone={bon.client.telephone}
          message={MESSAGES_TEXTO.vehiculePret({ nom: bon.clientNomAffiche || bon.client.nom, vehicule: bon.vehicule ? libelleVehicule(bon.vehicule) : "", nomEntreprise })}
          libelle={<><Icone nom="bulle" taille={16} /> Par texto</>}
          className="bouton-3d-sombre" style={bouton}
          type="VEHICULE_PRET" bonId={bon.id} clientId={bon.clientId}
          onEnvoye={onTextoEnvoye} onOuvert={onTextoOuvert}
        />
      ) : (
        <button type="button" disabled title="Aucun numéro de téléphone au dossier du client" className="bouton-3d-sombre" style={{ ...bouton, opacity: 0.5, cursor: "not-allowed" }}>
          <Icone nom="bulle" taille={16} /> Par texto
        </button>
      )}
      {courrielOuvert && (
        <div style={{ flexBasis: "100%", display: "flex", gap: 6, flexWrap: "wrap" }}>
          <input
            type="email" placeholder="courriel@client.com" value={courriel} onChange={(e) => setCourriel(e.target.value)} autoFocus
            aria-label="Courriel du client"
            style={{ flex: "1 1 200px", minWidth: 0, padding: "8px 10px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", fontSize: 13 }}
          />
          <button type="button" onClick={envoyer} disabled={!courriel.trim() || !!enCours} className="bouton-3d" style={{ padding: "8px 14px", borderRadius: 8, fontSize: 13, fontWeight: 700 }}>
            {enCours === "courriel" ? "Envoi…" : "Envoyer"}
          </button>
        </div>
      )}
    </div>
  );
}
