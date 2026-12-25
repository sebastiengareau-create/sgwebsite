"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { argent } from "@/lib/format";
import { BoutonPlein, Icone } from "../../components/StyleSection";

export const estAligne = (alignement) => Math.abs(alignement.ecart) < 0.005;

// La valeur du stock à côté du compte 1200 du grand livre, et l'écriture qui
// les remet égaux (calculerAlignementInventaire, lib/comptabilite.js)
export default function AlignementInventaire({ alignement }) {
  const router = useRouter();
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const aligne = estAligne(alignement);

  async function aligner() {
    setErreur("");
    setEnCours(true);
    const res = await fetch("/api/inventaire/aligner", { method: "POST" });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreur(data.erreur || "Erreur.");
      return;
    }
    router.refresh();
  }

  const teinte = aligne ? "var(--success)" : "var(--avertissement)";
  return (
    <div style={{
      position: "relative", overflow: "hidden", background: "var(--surface)", border: "1px solid var(--border)",
      borderRadius: 16, padding: "14px 16px 14px 20px", marginBottom: 12, fontSize: 13,
    }}>
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4, background: teinte }} />
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
        <span style={{ flexShrink: 0, width: 36, height: 36, borderRadius: 10, background: aligne ? "var(--success-fond)" : "var(--avertissement-fond)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Icone nom={aligne ? "crochet" : "alerte"} taille={18} couleur={teinte} />
        </span>
        <span style={{ fontSize: 14, fontWeight: 700 }}>
          {aligne ? "Inventaire aligné avec le grand livre" : `Écart de ${argent(alignement.ecart)} avec le grand livre`}
        </span>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
        <span style={{ color: "var(--text-muted)" }}>Valeur du stock (qté × coûtant)</span><strong style={{ fontVariantNumeric: "tabular-nums" }}>{argent(alignement.valeurStock)}</strong>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginTop: 4 }}>
        <span style={{ color: "var(--text-muted)" }}>Grand livre — 1200 Inventaire de pièces</span><strong style={{ fontVariantNumeric: "tabular-nums" }}>{argent(alignement.soldeGL)}</strong>
      </div>
      {alignement.surBonsNonFactures > 0.005 && (
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginTop: 4, color: "var(--text-muted)" }}>
          <span>Pièces sur bons non facturés (sorties du stock ou hors inventaire, pas encore au G/L)</span><span style={{ fontVariantNumeric: "tabular-nums" }}>{argent(alignement.surBonsNonFactures)}</span>
        </div>
      )}
      {!aligne && (
        <>
          <p style={{ margin: "10px 0", color: "var(--text-muted)", fontSize: 12.5 }}>
            L'alignement passe une écriture entre 1200 et 3010 Soldes d'ouverture, sans toucher au bénéfice. Un solde d'ouverture déjà saisi est pris en compte.
          </p>
          <BoutonPlein icone="balance" onClick={enCours ? undefined : aligner}>
            {enCours ? "Alignement…" : "Aligner l'inventaire sur le grand livre"}
          </BoutonPlein>
        </>
      )}
      {erreur && <p style={{ color: "var(--danger)", margin: "8px 0 0" }}>{erreur}</p>}
    </div>
  );
}
