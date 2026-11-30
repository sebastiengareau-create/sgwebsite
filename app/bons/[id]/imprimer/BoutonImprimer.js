"use client";

// Bouton d'impression des pages à imprimer (bon, facture, soumission,
// commande de pièces, facture d'un véhicule) : « Imprimer », sans dire quoi
export default function BoutonImprimer() {
  return (
    <button
      onClick={() => window.print()}
      style={{
        background: "#e8a33d", color: "#17150f", border: "none", padding: "10px 20px",
        borderRadius: 8, fontWeight: 700, fontSize: 14, cursor: "pointer",
      }}
    >
      🖨️ Imprimer
    </button>
  );
}
