"use client";

// Modèles de lettres aux locataires (lib/modelesImmo.js) : offerts dans
// « Générer un document » de la fiche du bail, remplis avec ses données.

import { useRef, useState } from "react";
import BandeauImmo from "@/app/immobilier/BandeauImmo";
import { BoutonPlein } from "../../components/StyleSection";
import { SIGNATURES_MODELE, CATEGORIES_MODELE, CHAMPS_MODELE, MAX_MODELE, aCompleter } from "@/lib/modelesImmo";
import { CATEGORIES_DOCUMENTS, trouver } from "@/lib/immobilierCalculs";
import { NavImmo, Section, Vide, Erreur, BoutonTexte, champStyle, labelStyle, boutonPrincipal, useApi, RetourArriere } from "../ui";

const NOUVEAU = { nom: "", contenu: "Madame, Monsieur,\n\n", note: "", signature: "AUCUNE", categorie: "AVIS" };

export default function ModelesClient({ modeles, manquants }) {
  const [edition, setEdition] = useState(null); // id du modèle, ou "nouveau"
  const { appeler, enCours, erreur } = useApi();
  return (
    <div className="conteneur-page">
      <RetourArriere href="/immobilier/documents" />
      <BandeauImmo icone="📝" titre="Modèles de lettres" sousTitre="Tes lettres types aux locataires, remplies avec les données du bail." />
      <NavImmo actif="/immobilier/documents" />
      <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "0 0 12px" }}>
        Chaque modèle est offert dans <strong>Générer un document</strong> de la fiche d'un bail. Les champs entre accolades, comme {"{locataires}"} ou {"{loyer}"}, sont remplis avec le bail ; le texte se relit et se corrige avant de faire le PDF, à l'en-tête de l'entreprise, avec la date, les locataires et leur adresse. Les passages entre crochets [ … ] sont à compléter.
      </p>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginBottom: 14 }}>
        <BoutonPlein icone={edition === "nouveau" ? null : "plus"} onClick={() => setEdition((x) => (x === "nouveau" ? null : "nouveau"))}>{edition === "nouveau" ? "Annuler" : "Nouveau modèle"}</BoutonPlein>
        {manquants > 0 && (
          <BoutonTexte disabled={enCours} onClick={() => appeler("/api/immobilier/modeles", "POST", { retablir: true })}>
            {enCours ? "…" : `↺ Rétablir les modèles de départ (${manquants})`}
          </BoutonTexte>
        )}
      </div>
      <Erreur texte={erreur} />
      {edition === "nouveau" && <EditeurModele initial={NOUVEAU} onFini={() => setEdition(null)} />}
      {modeles.length === 0 && <Vide>Aucun modèle.</Vide>}
      {modeles.map((m) => (
        <Section
          key={m.id}
          titre={`📝 ${m.nom}`}
          droite={<BoutonTexte onClick={() => setEdition((x) => (x === m.id ? null : m.id))}>{edition === m.id ? "Fermer" : "Modifier"}</BoutonTexte>}
        >
          {edition === m.id ? <EditeurModele initial={m} onFini={() => setEdition(null)} /> : <ApercuModele m={m} />}
        </Section>
      ))}
    </div>
  );
}

function ApercuModele({ m }) {
  const sig = SIGNATURES_MODELE.find((s) => s.code === m.signature);
  const cat = trouver(CATEGORIES_DOCUMENTS, m.categorie);
  return (
    <>
      <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginBottom: 6 }}>
        {m.signature !== "AUCUNE" ? "✍️ " : ""}{sig?.label} · rangée dans {cat?.icone} {cat?.label}
      </div>
      {m.note && <p style={{ fontSize: 12.5, margin: "0 0 6px" }}>💡 {m.note}</p>}
      <div style={{ fontSize: 12.5, whiteSpace: "pre-wrap", maxHeight: 92, overflow: "hidden", color: "var(--text-muted)", maskImage: "linear-gradient(#000 60%, transparent)", WebkitMaskImage: "linear-gradient(#000 60%, transparent)" }}>{m.contenu}</div>
    </>
  );
}

function EditeurModele({ initial, onFini }) {
  const [m, setM] = useState({ ...NOUVEAU, ...initial });
  const zone = useRef(null);
  const { appeler, enCours, erreur } = useApi();
  const maj = (k, x) => setM((o) => ({ ...o, [k]: x }));
  // Insère {champ} là où est le curseur
  function inserer(cle) {
    const el = zone.current;
    const debut = el?.selectionStart ?? m.contenu.length;
    const fin = el?.selectionEnd ?? debut;
    const morceau = `{${cle}}`;
    maj("contenu", m.contenu.slice(0, debut) + morceau + m.contenu.slice(fin));
    requestAnimationFrame(() => { if (el) { el.focus(); el.selectionStart = el.selectionEnd = debut + morceau.length; } });
  }
  async function enregistrer() {
    if (await appeler("/api/immobilier/modeles", "POST", { modele: m })) onFini();
  }
  async function supprimer() {
    if (!confirm(`Supprimer le modèle « ${initial.nom} » ? Les documents déjà générés restent.`)) return;
    if (await appeler(`/api/immobilier/modeles?id=${encodeURIComponent(initial.id)}`, "DELETE")) onFini();
  }
  const crochets = aCompleter(m.contenu).length;
  return (
    <div style={{ marginTop: 4 }}>
      <label style={labelStyle}>Nom du modèle (titre de la lettre)</label>
      <input value={m.nom} maxLength={MAX_MODELE.nom} onChange={(e) => maj("nom", e.target.value)} style={champStyle} placeholder="Avis de déneigement" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 8 }}>
        <div>
          <label style={labelStyle}>Signature</label>
          <select value={m.signature} onChange={(e) => maj("signature", e.target.value)} style={champStyle}>
            {SIGNATURES_MODELE.map((s) => <option key={s.code} value={s.code}>{s.label}</option>)}
          </select>
        </div>
        <div>
          <label style={labelStyle}>Rangée dans</label>
          <select value={m.categorie} onChange={(e) => maj("categorie", e.target.value)} style={champStyle}>
            {CATEGORIES_MODELE.map((c) => <option key={c} value={c}>{trouver(CATEGORIES_DOCUMENTS, c)?.label}</option>)}
          </select>
        </div>
      </div>
      <label style={labelStyle}>Texte de la lettre</label>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginBottom: 6 }}>
        {Object.entries(CHAMPS_MODELE).map(([cle, lib]) => (
          <button key={cle} type="button" onClick={() => inserer(cle)} title={`Insérer {${cle}}`} style={{ fontSize: 11.5, padding: "3px 8px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--immo-fond)", color: "var(--text)", cursor: "pointer" }}>
            + {lib}
          </button>
        ))}
      </div>
      <textarea ref={zone} value={m.contenu} maxLength={MAX_MODELE.contenu} onChange={(e) => maj("contenu", e.target.value)} rows={16} style={{ ...champStyle, fontFamily: "inherit", lineHeight: 1.45, resize: "vertical" }} />
      <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "-4px 0 10px" }}>
        Commence à la formule d'appel : l'en-tête, la date, les locataires et le titre sont ajoutés tout seuls. Une ligne vide sépare les paragraphes ; une ligne « Objet : … » s'imprime en gras.{crochets > 0 && ` ${crochets} passage${crochets > 1 ? "s" : ""} entre crochets à compléter à chaque lettre.`}
      </p>
      <label style={labelStyle}>Note pour toi (facultatif, pas imprimée)</label>
      <textarea value={m.note} maxLength={MAX_MODELE.note} onChange={(e) => maj("note", e.target.value)} rows={2} style={{ ...champStyle, fontFamily: "inherit" }} placeholder="Quand l'utiliser, délais à respecter…" />
      <Erreur texte={erreur} />
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <button type="button" onClick={enregistrer} disabled={enCours} className="bouton-3d" style={{ ...boutonPrincipal, width: "auto", padding: "10px 18px" }}>{enCours ? "…" : "Enregistrer le modèle"}</button>
        {initial.id && <BoutonTexte couleur="var(--danger)" disabled={enCours} onClick={supprimer}>Supprimer</BoutonTexte>}
      </div>
    </div>
  );
}
