"use client";

import { MODES_PAIEMENT } from "@/lib/modesPaiement";

const LABEL_CATEGORIE = { CAISSE: "Caisse", BANQUE: "Banque", CARTE_CREDIT: "Carte de crédit" };

// Paire de menus déroulants "compte de trésorerie" + "mode de paiement",
// réutilisée par les formulaires d'encaissement et de remboursement — voir
// FormulaireEncaissement.js, ReglementRetour.js, les véhicules à vendre et le
// crédit client. (Comptes à payer : des boutons, FormulairePaiementDepense.js.)
export default function SelecteurCompteMode({ comptes, compteTresorerieId, setCompteTresorerieId, modePaiement, setModePaiement }) {
  return (
    <div style={{ display: "flex", gap: 6 }}>
      <select value={compteTresorerieId} onChange={(e) => setCompteTresorerieId(e.target.value)} style={{ ...champStyle, flex: 1, minWidth: 0 }}>
        {comptes.map((c) => (
          <option key={c.id} value={c.id}>{c.nom} ({LABEL_CATEGORIE[c.categorie] || c.categorie})</option>
        ))}
      </select>
      <select value={modePaiement} onChange={(e) => setModePaiement(e.target.value)} style={{ ...champStyle, flex: 1, minWidth: 0 }}>
        {MODES_PAIEMENT.map((m) => (
          <option key={m.valeur} value={m.valeur}>{m.label}</option>
        ))}
      </select>
    </div>
  );
}

// Compte par défaut suggéré à l'ouverture du formulaire — le premier compte
// "Banque" actif (le plus courant), sinon le premier compte actif tout court.
export function compteParDefaut(comptes) {
  return comptes.find((c) => c.categorie === "BANQUE")?.id || comptes[0]?.id || "";
}

// Comptant → la première caisse s'il y en a une ; sinon le compte par défaut (banque)
export function compteSuggere(comptes, modePaiement) {
  if (modePaiement === "COMPTANT") {
    const caisse = comptes.find((c) => c.categorie === "CAISSE");
    if (caisse) return caisse.id;
  }
  return compteParDefaut(comptes);
}

const champStyle = {
  padding: "8px 9px", borderRadius: 8, border: "1px solid var(--border)",
  background: "var(--bg)", color: "var(--text)", fontSize: 12.5,
};
