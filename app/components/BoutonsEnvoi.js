"use client";

// « Courriel » et « Texto » côte à côte, pour envoyer quelque chose au client :
// son véhicule est prêt (AvisPret.js), sa soumission (ApercuSoumission.js). Le
// courriel ouvre d'abord le champ de l'adresse (celle du dossier,
// modifiable) ; envoyerCourriel(adresse) fait l'envoi et dit si c'est fait. Le
// texto passe par BoutonTexto (Messages ou Twilio).

import { useState } from "react";
import { numeroTexto } from "@/lib/textos";
import BoutonTexto from "./BoutonTexto";
import { Icone } from "./StyleSection";

const BOUTON = { flex: "1 1 0", minWidth: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "10px 12px", borderRadius: 10, fontSize: 13, fontWeight: 700 };

// texto : message, type, clientId, bonId (BoutonTexto) ; classe : boutons
// d'une autre allure, sans le style d'ici ; enCours : action demandée au serveur
export default function BoutonsEnvoi({ courriel: courrielDefaut, telephone, texto, envoyerCourriel, enCours, onTextoEnvoye, onTextoOuvert, noms = ["Par courriel", "Par texto"], titreCourriel, classe }) {
  const [ouvert, setOuvert] = useState(false);
  const [courriel, setCourriel] = useState(courrielDefaut || "");
  const taille = classe ? 17 : 16;
  const allure = (actif) => (classe ? { className: classe } : { className: actif ? "bouton-3d" : "bouton-3d-sombre", style: BOUTON });

  async function envoyer() {
    if (await envoyerCourriel(courriel.trim())) setOuvert(false);
  }

  return (
    <div className="envois" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      <button type="button" onClick={() => setOuvert((o) => !o)} disabled={!!enCours} aria-expanded={ouvert} title={titreCourriel} {...allure(ouvert)}>
        <Icone nom="courriel" taille={taille} /> {enCours === "courriel" ? "Envoi…" : noms[0]}
      </button>
      {numeroTexto(telephone) ? (
        <BoutonTexto telephone={telephone} {...texto} libelle={<><Icone nom="bulle" taille={taille} /> {noms[1]}</>} {...allure(false)} onEnvoye={onTextoEnvoye} onOuvert={onTextoOuvert} />
      ) : (
        <button type="button" disabled title="Aucun numéro de téléphone pour ce client" {...allure(false)} style={{ ...(classe ? {} : BOUTON), opacity: 0.5, cursor: "not-allowed" }}>
          <Icone nom="bulle" taille={taille} /> {noms[1]}
        </button>
      )}
      {ouvert && (
        <div style={{ flexBasis: "100%", display: "flex", gap: 6, flexWrap: "wrap" }}>
          <input
            type="email" placeholder="courriel@client.com" value={courriel} onChange={(e) => setCourriel(e.target.value)} autoFocus aria-label="Courriel du client"
            onKeyDown={(e) => { if (e.key === "Enter" && courriel.trim() && !enCours) envoyer(); }}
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
