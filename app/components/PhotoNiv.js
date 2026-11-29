"use client";

import { useEffect, useRef, useState } from "react";
import { LONGUEUR_NIV, nettoyerNiv, nivDepuisTexte, validerNiv } from "@/lib/vehicules";

// Fenêtre plein écran : lecture du NIV sur la plaquette du pare-brise (côté
// conducteur). La caméra s'ouvre avec une bande à viser ; seule la bande est
// lue — le reste du pare-brise (autocollants, marques du verre) donnerait de
// faux NIV. Google Cloud Vision d'abord (/api/vehicules/niv/photo, clé de
// Google — adresses) ; sans clé ou en cas d'erreur, Tesseract.js lit la bande
// dans le téléphone, agrandie, en noir et blanc, à l'endroit et inversée
// (plaquette foncée, caractères pâles). Le NIV lu s'affiche, modifiable, et
// n'est inscrit qu'une fois confirmé. Sans caméra en direct : photo ordinaire.
// actionSecondaire { libelle, onClick } : bouton au bas de la fenêtre (le
// code-barres de la porte, dans le formulaire du véhicule).
const CARACTERES_LUS = "ABCDEFGHJKLMNPRSTUVWXYZ0123456789IOQ"; // I, O, Q corrigés en 1 et 0
// Bande à viser, en fraction du cadre de la vidéo
const BANDE = { x: 0.05, y: 0.4, l: 0.9, h: 0.2 };
const MARGE = 0.35; // marge lue autour de la bande, en fraction de sa hauteur

export default function PhotoNiv({ onNiv, onFermer, actionSecondaire }) {
  const videoRef = useRef(null);
  const cadreRef = useRef(null);
  const fluxRef = useRef(null);
  const [camera, setCamera] = useState("demarrage"); // demarrage | prete | absente
  const [etat, setEtat] = useState({ etape: "visee" }); // visee | lecture | resultat
  const [apercu, setApercu] = useState("");
  const [niv, setNiv] = useState("");

  useEffect(() => {
    let annule = false;
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setCamera("absente");
      try {
        const flux = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        if (annule) return flux.getTracks().forEach((t) => t.stop());
        fluxRef.current = flux;
        videoRef.current.srcObject = flux;
        await videoRef.current.play();
        setCamera("prete");
      } catch {
        if (!annule) setCamera("absente");
      }
    })();
    return () => { annule = true; fluxRef.current?.getTracks().forEach((t) => t.stop()); };
  }, []);

  // Image de la bande visée, prise dans la vidéo (object-fit: cover)
  function capturerBande() {
    const video = videoRef.current;
    const cadre = cadreRef.current.getBoundingClientRect();
    const vw = video.videoWidth, vh = video.videoHeight;
    const echelle = Math.max(cadre.width / vw, cadre.height / vh);
    const dx = (cadre.width - vw * echelle) / 2, dy = (cadre.height - vh * echelle) / 2;
    const marge = BANDE.h * MARGE;
    const x = Math.max(0, (BANDE.x * cadre.width - dx) / echelle);
    const y = Math.max(0, ((BANDE.y - marge) * cadre.height - dy) / echelle);
    const l = Math.min(vw - x, (BANDE.l * cadre.width) / echelle);
    const h = Math.min(vh - y, ((BANDE.h + 2 * marge) * cadre.height) / echelle);
    return dessiner(video, x, y, l, h);
  }

  async function lire(canvas) {
    setEtat({ etape: "lecture", message: "Lecture du NIV…" });
    try {
      const jpeg = canvas.toDataURL("image/jpeg", 0.9);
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
        resultat = await lireDansTelephone(canvas);
      } else {
        resultat = d.niv ? { niv: d.niv, controle: d.controle } : null;
      }
      setNiv(resultat?.niv || "");
      setEtat({ etape: "resultat", trouve: !!resultat, controle: !!resultat?.controle, source });
    } catch (err) {
      setEtat({ etape: "resultat", trouve: false, erreur: err?.message || "Lecture impossible." });
    }
  }

  async function photoChoisie(e) {
    const fichier = e.target.files?.[0];
    e.target.value = "";
    if (!fichier) return;
    try {
      lire(await depuisFichier(fichier));
    } catch (err) {
      setEtat({ etape: "resultat", trouve: false, erreur: err?.message });
    }
  }

  function reprendre() {
    setApercu("");
    setNiv("");
    setEtat({ etape: "visee" });
  }

  const nivPropre = nettoyerNiv(niv);
  const verif = validerNiv(nivPropre);
  const utilisable = nivPropre.length === LONGUEUR_NIV && !verif.erreur;
  const enVisee = etat.etape === "visee";

  return (
    <div role="dialog" aria-modal="true" style={fond}>
      <div style={{ width: "100%", maxWidth: 520 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, color: "#fff" }}>
          <strong style={{ fontSize: 15 }}>🔤 Plaquette du NIV</strong>
          <button onClick={onFermer} aria-label="Fermer" style={boutonFermer}>Fermer</button>
        </div>

        {camera !== "absente" && (
          <div ref={cadreRef} style={{ position: "relative", width: "100%", aspectRatio: "4 / 3", background: "#000", borderRadius: 12, overflow: "hidden", display: enVisee ? "block" : "none" }}>
            <video ref={videoRef} muted playsInline style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            <div
              style={{
                position: "absolute", left: `${BANDE.x * 100}%`, top: `${BANDE.y * 100}%`, width: `${BANDE.l * 100}%`, height: `${BANDE.h * 100}%`,
                border: "3px solid var(--accent, #C9A227)", borderRadius: 8, boxShadow: "0 0 0 9999px rgba(0,0,0,0.45)", pointerEvents: "none",
              }}
            />
          </div>
        )}

        {apercu && !enVisee && (
          <img src={apercu} alt="Bande lue" style={{ width: "100%", borderRadius: 8, background: "#000", marginBottom: 10 }} />
        )}

        {enVisee && (
          <p style={{ ...texte, marginTop: 10 }}>
            {camera === "absente"
              ? "La caméra en direct n'est pas offerte ici : prends une photo de près de la plaquette seulement."
              : "Approche-toi pour que les 17 caractères remplissent la bande, bien droits. Évite les reflets : ta main ou ton ombre au-dessus si le soleil plombe."}
          </p>
        )}

        {etat.etape === "lecture" && <p style={texte}>⏳ {etat.message}</p>}

        {etat.etape === "resultat" && (
          <div>
            {etat.trouve ? (
              <p style={{ ...texte, color: etat.controle ? "#9be3a6" : "#ffd27a" }}>
                {etat.controle
                  ? "✓ NIV lu — le chiffre de contrôle concorde. Compare-le quand même avec la plaquette."
                  : "⚠️ NIV lu, mais le chiffre de contrôle ne concorde pas : un caractère est mal lu. Corrige-le en comparant avec la plaquette, ou reprends la photo."}
                {etat.source === "telephone" && " (lu dans le téléphone)"}
              </p>
            ) : (
              <p style={{ ...texte, color: "#ff9a8a" }}>
                {etat.erreur || "Aucun NIV lu dans la bande."} Reprends de plus près, sans reflet, ou tape le NIV ci-dessous.
                {etat.source === "telephone" && " (lu dans le téléphone)"}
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
              {nivPropre.length === LONGUEUR_NIV && verif.avertissement ? " — chiffre de contrôle à vérifier" : ""}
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
            <button type="button" onClick={reprendre} className="bouton-3d-sombre" style={boutonLarge}>
              📸 Reprendre
            </button>
          </div>
        )}

        {enVisee && camera === "prete" && (
          <button type="button" onClick={() => lire(capturerBande())} className="bouton-3d" style={boutonLarge}>
            📸 Lire la bande
          </button>
        )}
        {enVisee && camera === "absente" && (
          <label className="bouton-3d" style={{ ...boutonLarge, display: "block", textAlign: "center", cursor: "pointer" }}>
            📸 Prendre la photo
            <input type="file" accept="image/*" capture="environment" onChange={photoChoisie} style={{ display: "none" }} />
          </label>
        )}
        {enVisee && actionSecondaire && (
          <button type="button" onClick={actionSecondaire.onClick} className="bouton-3d-sombre" style={{ ...boutonLarge, marginTop: 10, fontSize: 13 }}>
            {actionSecondaire.libelle}
          </button>
        )}
      </div>
    </div>
  );
}

// Zone de l'image copiée dans un canvas, agrandie au besoin : les caractères
// d'un NIV doivent faire une trentaine de pixels de haut pour bien se lire.
function dessiner(source, x, y, l, h) {
  const largeur = Math.min(2000, Math.max(1200, l));
  const ratio = largeur / l;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(l * ratio);
  canvas.height = Math.round(h * ratio);
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, x, y, l, h, 0, 0, canvas.width, canvas.height);
  return canvas;
}

async function depuisFichier(fichier) {
  const url = URL.createObjectURL(fichier);
  try {
    const img = await new Promise((ok, echec) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => echec(new Error("Photo illisible."));
      i.src = url;
    });
    const ratio = Math.min(1, 1600 / img.naturalWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * ratio);
    canvas.height = Math.round(img.naturalHeight * ratio);
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Noir et blanc, contraste étiré (1 % des pixels les plus sombres et les
// plus pâles écartés), à l'endroit ou inversé.
function preparer(canvas, inverser) {
  const sortie = document.createElement("canvas");
  sortie.width = canvas.width;
  sortie.height = canvas.height;
  const ctx = sortie.getContext("2d");
  ctx.drawImage(canvas, 0, 0);
  const image = ctx.getImageData(0, 0, sortie.width, sortie.height);
  const p = image.data;
  const gris = new Uint8ClampedArray(p.length / 4);
  const histo = new Array(256).fill(0);
  for (let i = 0, j = 0; i < p.length; i += 4, j++) {
    gris[j] = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
    histo[gris[j]]++;
  }
  const seuil = gris.length * 0.01;
  let bas = 0, haut = 255;
  for (let n = 0; bas < 255 && (n += histo[bas]) < seuil; bas++);
  for (let n = 0; haut > 0 && (n += histo[haut]) < seuil; haut--);
  const etendue = Math.max(1, haut - bas);
  for (let i = 0, j = 0; i < p.length; i += 4, j++) {
    let v = ((gris[j] - bas) * 255) / etendue;
    if (inverser) v = 255 - v;
    p[i] = p[i + 1] = p[i + 2] = v;
  }
  ctx.putImageData(image, 0, 0);
  return sortie;
}

// Relève : Tesseract.js (chargé seulement au besoin), limité aux caractères
// d'un NIV, sur la bande à l'endroit puis inversée ; un NIV au chiffre de
// contrôle concordant l'emporte.
async function lireDansTelephone(canvas) {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng");
  try {
    let meilleur = null;
    for (const inverser of [false, true]) {
      for (const mode of ["7", "6"]) { // 7 : une seule ligne ; 6 : un bloc
        await worker.setParameters({ tessedit_char_whitelist: CARACTERES_LUS, tessedit_pageseg_mode: mode });
        const { data } = await worker.recognize(preparer(canvas, inverser));
        const r = nivDepuisTexte(data?.text || "");
        if (r?.controle) return r;
        meilleur = meilleur || r;
      }
    }
    return meilleur;
  } finally {
    await worker.terminate();
  }
}

const fond = { position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.94)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 16, overflowY: "auto" };
const boutonFermer = { background: "none", border: "1px solid rgba(255,255,255,0.4)", color: "#fff", borderRadius: 8, padding: "6px 12px", fontSize: 13, cursor: "pointer" };
const boutonLarge = { width: "100%", padding: "12px", borderRadius: 8, fontWeight: 700, fontSize: 14 };
const texte = { color: "rgba(255,255,255,0.8)", fontSize: 13, margin: "0 0 10px" };
