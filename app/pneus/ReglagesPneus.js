"use client";

import { useState } from "react";
import { CONDITIONS_RECU_DEFAUT, ETATS_JEU, emplacementsRangee } from "@/lib/pneusCalculs";
import ChampArgent from "@/app/components/ChampArgent";

// Réglages (accès « Paramètres ») : prix de l'entreposage, plan de
// l'entrepôt, seuils de l'état d'un jeu et conditions du reçu
export default function ReglagesPneus({ reglages, onEnregistre }) {
  const texte = (n) => (n == null ? "" : String(n).replace(".", ","));
  const [prix, setPrix] = useState(texte(reglages.prixSaison));
  const [rangees, setRangees] = useState(() => reglages.plan.rangees.map((r) => ({ code: r.code, nom: r.nom || "", places: String(r.places) })));
  const [seuils, setSeuils] = useState(() => Object.fromEntries(Object.entries(reglages.seuils).map(([k, v]) => [k, texte(v)])));
  const [conditions, setConditions] = useState(reglages.conditionsPersonnalisees ? reglages.conditions : "");
  const [message, setMessage] = useState(null);
  const [enCours, setEnCours] = useState(false);

  const changerRangee = (i, cle, valeur) => setRangees((rs) => rs.map((r, k) => (k === i ? { ...r, [cle]: valeur } : r)));
  function ajouterRangee() {
    const pris = new Set(rangees.map((r) => r.code.toUpperCase()));
    const code = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").find((l) => !pris.has(l)) || "";
    setRangees((rs) => [...rs, { code, nom: "", places: rs.at(-1)?.places || "24" }]);
  }

  async function enregistrer(e) {
    e.preventDefault();
    setMessage(null);
    setEnCours(true);
    const res = await fetch("/api/pneus/reglages", {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prixSaison: prix, plan: { rangees }, seuils, conditions }),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setEnCours(false);
    if (!res?.ok) return setMessage({ texte: data?.erreur || "Rien n'a été enregistré.", erreur: true });
    setMessage({ texte: "Réglages enregistrés." });
    setRangees(data.plan.rangees.map((r) => ({ code: r.code, nom: r.nom || "", places: String(r.places) })));
    onEnregistre(data);
  }

  return (
    <form onSubmit={enregistrer} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <section style={panneau}>
        <h2 style={titrePanneau}>Prix de l&apos;entreposage</h2>
        <label style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 13.5 }}>
          Un jeu, par saison
          <ChampArgent negatif={false} value={prix} onChange={(e) => setPrix(e.target.value)} placeholder="ex. 80,00 $" className="champ" style={{ width: 110, fontSize: 14, textAlign: "right" }} />
        </label>
        <p style={aide}>Ajouté au bon lors d&apos;un changement de saison (poste « Entreposage de pneus »), avant taxes, et inscrit sur le reçu. Vide : aucune ligne ajoutée.</p>
      </section>

      <section style={panneau}>
        <h2 style={titrePanneau}>Plan de l&apos;entrepôt</h2>
        <p style={{ ...aide, margin: "0 0 10px" }}>
          Une ligne par rangée (ou étagère) : son code et son nombre de places. Les places se nomment code-numéro (A-01, A-02…), comme les étiquettes à poser sur les étagères.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {rangees.length > 0 && (
            <div style={{ ...ligneRangee, fontSize: 11.5, color: "var(--text-muted)", fontWeight: 700 }}>
              <span style={{ width: 52 }}>Code</span><span style={{ flex: 1 }}>Nom (facultatif)</span><span style={{ width: 64, textAlign: "right" }}>Places</span><span style={{ width: 32 }} />
            </div>
          )}
          {rangees.map((r, i) => {
            const n = Math.round(Number(r.places));
            const apercu = r.code && n >= 1 && n <= 500 ? emplacementsRangee({ code: r.code.toUpperCase().replace(/[^A-Z0-9]/g, ""), places: n }) : null;
            return (
              <div key={i}>
                <div style={ligneRangee}>
                  <input value={r.code} onChange={(e) => changerRangee(i, "code", e.target.value.toUpperCase())} placeholder="A" aria-label="Code de la rangée" className="champ" style={{ width: 52, flexShrink: 0, fontSize: 14, fontWeight: 800, textAlign: "center", padding: "8px 4px" }} />
                  <input value={r.nom} onChange={(e) => changerRangee(i, "nom", e.target.value)} placeholder="Mezzanine, conteneur…" aria-label="Nom de la rangée" className="champ" style={{ flex: 1, minWidth: 0, fontSize: 14 }} />
                  <input value={r.places} onChange={(e) => changerRangee(i, "places", e.target.value)} inputMode="numeric" aria-label="Nombre de places" className="champ" style={{ width: 64, flexShrink: 0, fontSize: 14, textAlign: "right" }} />
                  <button type="button" onClick={() => setRangees((rs) => rs.filter((_, k) => k !== i))} aria-label={`Retirer la rangée ${r.code}`} style={{ ...petitBouton, width: 32, height: 32, padding: 0, flexShrink: 0, cursor: "pointer" }}>✕</button>
                </div>
                {apercu && <div style={{ fontSize: 11.5, color: "var(--text-muted)", padding: "2px 0 0 2px" }}>{apercu[0]} à {apercu.at(-1)}</div>}
              </div>
            );
          })}
        </div>
        <button type="button" onClick={ajouterRangee} style={{ ...petitBouton, cursor: "pointer", marginTop: 8 }}>+ Rangée</button>
        <p style={aide}>Un jeu peut rester à un emplacement hors plan (il paraît sous le plan). Une place déjà prise par un autre jeu est refusée.</p>
      </section>

      <section style={panneau}>
        <h2 style={titrePanneau}>État d&apos;un jeu</h2>
        <p style={{ ...aide, margin: "0 0 10px" }}>
          Calculé avec le pneu le plus usé et le plus vieux (code DOT). 2/32 po est la limite légale ; à 4/32 po, un pneu d&apos;hiver a perdu l&apos;essentiel de son adhérence sur la neige.
          Les fabricants conseillent de faire vérifier un pneu chaque année passé 5 ou 6 ans, et de le remplacer à 10 ans.
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 8 }}>
          {[
            ["usureRemplacer", "À remplacer : usure de", "/32 po ou moins", ETATS_JEU.REMPLACER],
            ["usureSurveiller", "À surveiller : usure de", "/32 po ou moins", ETATS_JEU.SURVEILLER],
            ["ageRemplacer", "À remplacer : pneus de", "ans ou plus", ETATS_JEU.REMPLACER],
            ["ageSurveiller", "À surveiller : pneus de", "ans ou plus", ETATS_JEU.SURVEILLER],
          ].map(([cle, avant, apres, e]) => (
            <label key={cle} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, flexWrap: "wrap" }}>
              <span style={{ width: 8, height: 8, borderRadius: 999, background: e.couleur, flexShrink: 0 }} />
              {avant}
              <input value={seuils[cle]} onChange={(ev) => setSeuils((s) => ({ ...s, [cle]: ev.target.value }))} inputMode="decimal" className="champ" style={{ width: 56, fontSize: 14, textAlign: "right" }} />
              {apres}
            </label>
          ))}
        </div>
      </section>

      <section style={panneau}>
        <h2 style={titrePanneau}>Conditions du reçu d&apos;entreposage</h2>
        <textarea value={conditions} onChange={(e) => setConditions(e.target.value)} rows={5} placeholder={CONDITIONS_RECU_DEFAUT} className="champ" style={{ fontSize: 13.5, width: "100%", resize: "vertical", fontFamily: "inherit", lineHeight: 1.45 }} />
        <p style={aide}>Imprimées au bas du reçu remis au client. Vide : le texte par défaut (en gris) — à relire et adapter à votre atelier.</p>
      </section>

      {message && <p role={message.erreur ? "alert" : "status"} style={{ fontSize: 13, margin: 0, color: message.erreur ? "var(--danger)" : "var(--success)" }}>{message.texte}</p>}
      <button type="submit" disabled={enCours} className="bouton-3d" style={{ padding: 12, borderRadius: 12, fontSize: 14.5, fontWeight: 800, cursor: "pointer" }}>
        {enCours ? "Enregistrement…" : "Enregistrer les réglages"}
      </button>
    </form>
  );
}

const petitBouton = { fontSize: 12.5, fontWeight: 700, padding: "6px 10px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)" };
const panneau = { background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 14, padding: "12px 14px" };
const ligneRangee = { display: "flex", gap: 6, alignItems: "center" };
const titrePanneau = { fontSize: 14.5, fontWeight: 800, margin: "0 0 6px" };
const aide = { fontSize: 12.5, color: "var(--text-muted)", margin: "6px 0 0" };
