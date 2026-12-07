"use client";

// Choix du fournisseur avec « ➕ Nouveau fournisseur… » : la fiche se crée
// sur place (nom, téléphone, courriel — POST /api/fournisseurs), s'ajoute à
// la liste et se choisit, sans quitter le formulaire. Sert aux bons de
// travail et à l'entretien de la Copropriété, aux réparations et dépenses de
// l'Immobilier, et à la facture du fournisseur (BonCommandeFacture.js).
// options : [{ code, label }] ; onChange(id) ; onCree(fournisseur) au besoin.
import { useState } from "react";
import { useApi, Erreur } from "@/app/elevage/ui";
import { formaterTelephone } from "@/lib/telephone";

const NOUVEAU = "__nouveau__";

export default function ChoixFournisseur({ valeur, onChange, options, vide = "—", required = false, style, onCree }) {
  const [ajoutes, setAjoutes] = useState([]);
  const [ouvert, setOuvert] = useState(false);
  const [f, setF] = useState({ nom: "", telephone: "", courriel: "" });
  const { appeler, enCours, erreur, setErreur } = useApi();
  // Les ajoutés restent jusqu'à ce que la liste du serveur les contienne
  const liste = [...options, ...ajoutes.filter((a) => !options.some((o) => o.code === a.code))];

  function choisir(e) {
    if (e.target.value === NOUVEAU) { setErreur(""); setOuvert(true); return; }
    onChange(e.target.value);
  }

  async function creer() {
    if (!f.nom.trim()) { setErreur("Le nom du fournisseur est requis."); return; }
    const d = await appeler("/api/fournisseurs", "POST", { nom: f.nom.trim(), telephone: f.telephone.trim(), courriel: f.courriel.trim() });
    if (!d?.id) return;
    setAjoutes((x) => [...x, { code: d.id, label: d.nom }]);
    onChange(d.id);
    onCree?.(d);
    setF({ nom: "", telephone: "", courriel: "" });
    setOuvert(false);
  }

  const maj = (nom) => (e) => setF((x) => ({ ...x, [nom]: e.target.value }));
  const petit = { ...style, marginBottom: 6 };
  // Entrée dans un champ : crée la fiche plutôt que d'envoyer le formulaire
  const entree = (e) => { if (e.key === "Enter") { e.preventDefault(); creer(); } };

  return (
    <>
      <select value={ouvert ? NOUVEAU : valeur} onChange={choisir} required={required && !ouvert} style={style}>
        <option value="">{vide}</option>
        {liste.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}
        <option value={NOUVEAU}>➕ Nouveau fournisseur…</option>
      </select>
      {ouvert && (
        <div style={{ border: "1px dashed var(--accent)", borderRadius: 10, padding: 10, margin: "6px 0 10px", background: "var(--surface)" }}>
          <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>Nouveau fournisseur</div>
          <input value={f.nom} onChange={maj("nom")} onKeyDown={entree} placeholder="Nom (ex. Plomberie Richelieu inc.)" autoFocus style={petit} />
          <input value={f.telephone} onChange={maj("telephone")} onBlur={(e) => setF((x) => ({ ...x, telephone: formaterTelephone(e.target.value) }))} onKeyDown={entree} type="tel" placeholder="Téléphone (facultatif)" style={petit} />
          <input value={f.courriel} onChange={maj("courriel")} onKeyDown={entree} type="email" placeholder="Courriel (facultatif — pour lui envoyer le bon de commande)" style={petit} />
          <Erreur texte={erreur} />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" onClick={creer} disabled={enCours} className="bouton-3d" style={{ padding: "7px 12px", borderRadius: 9, fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>{enCours ? "…" : "Créer et choisir"}</button>
            <button type="button" onClick={() => setOuvert(false)} style={{ padding: "7px 12px", borderRadius: 9, fontSize: 12.5, background: "none", border: "1px solid var(--border)", color: "var(--text)", cursor: "pointer", fontFamily: "inherit" }}>Annuler</button>
          </div>
          <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 6 }}>Sa fiche s'ajoute aux Fournisseurs ; l'adresse et le reste se complètent là au besoin.</div>
        </div>
      )}
    </>
  );
}
