"use client";

import { useState } from "react";

// Catégories de l'inventaire (gérant) : leur nom et le compte de revenu où vont
// leurs ventes
export default function GestionCategories({ categories, comptesRevenu, onModifie }) {
  const [nom, setNom] = useState("");
  const [modeCompte, setModeCompte] = useState("nouveau"); // "existant" | "nouveau"
  const [compteRevenuNumero, setCompteRevenuNumero] = useState(comptesRevenu[0]?.numero || "");
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [editionId, setEditionId] = useState(null);
  const [nomEdition, setNomEdition] = useState("");
  const [compteEdition, setCompteEdition] = useState("");

  async function creer(e) {
    e.preventDefault();
    setErreur("");
    if (!nom.trim()) return;
    setEnCours(true);
    const res = await fetch("/api/inventaire/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        modeCompte === "nouveau" ? { nom, nomNouveauCompte: nom } : { nom, compteRevenuNumero }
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
    if (!window.confirm("Retirer cette catégorie ? Les pièces déjà classées dedans garderont leur catégorie, mais elle n'apparaîtra plus dans la liste pour de nouvelles pièces.")) return;
    await fetch(`/api/inventaire/categories/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ actif: false }),
    });
    onModifie();
  }

  async function reactiver(id) {
    await fetch(`/api/inventaire/categories/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ actif: true }),
    });
    onModifie();
  }

  function commencerEdition(c) {
    setEditionId(c.id);
    setNomEdition(c.nom);
    setCompteEdition(c.compteRevenuNumero);
  }

  async function enregistrerEdition(id) {
    if (!nomEdition.trim()) return;
    setEnCours(true);
    await fetch(`/api/inventaire/categories/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nom: nomEdition.trim(), compteRevenuNumero: compteEdition }),
    });
    setEnCours(false);
    setEditionId(null);
    onModifie();
  }

  return (
    <div className="carte carte-m" style={{ marginBottom: 16 }}>
      <div style={{ fontSize: 11, textTransform: "uppercase", color: "var(--text-muted)", marginBottom: 8 }}>Catégories existantes</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 12 }}>
        {categories.map((c) => (
          <div key={c.id} style={{ opacity: c.actif ? 1 : 0.55 }}>
            {editionId === c.id ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 4, background: "var(--bg)", borderRadius: 8, padding: 8 }}>
                <input value={nomEdition} onChange={(e) => setNomEdition(e.target.value)} style={{ ...champStyle, marginBottom: 0, fontSize: 12.5 }} />
                <select value={compteEdition} onChange={(e) => setCompteEdition(e.target.value)} style={{ ...champStyle, marginBottom: 0, fontSize: 12.5 }}>
                  {comptesRevenu.map((co) => <option key={co.id} value={co.numero}>{co.numero} — {co.nom}</option>)}
                  {!comptesRevenu.some((co) => co.numero === c.compteRevenuNumero) && (
                    <option value={c.compteRevenuNumero}>{c.compteRevenuNumero} — (actuel)</option>
                  )}
                </select>
                <div style={{ display: "flex", gap: 6, marginTop: 2 }}>
                  <button type="button" onClick={() => enregistrerEdition(c.id)} disabled={enCours} className="bouton-3d" style={{ flex: 1, padding: "6px 8px", borderRadius: 6, fontSize: 11.5, fontWeight: 700 }}>
                    Enregistrer
                  </button>
                  <button type="button" onClick={() => setEditionId(null)} style={{ flex: 1, padding: "6px 8px", borderRadius: 6, fontSize: 11.5, border: "1px solid var(--border)", background: "none", color: "var(--text-muted)", cursor: "pointer" }}>
                    Annuler
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12 }}>
                <span>{c.nom}{!c.actif && " (inactive)"} <span style={{ color: "var(--text-muted)", fontFamily: "monospace" }}>→ {c.compteRevenuNumero}</span></span>
                <span style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                  <button onClick={() => commencerEdition(c)} style={{ background: "none", border: "none", color: "var(--accent)", cursor: "pointer", fontSize: 12 }}>✏️</button>
                  {c.actif ? (
                    <button onClick={() => desactiver(c.id)} style={{ background: "none", border: "none", color: "var(--danger)", cursor: "pointer", fontSize: 12 }}>✕</button>
                  ) : (
                    <button onClick={() => reactiver(c.id)} style={{ background: "none", border: "none", color: "var(--success)", cursor: "pointer", fontSize: 11 }}>Réactiver</button>
                  )}
                </span>
              </div>
            )}
          </div>
        ))}
      </div>
      <form onSubmit={creer} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <input placeholder="Nom de la catégorie (ex : Huiles)" value={nom} onChange={(e) => setNom(e.target.value)} style={{ ...champStyle, marginBottom: 0 }} />

        <div style={{ display: "flex", gap: 4, background: "var(--bg)", borderRadius: 8, padding: 3 }}>
          <button type="button" onClick={() => setModeCompte("nouveau")} style={{ flex: 1, fontSize: 11, fontWeight: 700, padding: "6px 8px", borderRadius: 6, border: "none", cursor: "pointer", background: modeCompte === "nouveau" ? "var(--accent)" : "none", color: modeCompte === "nouveau" ? "#17150f" : "var(--text-muted)" }}>
            + Nouveau compte
          </button>
          <button type="button" onClick={() => setModeCompte("existant")} style={{ flex: 1, fontSize: 11, fontWeight: 700, padding: "6px 8px", borderRadius: 6, border: "none", cursor: "pointer", background: modeCompte === "existant" ? "var(--accent)" : "none", color: modeCompte === "existant" ? "#17150f" : "var(--text-muted)" }}>
            Compte existant
          </button>
        </div>

        {modeCompte === "nouveau" ? (
          <p style={{ fontSize: 10.5, color: "var(--text-muted)", margin: "2px 0 0" }}>Un compte "{nom || "…"}" sera créé automatiquement, avec le prochain numéro disponible.</p>
        ) : (
          <select value={compteRevenuNumero} onChange={(e) => setCompteRevenuNumero(e.target.value)} style={{ ...champStyle, marginBottom: 0 }}>
            {comptesRevenu.map((c) => <option key={c.id} value={c.numero}>{c.numero} — {c.nom}</option>)}
          </select>
        )}

        {erreur && <p style={{ color: "var(--danger)", fontSize: 11.5 }}>{erreur}</p>}
        <button type="submit" disabled={enCours} className="bouton-3d" style={{ padding: 9, borderRadius: 8, fontSize: 12, fontWeight: 700 }}>
          {enCours ? "Création…" : "+ Ajouter la catégorie"}
        </button>
      </form>
    </div>
  );
}

const champStyle = {
  width: "100%", padding: "9px 10px", borderRadius: 8, border: "1px solid var(--border)",
  background: "var(--bg)", color: "var(--text)", fontSize: 13, marginBottom: 8, boxSizing: "border-box",
};
