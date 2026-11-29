"use client";

import { useState } from "react";
import { LONGUEUR_NIV, nettoyerNiv, nivDepuisTexte, validerNiv } from "@/lib/vehicules";

// Fenêtre plein écran : photo de la plaquette du NIV (sous le pare-brise,
// côté conducteur), lue par reconnaissance de texte. Google Cloud Vision
// d'abord (/api/vehicules/niv/photo, avec la clé de Google — adresses) ;
// sans clé ou en cas d'erreur, Tesseract.js lit la photo dans le téléphone.
// Le NIV lu s'affiche, modifiable, et n'est inscrit qu'une fois confirmé.
const LARGEUR_MAX = 1600;
const CARACTERES_LUS = "ABCDEFGHJKLMNPRSTUVWXYZ0123456789IOQ"; // I, O, Q corrigés en 1 et 0

export default function PhotoNiv({ onNiv, onFermer }) {
  const [etat, setEtat] = useState({ etape: "photo" }); // photo | lecture | resultat
  const [apercu, setApercu] = useState("");
  const [niv, setNiv] = useState("");

  async function photoChoisie(e) {
    const fichier = e.target.files?.[0];
    e.target.value = "";
    if (!fichier) return;
    setEtat({ etape: "lecture", message: "Lecture du NIV…" });
    try {
      const canvas = await reduire(fichier);
      const jpeg = canvas.toDataURL("image/jpeg", 0.85);
      setApercu(jpeg);

      let resultat = null;
      let source = "google";
      const res = await fetch("/api/vehicules/niv/photo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: jpeg.split(",")[1] }),
      }).catch(() => null);
      const d = res ? await res.json().catch(() => ({})) : { releve: true };
      if (res && !res.ok && !d.releve) throw new Error(d.erreur || "Lecture impossible.");
      if (d.releve) {
        source = "telephone";
        setEtat({ etape: "lecture", message: "Lecture dans le téléphone… (quelques secondes)" });
        resultat = nivDepuisTexte(await lireDansTelephone(canvas));
      } else {
        resultat = d.niv ? { niv: d.niv, controle: d.controle } : null;
      }

      setNiv(resultat?.niv || "");
      setEtat({ etape: "resultat", trouve: !!resultat, controle: !!resultat?.controle, source });
    } catch (err) {
      setEtat({ etape: "resultat", trouve: false, erreur: err?.message || "Lecture impossible." });
    }
  }

  const nivPropre = nettoyerNiv(niv);
  const verif = validerNiv(nivPropre);
  const utilisable = nivPropre.length === LONGUEUR_NIV && !verif.erreur;

  return (
    <div role="dialog" aria-modal="true" style={fond}>
      <div style={{ width: "100%", maxWidth: 480 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, color: "#fff" }}>
          <strong style={{ fontSize: 15 }}>🔤 Photo de la plaquette du NIV</strong>
          <button onClick={onFermer} aria-label="Fermer" style={boutonFermer}>Fermer</button>
        </div>

        {apercu && (
          <img src={apercu} alt="Photo de la plaquette" style={{ width: "100%", maxHeight: "35vh", objectFit: "contain", borderRadius: 12, background: "#000", marginBottom: 10 }} />
        )}

        {etat.etape === "photo" && (
          <p style={texte}>
            Photographie la plaquette sous le pare-brise, côté conducteur, de près et bien droit. Évite les reflets :
            mets ta main ou ton ombre au-dessus si le soleil plombe.
          </p>
        )}

        {etat.etape === "lecture" && <p style={texte}>⏳ {etat.message}</p>}

        {etat.etape === "resultat" && (
          <div>
            {etat.trouve ? (
              <p style={{ ...texte, color: etat.controle ? "#9be3a6" : "#ffd27a" }}>
                {etat.controle
                  ? "✓ NIV lu — le chiffre de contrôle concorde. Compare-le quand même avec la plaquette."
                  : "⚠️ NIV lu, mais le chiffre de contrôle ne concorde pas : vérifie chaque caractère avec la plaquette et corrige au besoin."}
                {etat.source === "telephone" && " (lu dans le téléphone)"}
              </p>
            ) : (
              <p style={{ ...texte, color: "#ff9a8a" }}>
                {etat.erreur || "Aucun NIV lu sur la photo."} Reprends-la de plus près, sans reflet, ou tape le NIV ci-dessous.
              </p>
            )}
            <input
              value={niv}
              onChange={(e) => setNiv(nettoyerNiv(e.target.value).slice(0, LONGUEUR_NIV))}
              placeholder={`${LONGUEUR_NIV} caractères`}
              autoCapitalize="characters"
              spellCheck={false}
              style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.3)", background: "rgba(255,255,255,0.08)", color: "#fff", fontSize: 17, fontFamily: "monospace", letterSpacing: 2, boxSizing: "border-box" }}
            />
            <p style={{ ...texte, fontSize: 11.5, margin: "4px 0 10px" }}>
              {nivPropre.length}/{LONGUEUR_NIV} caractères{nivPropre && verif.erreur ? ` — ${verif.erreur}` : ""}
            </p>
            <button
              type="button"
              disabled={!utilisable}
              onClick={() => onNiv(nivPropre)}
              className="bouton-3d"
              style={{ width: "100%", padding: "12px", borderRadius: 8, fontWeight: 700, fontSize: 14, opacity: utilisable ? 1 : 0.5, marginBottom: 8 }}
            >
              Utiliser ce NIV
            </button>
          </div>
        )}

        {etat.etape !== "lecture" && (
          <label className="bouton-3d-sombre" style={{ display: "block", textAlign: "center", padding: "12px", borderRadius: 8, fontWeight: 700, fontSize: 14, cursor: "pointer" }}>
            📸 {etat.etape === "photo" ? "Prendre la photo" : "Reprendre la photo"}
            <input type="file" accept="image/*" capture="environment" onChange={photoChoisie} style={{ display: "none" }} />
          </label>
        )}
      </div>
    </div>
  );
}

// Photo ramenée à 1600 px de large au plus : assez pour lire la plaquette,
// assez léger pour l'envoyer.
async function reduire(fichier) {
  const url = URL.createObjectURL(fichier);
  try {
    const img = await new Promise((ok, echec) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => echec(new Error("Photo illisible."));
      i.src = url;
    });
    const ratio = Math.min(1, LARGEUR_MAX / img.naturalWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * ratio);
    canvas.height = Math.round(img.naturalHeight * ratio);
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Relève : Tesseract.js (chargé seulement au besoin, avec ses données
// d'anglais), limité aux caractères d'un NIV.
async function lireDansTelephone(canvas) {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng");
  try {
    await worker.setParameters({ tessedit_char_whitelist: CARACTERES_LUS, tessedit_pageseg_mode: "6" });
    const { data } = await worker.recognize(canvas);
    return data?.text || "";
  } finally {
    await worker.terminate();
  }
}

const fond = { position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.92)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 16, overflowY: "auto" };
const boutonFermer = { background: "none", border: "1px solid rgba(255,255,255,0.4)", color: "#fff", borderRadius: 8, padding: "6px 12px", fontSize: 13, cursor: "pointer" };
const texte = { color: "rgba(255,255,255,0.8)", fontSize: 13, margin: "0 0 10px" };
