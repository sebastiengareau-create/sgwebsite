"use client";

import { useState } from "react";
import { pieceCorrespond } from "@/lib/codesBarres";

// Code scanné qui ne correspond à aucune pièce (typiquement le code-barres
// d'un fabricant, la première fois) : l'associer à une pièce existante ou
// créer la pièce avec ce code.
export default function CodeInconnu({ code, pieces, onAssociee, onNouvelle, onFermer }) {
  const [recherche, setRecherche] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");

  const q = recherche.trim().toLowerCase();
  const suggestions = q
    ? pieces.filter((p) => pieceCorrespond(p, q)).slice(0, 8)
    : [];

  async function associer(piece) {
    if (piece.codeBarre && !window.confirm(`« ${piece.nom} » a déjà le code ${piece.codeBarre}. Le remplacer par ${code} ?`)) return;
    setErreur("");
    setEnCours(true);
    const res = await fetch(`/api/inventaire/${piece.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ codeBarre: code }),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreur(data.erreur || "Erreur.");
      return;
    }
    onAssociee(piece.id);
  }

  return (
    <div className="carte carte-m" style={{ marginBottom: 12, border: "1px solid var(--accent)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
        <div style={{ fontSize: 13 }}>
          Code inconnu : <strong style={{ fontFamily: "monospace" }}>{code}</strong>
          <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 2 }}>Associe-le à une pièce : la prochaine fois, le scan la trouvera directement.</div>
        </div>
        <button onClick={onFermer} style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 13 }}>✕</button>
      </div>
      <input
        value={recherche}
        onChange={(e) => setRecherche(e.target.value)}
        placeholder="🔍 Chercher la pièce par description ou numéro…"
        autoFocus
        style={{ ...champStyle, marginTop: 10 }}
      />
      {suggestions.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 8 }}>
          {suggestions.map((p) => (
            <button
              key={p.id}
              onClick={() => associer(p)}
              disabled={enCours}
              style={{ textAlign: "left", padding: "8px 10px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", fontSize: 12.5, cursor: "pointer" }}
            >
              {p.nom} <span style={{ color: "var(--text-muted)", fontFamily: "monospace" }}>— {p.numero}</span>
              {p.codeBarre && <span style={{ color: "var(--text-muted)" }}> (a déjà un code)</span>}
            </button>
          ))}
        </div>
      )}
      {erreur && <p style={{ color: "var(--danger)", fontSize: 12, margin: "0 0 8px" }}>{erreur}</p>}
      <button onClick={onNouvelle} className="bouton-3d-sombre" style={{ width: "100%", padding: 9, borderRadius: 8, fontSize: 12, fontWeight: 700 }}>
        + Nouvelle pièce avec ce code
      </button>
    </div>
  );
}

const champStyle = {
  width: "100%", padding: "9px 10px", borderRadius: 8, border: "1px solid var(--border)",
  background: "var(--bg)", color: "var(--text)", fontSize: 13, marginBottom: 8, boxSizing: "border-box",
};
