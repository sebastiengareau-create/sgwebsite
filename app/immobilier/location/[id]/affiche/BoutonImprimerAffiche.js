"use client";

import Link from "next/link";

// Boutons de l'affiche, cachés à l'impression
export default function BoutonImprimerAffiche({ retour }) {
  return (
    <div className="ne-pas-imprimer" style={{ display: "flex", gap: 10, justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
      <Link href={retour} style={{ fontSize: 13.5, fontWeight: 700, color: "#4a2c8a" }}>← Retour à l'annonce</Link>
      <button type="button" onClick={() => window.print()} style={{ padding: "10px 18px", borderRadius: 12, border: "none", background: "#4a2c8a", color: "#fff", fontSize: 14, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>🖨 Imprimer l'affiche</button>
    </div>
  );
}
