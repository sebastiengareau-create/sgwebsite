"use client";

// Postes de dépenses, au bas des Comptes à payer : chaque poste est relié à un
// compte de dépense du plan comptable.

import { useState } from "react";
import { Icone, TEINTES, TitrePanneau, stylePanneau } from "../../../components/StyleSection";
import { champStyle } from "./FormulairesDepense";

export default function PostesDepenses({ categories, comptesDepense, onModifie }) {
  const [nom, setNom] = useState("");
  const [modeCompte, setModeCompte] = useState("nouveau"); // "existant" | "nouveau"
  const [compteDepenseNumero, setCompteDepenseNumero] = useState(comptesDepense[0]?.numero || "");
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);

  async function creer(e) {
    e.preventDefault();
    setErreur("");
    if (!nom.trim()) return;
    setEnCours(true);
    const res = await fetch("/api/comptabilite/categories-depense", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        modeCompte === "nouveau" ? { nom, nomNouveauCompte: nom } : { nom, compteDepenseNumero }
      ),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreur(data.erreur || "Erreur.");
      return;
    }
    setNom("");
    onModifie();
  }

  async function desactiver(id) {
    if (!window.confirm("Retirer ce poste de dépense ?")) return;
    await fetch(`/api/comptabilite/categories-depense/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ actif: false }),
    });
    onModifie();
  }

  return (
    <div style={stylePanneau}>
      <TitrePanneau icone="liste" teinte={TEINTES.bleu} titre="Postes de dépenses" sousTitre="Chaque poste est relié à un compte de dépense." />
      <div style={{ display: "flex", flexDirection: "column", marginBottom: 12, borderBottom: "1px solid var(--border)" }}>
        {categories.map((c) => (
          <div key={c.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, minHeight: 34, padding: "4px 2px", borderTop: "1px solid var(--border)" }}>
            <span style={{ fontSize: 14, fontWeight: 600 }}>{c.nom} <span style={{ color: "var(--text-muted)", fontFamily: "monospace", fontWeight: 400 }}>→ {c.compteDepenseNumero}</span></span>
            {c.code !== "GENERAL" && (
              <BoutonIcone icone="poubelle" titre="Retirer" couleur="var(--danger)" onClick={() => desactiver(c.id)} />
            )}
          </div>
        ))}
      </div>
      <form onSubmit={creer} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <input placeholder="Nom du poste (ex : Huile et lubrifiants)" value={nom} onChange={(e) => setNom(e.target.value)} style={{ ...champStyle, marginBottom: 0 }} />

        <div style={{ display: "flex", gap: 4, background: "var(--bg)", borderRadius: 8, padding: 3 }}>
          <button type="button" onClick={() => setModeCompte("nouveau")} style={{ flex: 1, fontSize: 12.5, fontWeight: 700, padding: "6px 8px", borderRadius: 6, border: "none", cursor: "pointer", background: modeCompte === "nouveau" ? "var(--fond-marque)" : "none", color: modeCompte === "nouveau" ? "#fff" : "var(--text-muted)" }}>
            + Nouveau compte
          </button>
          <button type="button" onClick={() => setModeCompte("existant")} style={{ flex: 1, fontSize: 12.5, fontWeight: 700, padding: "6px 8px", borderRadius: 6, border: "none", cursor: "pointer", background: modeCompte === "existant" ? "var(--fond-marque)" : "none", color: modeCompte === "existant" ? "#fff" : "var(--text-muted)" }}>
            Compte existant
          </button>
        </div>

        {modeCompte === "nouveau" ? (
          <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "2px 0 0" }}>Un compte "{nom || "…"}" sera créé automatiquement, avec le prochain numéro disponible.</p>
        ) : (
          <select value={compteDepenseNumero} onChange={(e) => setCompteDepenseNumero(e.target.value)} style={{ ...champStyle, marginBottom: 0 }}>
            {comptesDepense.map((c) => <option key={c.id} value={c.numero}>{c.numero} — {c.nom}</option>)}
          </select>
        )}

        {erreur && <p style={{ color: "var(--danger)", fontSize: 12.5 }}>{erreur}</p>}
        <div className="valider-depense"><button type="submit" disabled={enCours}>{enCours ? "Un instant…" : "Ajouter le poste"}</button></div>
      </form>
    </div>
  );
}

function BoutonIcone({ icone, titre, couleur = "var(--text-muted)", onClick }) {
  return (
    <button
      type="button" onClick={onClick} title={titre} aria-label={titre}
      style={{ width: 34, height: 34, borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface)", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" }}
    >
      <Icone nom={icone} taille={16} couleur={couleur} />
    </button>
  );
}
