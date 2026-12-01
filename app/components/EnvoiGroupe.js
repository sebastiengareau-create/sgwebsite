"use client";

// Envoi groupé des mémos (lib/memos.js, envoyerGroupe) : écrire à tous les
// locataires d'un immeuble ou à tous les copropriétaires d'un bâtiment —
// coupure d'eau, travaux, assemblée, déneigement… — par courriel, par texto
// ou les deux, chacun avec son prénom. Un seul mémo « Avis à tous » le note
// dans le dossier de chacun, avec le résultat de chaque envoi. Sans envoi de
// courriel configuré, le message s'ouvre dans le courriel du téléphone, les
// adresses en copie cachée.

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { champStyle, labelStyle, Erreur } from "../elevage/ui";
import { segmentsTexto } from "@/lib/textos";
import { OU_TEXTOS } from "@/lib/client";
import { modelesDu, personnaliser, crochetsRestants } from "@/lib/memosCalculs";

const TEINTES = {
  IMMO: { couleur: "var(--immo)", fond: "var(--immo-fond)", degrade: "linear-gradient(120deg, #5b3aa6, var(--immo-fort))" },
  COPRO: { couleur: "var(--copro)", fond: "var(--copro-fond)", degrade: "linear-gradient(120deg, #1d4d98, var(--copro-fort))" },
};
const courrielOk = (c) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c || "");
const telephoneOk = (t) => String(t || "").replace(/\D/g, "").length >= 10;
const petit = (actif, couleur = "var(--text)") => ({
  display: "inline-flex", alignItems: "center", gap: 5, padding: "6px 10px", borderRadius: 9, cursor: "pointer", fontFamily: "inherit",
  fontSize: 12.5, fontWeight: 700, border: `1px solid ${actif ? couleur : "var(--border)"}`, background: actif ? `color-mix(in srgb, ${couleur} 14%, var(--surface))` : "var(--surface)", color: "var(--text)", whiteSpace: "nowrap",
});

// lieu : { id, nom } fixé (fiche de l'immeuble ou du bâtiment) ; sinon lieux
// [{ id, nom }] au choix, avec « tous »
export default function EnvoiGroupe({ module, lieu = null, lieux = [], textosDirects, courrielConfigure, onFini }) {
  const router = useRouter();
  const teinte = TEINTES[module];
  const [lieuId, setLieuId] = useState(lieu?.id || (lieux.length === 1 ? lieux[0].id : ""));
  const [destinataires, setDestinataires] = useState(null);
  const [coches, setCoches] = useState(new Set());
  const [occupants, setOccupants] = useState(false);
  const [courriel, setCourriel] = useState(true);
  const [texto, setTexto] = useState(false);
  const [modele, setModele] = useState("");
  const [sujet, setSujet] = useState("");
  const [texte, setTexte] = useState("Bonjour {prénom},\n\n");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const [fait, setFait] = useState(null);
  const nomLieu = lieu?.nom || lieux.find((l) => l.id === lieuId)?.nom || (module === "IMMO" ? "tous les immeubles" : "tous les bâtiments");

  // Destinataires du lieu choisi : tous cochés, sauf les occupants (copropriété)
  useEffect(() => {
    let annule = false;
    setDestinataires(null);
    fetch(`/api/memos/groupe?module=${module}${lieuId ? `&lieuId=${lieuId}` : ""}`)
      .then((r) => r.json())
      .then((d) => {
        if (annule) return;
        const liste = d.destinataires || [];
        setDestinataires(liste);
        setCoches(new Set(liste.filter((x) => !x.occupant).map((x) => `${x.type}:${x.cibleId}`)));
        setOccupants(false);
      })
      .catch(() => !annule && setErreur("Les destinataires n'ont pas pu être chargés."));
    return () => { annule = true; };
  }, [module, lieuId]);

  const visibles = useMemo(() => (destinataires || []).filter((d) => occupants || !d.occupant), [destinataires, occupants]);
  const choisis = visibles.filter((d) => coches.has(`${d.type}:${d.cibleId}`));
  const nbOccupants = (destinataires || []).filter((d) => d.occupant).length;
  const avecCourriel = choisis.filter((d) => courrielOk(d.courriel)).length;
  const avecTexto = choisis.filter((d) => telephoneOk(d.telephone)).length;
  const crochets = crochetsRestants(sujet, texte);
  const segments = segmentsTexto(personnaliser(texte, "Marie-Ève"));
  const parAppli = (!courriel || courrielConfigure) && (!texto || textosDirects);
  const parTelephone = courriel && !texto && !courrielConfigure;

  function choisirModele(m) {
    setModele(m.code);
    setSujet(m.sujet);
    setTexte(m.texte);
  }
  function basculer(cle, oui) {
    setCoches((c) => { const n = new Set(c); if (oui) n.add(cle); else n.delete(cle); return n; });
  }
  function inclureOccupants(oui) {
    setOccupants(oui);
    setCoches((c) => {
      const n = new Set(c);
      for (const d of destinataires || []) if (d.occupant) { if (oui) n.add(`${d.type}:${d.cibleId}`); else n.delete(`${d.type}:${d.cibleId}`); }
      return n;
    });
  }

  async function envoyer(mode) {
    setErreur("");
    if (!courriel && !texto) return setErreur("Choisis le courriel, le texto ou les deux.");
    if (!choisis.length) return setErreur("Choisis au moins un destinataire.");
    if (!texte.trim() || texte.trim() === "Bonjour {prénom},") return setErreur("Écris le message.");
    if (courriel && !sujet.trim()) return setErreur("Il manque l'objet du courriel.");
    if (crochets.length && !window.confirm(`Il reste ${crochets.join(", ")} à remplir. Envoyer quand même ?`)) return;
    const combien = mode === "TELEPHONE" ? `${avecCourriel} courriel${avecCourriel > 1 ? "s" : ""} en copie cachée` : `${choisis.length} personne${choisis.length > 1 ? "s" : ""}`;
    if (mode !== "TELEPHONE" && !window.confirm(`Envoyer ce message à ${combien} (${nomLieu}) ?`)) return;
    setEnCours(true);
    const res = await fetch("/api/memos/groupe", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ module, lieuId: lieuId || null, cibles: choisis.map((d) => `${d.type}:${d.cibleId}`), canaux: [courriel && "COURRIEL", texto && "TEXTO"].filter(Boolean), sujet, texte, mode }),
    });
    const r = await res.json().catch(() => ({}));
    setEnCours(false);
    if (!res.ok) return setErreur(r.erreur || "Erreur.");
    if (mode === "TELEPHONE" && r.cci?.length) {
      window.location.href = `mailto:?bcc=${encodeURIComponent(r.cci.join(","))}&subject=${encodeURIComponent(personnaliser(sujet, null))}&body=${encodeURIComponent(personnaliser(texte, null))}`;
    }
    setFait(r.resume);
    router.refresh();
  }

  return (
    <div role="dialog" aria-label={`Écrire à tous — ${nomLieu}`} style={{ border: `1.5px solid color-mix(in srgb, ${teinte.couleur} 45%, var(--border))`, borderRadius: 14, padding: 14, marginBottom: 12, background: `linear-gradient(160deg, ${teinte.fond} 0%, var(--surface) 60%)` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10, flexWrap: "wrap" }}>
        <span aria-hidden="true" style={{ fontSize: 22 }}>📣</span>
        <strong style={{ fontSize: 15, flex: 1, minWidth: 160 }}>Écrire à tous {lieu ? `— ${lieu.nom}` : ""}</strong>
        {!lieu && (
          <select value={lieuId} onChange={(e) => setLieuId(e.target.value)} aria-label={module === "IMMO" ? "Immeuble" : "Bâtiment"} style={{ ...champStyle, width: "auto", maxWidth: "100%", marginBottom: 0 }}>
            {lieux.length !== 1 && <option value="">{module === "IMMO" ? "Tous les immeubles" : "Tous les bâtiments"}</option>}
            {lieux.map((l) => <option key={l.id} value={l.id}>{l.nom}</option>)}
          </select>
        )}
        <button type="button" onClick={onFini} aria-label="Fermer" style={{ background: "none", border: "none", cursor: "pointer", fontSize: 20, color: "var(--text-muted)" }}>×</button>
      </div>

      {fait ? (
        <div>
          <p style={{ margin: "0 0 10px", fontSize: 14, fontWeight: 700, color: "var(--success)" }}>✓ {fait.texte} — noté dans le dossier de chacun.</p>
          <button type="button" onClick={onFini} style={petit(false)}>Fermer</button>
        </div>
      ) : (
        <>
          <div style={labelStyle}>Modèle</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
            {modelesDu(module).map((m) => <button key={m.code} type="button" onClick={() => choisirModele(m)} aria-pressed={modele === m.code} style={petit(modele === m.code, teinte.couleur)}>{m.icone} {m.label}</button>)}
          </div>

          <div style={labelStyle}>Envoyer par</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 16px", marginBottom: 10, fontSize: 13 }}>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
              <input type="checkbox" checked={courriel} onChange={(e) => setCourriel(e.target.checked)} /> ✉️ Courriel <span style={{ color: "var(--text-muted)" }}>({avecCourriel} sur {choisis.length})</span>
            </label>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: textosDirects ? "pointer" : "not-allowed", opacity: textosDirects ? 1 : 0.55 }} title={textosDirects ? undefined : `Exige les Textos automatiques (${OU_TEXTOS})`}>
              <input type="checkbox" checked={texto} disabled={!textosDirects} onChange={(e) => setTexto(e.target.checked)} /> 💬 Texto <span style={{ color: "var(--text-muted)" }}>({avecTexto} sur {choisis.length}){textosDirects ? "" : " — exige les Textos automatiques"}</span>
            </label>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 4 }}>
            <span style={{ ...labelStyle, marginBottom: 0 }}>Destinataires ({choisis.length} sur {visibles.length})</span>
            <button type="button" onClick={() => setCoches(new Set(visibles.map((d) => `${d.type}:${d.cibleId}`)))} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 12, fontWeight: 700, color: "var(--accent-ombre)", fontFamily: "inherit" }}>Tous</button>
            <button type="button" onClick={() => setCoches(new Set())} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 12, fontWeight: 700, color: "var(--accent-ombre)", fontFamily: "inherit" }}>Aucun</button>
            {nbOccupants > 0 && (
              <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, cursor: "pointer" }}>
                <input type="checkbox" checked={occupants} onChange={(e) => inclureOccupants(e.target.checked)} /> Inclure les locataires et occupants ({nbOccupants})
              </label>
            )}
          </div>
          <div style={{ maxHeight: 210, overflowY: "auto", border: "1px solid var(--border)", borderRadius: 10, background: "var(--surface)", marginBottom: 10 }}>
            {destinataires === null && <p style={{ margin: 0, padding: 10, fontSize: 13, color: "var(--text-muted)" }}>Chargement…</p>}
            {destinataires && visibles.length === 0 && <p style={{ margin: 0, padding: 10, fontSize: 13, color: "var(--text-muted)" }}>{module === "IMMO" ? "Aucun locataire avec un bail en cours ici." : "Aucun copropriétaire inscrit ici."}</p>}
            {visibles.map((d) => {
              const cle = `${d.type}:${d.cibleId}`;
              return (
                <label key={cle} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 10px", borderTop: "1px solid var(--border)", fontSize: 13, cursor: "pointer" }}>
                  <input type="checkbox" checked={coches.has(cle)} onChange={(e) => basculer(cle, e.target.checked)} />
                  <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}><strong>{d.libelle}</strong> <span style={{ color: "var(--text-muted)" }}>· {d.detail}</span></span>
                  <span title={d.courriel || "Pas de courriel"} style={{ opacity: courrielOk(d.courriel) ? 1 : 0.25 }}>✉️</span>
                  <span title={d.telephone || "Pas de téléphone"} style={{ opacity: telephoneOk(d.telephone) ? 1 : 0.25 }}>💬</span>
                </label>
              );
            })}
          </div>

          {courriel && <input value={sujet} onChange={(e) => setSujet(e.target.value)} placeholder="Objet du courriel" aria-label="Objet" style={champStyle} />}
          <textarea value={texte} onChange={(e) => setTexte(e.target.value)} rows={6} aria-label="Message" style={{ ...champStyle, resize: "vertical" }} />
          <div style={{ display: "flex", flexWrap: "wrap", gap: "2px 14px", fontSize: 11.5, color: "var(--text-muted)", marginBottom: 8 }}>
            <span>{"{prénom}"} devient le prénom de chacun.</span>
            {texto && <span>≈ {segments} texto{segments > 1 ? "s" : ""} par personne.</span>}
            {crochets.length > 0 && <span style={{ color: "var(--avertissement)", fontWeight: 700 }}>À remplir : {crochets.join(", ")}</span>}
          </div>
          <Erreur texte={erreur} />
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            {parAppli && (
              <button type="button" disabled={enCours || !choisis.length} onClick={() => envoyer("APPLI")} style={{ ...petit(false), border: "none", background: teinte.degrade, color: "#fff", padding: "9px 16px", fontSize: 13.5 }}>
                {enCours ? "Envoi…" : `📣 Envoyer à ${choisis.length} personne${choisis.length > 1 ? "s" : ""}`}
              </button>
            )}
            {parTelephone && (
              <button type="button" disabled={enCours || !avecCourriel} onClick={() => envoyer("TELEPHONE")} style={{ ...petit(false), border: "none", background: teinte.degrade, color: "#fff", padding: "9px 16px", fontSize: 13.5 }}>
                ✉️ Ouvrir dans mon courriel (copie cachée)
              </button>
            )}
            <button type="button" onClick={onFini} style={petit(false)}>Annuler</button>
            <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
              {!parAppli && !parTelephone ? "L'envoi de courriel n'est pas configuré : envoie le courriel et le texto séparément. " : parTelephone ? "L'envoi de courriel n'est pas configuré : les adresses vont en copie cachée. " : ""}Noté dans le dossier de chacun.
            </span>
          </div>
        </>
      )}
    </div>
  );
}
