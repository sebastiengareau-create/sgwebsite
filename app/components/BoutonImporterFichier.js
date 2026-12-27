"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Icone } from "./StyleSection";

// Bouton "Importer depuis Excel" générique — upload un .xlsx/.xls/.csv vers
// `apiUrl`, puis affiche le résumé { importes, doublons, ignores } (ou une
// erreur) retourné par la route. `libellePluriel` nomme les entités
// importées (ex. "client", "pièce") pour le message de succès. tuile : dans une
// rangée de tuiles (.gestion, globals.css), le résumé dessous.
export default function BoutonImporterFichier({ apiUrl, libelle, libellePluriel, tuile }) {
  const router = useRouter();
  const fichierRef = useRef(null);
  const [enCours, setEnCours] = useState(false);
  const [resultat, setResultat] = useState(null);

  async function importerFichier(e) {
    const fichier = e.target.files[0];
    if (!fichier) return;
    setEnCours(true);
    setResultat(null);
    const donnees = new FormData();
    donnees.append("fichier", fichier);
    const res = await fetch(apiUrl, { method: "POST", body: donnees });
    const data = await res.json().catch(() => ({}));
    setEnCours(false);
    e.target.value = "";
    if (!res.ok) {
      setResultat({ erreur: data.erreur || "Erreur lors de l'import." });
      return;
    }
    setResultat(data);
    router.refresh();
  }

  return (
    <>
      <input ref={fichierRef} type="file" accept=".xlsx,.xls,.csv" onChange={importerFichier} style={{ display: "none" }} />
      <button
        onClick={() => fichierRef.current?.click()}
        disabled={enCours}
        {...(tuile ? { type: "button" } : { className: "bouton-3d-sombre", style: { padding: "8px 14px", borderRadius: 10, fontSize: 12, fontWeight: 700 } })}
      >
        {tuile && <Icone nom="document" taille={16} />}{enCours ? "Import…" : `${tuile ? "" : "📥 "}Importer ${libelle || "depuis Excel"}`}
      </button>

      {resultat && (
        <div className="import" style={{
          background: resultat.erreur ? "rgba(193,91,74,0.12)" : "rgba(111,169,107,0.12)",
          border: `1px solid ${resultat.erreur ? "var(--danger)" : "var(--success)"}`,
          borderRadius: 10, padding: 12, marginTop: 12, fontSize: 12.5, width: "100%",
        }}>
          {resultat.erreur ? (
            <p style={{ margin: 0 }}>⚠️ {resultat.erreur}</p>
          ) : (
            <>
              <p style={{ margin: 0, fontWeight: 700 }}>
                ✅ {resultat.importes} {libellePluriel || "élément"}{resultat.importes !== 1 ? "s" : ""} importé{resultat.importes !== 1 ? "s" : ""}
              </p>
              {resultat.note && (
                <p style={{ margin: "4px 0 0", color: "var(--text-muted)" }}>ℹ️ {resultat.note}</p>
              )}
              {resultat.completes?.length > 0 && (
                <p style={{ margin: "4px 0 0" }}>
                  {resultat.completes.length} déjà existant{resultat.completes.length !== 1 ? "s" : ""} complété{resultat.completes.length !== 1 ? "s" : ""} (autres numéros ou code-barres) : {resultat.completes.join(", ")}
                </p>
              )}
              {resultat.doublons.length > 0 && (
                <p style={{ margin: "4px 0 0", color: "var(--text-muted)" }}>
                  {resultat.doublons.length} ignoré{resultat.doublons.length !== 1 ? "s" : ""} (déjà existant{resultat.doublons.length !== 1 ? "s" : ""}) : {resultat.doublons.join(", ")}
                </p>
              )}
              {resultat.ignores.length > 0 && (
                <p style={{ margin: "4px 0 0", color: "var(--danger)" }}>
                  {resultat.ignores.join(" · ")}
                </p>
              )}
              {resultat.motsDePasse?.length > 0 && (
                <div style={{ margin: "8px 0 0", padding: 8, background: "var(--bg)", borderRadius: 8 }}>
                  <p style={{ margin: "0 0 4px", fontWeight: 700 }}>
                    🔑 Identifiants à noter (identifiant de connexion et mot de passe temporaire) — affichés une seule fois
                  </p>
                  {resultat.motsDePasse.map((m) => (
                    <div key={m.courriel} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12 }}>
                      <span>{m.nom} ({m.courriel})</span>
                      <span style={{ fontFamily: "monospace", fontWeight: 700 }}>{m.motDePasse}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
          <button onClick={() => setResultat(null)} style={{ marginTop: 6, background: "none", border: "none", color: "var(--accent)", fontSize: 11.5, cursor: "pointer", padding: 0 }}>
            Fermer
          </button>
        </div>
      )}
    </>
  );
}
