"use client";

// Code QR au comptoir (module Paiement en ligne) : la page de paiement de la
// facture en grand code QR, à tourner vers le client — il le scanne avec la
// caméra de son téléphone et paie par carte (ou Apple Pay / Google Pay, s'ils
// sont activés dans Stripe). L'écran suit le paiement (GET
// /api/factures/<id>/lien-paiement, toutes les 4 s) et annonce « Paiement
// reçu » dès que Stripe l'a inscrit sur la facture.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { argent } from "@/lib/format";

const INTERVALLE = 4000;
const DUREE_MAX = 20 * 60 * 1000; // on cesse de suivre après 20 minutes

export default function QrComptoir({ factureId, numero, solde, nomEntreprise, qr, onFermer }) {
  const [etat, setEtat] = useState({ solde, recu: 0, paye: false });
  const [suivi, setSuivi] = useState(true);
  const cadre = useRef(null);
  const depart = useRef({ solde, debut: Date.now() });

  // Suivi du paiement
  useEffect(() => {
    if (!suivi) return undefined;
    let fini = false;
    const verifier = async () => {
      if (Date.now() - depart.current.debut > DUREE_MAX) { setSuivi(false); return; }
      const res = await fetch(`/api/factures/${factureId}/lien-paiement`, { cache: "no-store" }).catch(() => null);
      const d = await res?.json().catch(() => null);
      if (fini || !res?.ok || !d) return;
      const recu = Math.round((depart.current.solde - d.solde) * 100) / 100;
      setEtat({ solde: d.solde, recu: Math.max(0, recu), paye: d.solde <= 0.005 || d.statut === "PAYEE" });
      if (d.solde <= 0.005 || d.statut === "PAYEE") setSuivi(false);
    };
    const minuterie = setInterval(verifier, INTERVALLE);
    return () => { fini = true; clearInterval(minuterie); };
  }, [suivi, factureId]);

  // Échap ferme
  useEffect(() => {
    const touche = (e) => { if (e.key === "Escape") fermer(); };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  });

  function fermer() {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    onFermer(etat.recu > 0);
  }
  function pleinEcran() {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    else cadre.current?.requestFullscreen?.().catch(() => {});
  }

  const partiel = !etat.paye && etat.recu > 0.005;

  // Rendu dans <body> : une carte parente transformée ou floutée ferait
  // sinon le cadre de l'écran fixe
  return createPortal(
    <div
      ref={cadre} role="dialog" aria-modal="true" aria-label="Code QR de paiement"
      style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(15,18,22,0.72)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
      onClick={(e) => { if (e.target === e.currentTarget) fermer(); }}
    >
      <div style={{ background: "#fff", color: "#1f2328", borderRadius: 20, padding: "22px 24px 18px", width: "min(440px, 100%)", maxHeight: "100%", overflowY: "auto", textAlign: "center", boxShadow: "0 20px 60px rgba(0,0,0,0.35)" }}>
        {nomEntreprise && <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: "0.04em", color: "#5b636b", textTransform: "uppercase" }}>{nomEntreprise}</div>}
        <div style={{ fontSize: 15, marginTop: 4 }}>Facture {numero}</div>

        {etat.paye ? (
          <div role="status" style={{ padding: "34px 0 26px" }}>
            <div style={{ fontSize: 64, lineHeight: 1 }}>✅</div>
            <div style={{ fontSize: 26, fontWeight: 800, marginTop: 12, color: "#2f7d4a" }}>Paiement reçu</div>
            <div style={{ fontSize: 16, marginTop: 6 }}>{argent(etat.recu || solde)} — merci !</div>
          </div>
        ) : (
          <>
            <div style={{ fontSize: 13, color: "#5b636b", marginTop: 10 }}>{partiel ? "Reste à payer" : "Solde à payer"}</div>
            <div style={{ fontSize: 34, fontWeight: 800, lineHeight: 1.1 }}>{argent(etat.solde)}</div>
            <div
              aria-label="Code QR de la page de paiement"
              style={{ width: "min(320px, 72vw, 52vh)", margin: "14px auto 8px", aspectRatio: "1 / 1" }}
              // SVG produit par la bibliothèque qrcode, sur le serveur, à partir de notre propre lien
              dangerouslySetInnerHTML={{ __html: qr.replace("<svg ", '<svg width="100%" height="100%" ') }}
            />
            <div style={{ fontSize: 16, fontWeight: 700 }}>📱 Scannez avec la caméra de votre téléphone</div>
            <div style={{ fontSize: 13.5, color: "#5b636b", marginTop: 3 }}>pour payer par carte sur une page sécurisée</div>
            {partiel && <div role="status" style={{ marginTop: 10, fontSize: 14, fontWeight: 700, color: "#2f7d4a" }}>✓ {argent(etat.recu)} reçu</div>}
            <div style={{ marginTop: 12, fontSize: 12, color: "#8a9198" }}>
              {suivi ? "⏳ En attente du paiement…" : "Suivi arrêté — le paiement s'inscrira quand même sur la facture."}
            </div>
          </>
        )}

        <div style={{ display: "flex", gap: 8, justifyContent: "center", marginTop: 16, flexWrap: "wrap" }}>
          {!etat.paye && <button type="button" onClick={pleinEcran} style={bouton}>⛶ Plein écran</button>}
          <button type="button" onClick={fermer} style={{ ...bouton, background: "#1f2328", color: "#fff", borderColor: "#1f2328" }}>{etat.paye ? "Terminer" : "Fermer"}</button>
        </div>
      </div>
    </div>,
    document.body
  );
}

const bouton = { fontSize: 14, fontWeight: 700, padding: "9px 16px", borderRadius: 999, border: "1px solid #d7dbe0", background: "#fff", color: "#1f2328", cursor: "pointer", fontFamily: "inherit" };
