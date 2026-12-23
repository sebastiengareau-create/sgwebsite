"use client";

// Briques du parc des installations, communes à la page du parc et à la
// section Installation de la fiche du client : lignes d'état (connexion,
// version, sauvegarde, base, utilisateurs et modules), modifications en
// attente, jeton de santé et « Vérifier maintenant ».

import { useState } from "react";
import { Pastille, FOND_MARQUE } from "../../components/StyleSection";
import { etatConnexion, etatVersion, etatSauvegarde, etatMigrations, etatPlantages, ilYa, libelleModule, adresseSante, brancheDe, SURVEILLANCES } from "@/lib/parcCalculs";
import { BoutonTexte, lien, boutonContour, useApi, Erreur } from "../ui";

export const COULEURS_NIVEAU = {
  danger: "var(--danger)",
  attention: "#b7791f",
  info: "#2b6cb0",
  ok: "var(--success)",
  neutre: "var(--text-muted)",
};
const FONDS_NIVEAU = { danger: "#d1434322", attention: "#b7791f22", info: "#2b6cb022", ok: "#2f855a22", neutre: "#88888822" };

export function PastilleNiveau({ niveau, children }) {
  return <Pastille couleur={COULEURS_NIVEAU[niveau] || COULEURS_NIVEAU.neutre} fond={FONDS_NIVEAU[niveau] || FONDS_NIVEAU.neutre}>{children}</Pastille>;
}

function Ligne({ icone, niveau = "neutre", titre, children }) {
  return (
    <div className="ligne-info" style={{ display: "grid", gridTemplateColumns: "22px minmax(0, 1fr)", gap: 8, alignItems: "baseline", fontSize: 13.5, padding: "5px 0" }}>
      <span aria-hidden="true">{icone}</span>
      <div style={{ minWidth: 0 }}>
        <span style={{ color: "var(--text-muted)", fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.04em", marginRight: 8 }}>{titre}</span>
        <span style={{ color: COULEURS_NIVEAU[niveau] === COULEURS_NIVEAU.neutre ? "var(--text)" : COULEURS_NIVEAU[niveau], fontWeight: 700 }}>{children}</span>
      </div>
    </div>
  );
}

// Modifications de main pas encore appliquées, repliées sous leur nombre
export function Modifications({ version, lienGithub }) {
  const [ouvert, setOuvert] = useState(false);
  if (!version.modifications?.length) return null;
  return (
    <div style={{ margin: "2px 0 6px 30px" }}>
      <BoutonTexte onClick={() => setOuvert(!ouvert)}>{ouvert ? "▾ Masquer" : `▸ Voir ${version.enAttente > 1 ? `les ${version.enAttente} modifications` : "la modification"}`}</BoutonTexte>
      {ouvert && (
        <ol style={{ margin: "6px 0 0", paddingLeft: 18, fontSize: 12.5, lineHeight: 1.55, color: "var(--text)" }}>
          {version.modifications.map((m) => (
            <li key={m.sha}>
              {m.message} <span style={{ color: "var(--text-muted)", fontVariantNumeric: "tabular-nums" }}>· {m.sha}{m.date ? ` · ${new Date(m.date).toLocaleDateString("fr-CA", { day: "numeric", month: "short" })}` : ""}</span>
            </li>
          ))}
          {version.enAttente > version.modifications.length && <li style={{ listStyle: "none", color: "var(--text-muted)" }}>… et {version.enAttente - version.modifications.length} plus anciennes</li>}
        </ol>
      )}
      {ouvert && lienGithub && <div style={{ marginTop: 6 }}><a href={lienGithub} target="_blank" rel="noreferrer" style={{ ...lien, fontSize: 12.5 }}>Comparer sur GitHub ↗</a></div>}
    </div>
  );
}

// Plantages de la version qui roule, repliés sous leur nombre : la page, la
// sorte d'erreur et combien de fois
function Plantages({ liste, quand }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <div style={{ margin: "2px 0 6px 30px" }}>
      <BoutonTexte onClick={() => setOuvert(!ouvert)}>{ouvert ? "▾ Masquer" : "▸ Voir les pages touchées"}</BoutonTexte>
      {ouvert && (
        <ul style={{ margin: "6px 0 0", paddingLeft: 18, fontSize: 12.5, lineHeight: 1.55, color: "var(--text)", overflowWrap: "anywhere" }}>
          {liste.map((p) => (
            <li key={p.empreinte}>
              <strong>{p.page}</strong> · {p.nb} fois, {ilYa(p.dernierLe, quand)}{p.origine === "navigateur" ? " · dans le navigateur" : ""}
              <div style={{ color: "var(--text-muted)" }}>{p.type}{p.message ? ` : ${p.message}` : ""}</div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Lignes d'état d'une installation
export function LignesSante({ inst, maintenant, lienGithub }) {
  const quand = new Date(maintenant);
  const c = etatConnexion(inst, quand);
  const v = etatVersion(inst, quand);
  const s = etatSauvegarde(inst, quand);
  const m = etatMigrations(inst);
  const p = etatPlantages(inst, quand);
  const d = inst.sante?.details;
  const verifiee = inst.sante?.le ? ilYa(inst.sante.le, quand) : null;
  const versionTexte = v.code === "INCONNUE"
    ? v.label
    : `${v.label}${v.commit ? ` — version ${v.commit.slice(0, 7)}` : ""}`;
  return (
    <div>
      <Ligne icone="🔌" titre="Connexion" niveau={c.niveau}>
        {c.label}{verifiee && <span style={{ color: "var(--text-muted)", fontWeight: 500 }}> · vérifiée {verifiee}</span>}
        {c.detail && <span style={{ color: "var(--text-muted)", fontWeight: 500 }}> · {c.detail}</span>}
      </Ligne>
      {(v.code !== "INCONNUE" || v.commit || v.erreur) && (
        <>
          <Ligne icone="🏷️" titre="Version" niveau={v.niveau}>
            {versionTexte}
            {d?.version?.message && <span style={{ color: "var(--text-muted)", fontWeight: 500 }}> · « {d.version.message} »</span>}
            {v.erreur && <span style={{ color: "var(--text-muted)", fontWeight: 500 }}> · {v.erreur}</span>}
          </Ligne>
          <Modifications version={v} lienGithub={lienGithub} />
        </>
      )}
      {s && <Ligne icone="💾" titre="Sauvegarde" niveau={s.niveau}>{s.label}</Ligne>}
      {m && <Ligne icone="🗄️" titre="Base" niveau={m.niveau}>{m.label}</Ligne>}
      {p && <Ligne icone="⚠️" titre="Plantages" niveau={p.niveau}>{p.label}</Ligne>}
      {p?.liste.length > 0 && <Plantages liste={p.liste} quand={quand} />}
      {d && (
        <Ligne icone="👥" titre="Utilisation" niveau="neutre">
          {d.utilisateurs != null ? `${d.utilisateurs} utilisateur${d.utilisateurs > 1 ? "s" : ""} actif${d.utilisateurs > 1 ? "s" : ""}` : "—"}
          {d.profil && <span style={{ color: "var(--text-muted)", fontWeight: 500 }}> · profil {d.profil}</span>}
        </Ligne>
      )}
      {d?.modules?.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 5, margin: "4px 0 2px 30px" }}>
          {d.modules.map((code) => (
            <span key={code} style={{ fontSize: 11.5, fontWeight: 600, padding: "2px 9px", borderRadius: 999, background: "var(--surface-2, color-mix(in srgb, var(--text) 6%, transparent))", color: "var(--text-muted)" }}>{libelleModule(code)}</span>
          ))}
        </div>
      )}
    </div>
  );
}

// « Vérifier maintenant » : une installation (clientId) ou tout le parc
// (useApi rafraîchit la page une fois la réponse arrivée)
export function BoutonVerifier({ clientId = null, libelle = "↻ Vérifier maintenant", plein = false }) {
  const { appeler, enCours, erreur } = useApi();
  const verifier = () => appeler("/api/abonnements/parc/verifier", "POST", clientId ? { clientId } : {});
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
      <button type="button" onClick={verifier} disabled={enCours} style={plein ? { padding: "10px 16px", borderRadius: 12, border: "none", background: FOND_MARQUE, color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer", boxShadow: "0 6px 14px color-mix(in srgb, var(--marque, var(--accent)) 30%, transparent)", opacity: enCours ? 0.7 : 1 } : { ...boutonContour, cursor: "pointer", padding: "7px 12px", fontSize: 13 }}>
        {enCours ? "Vérification…" : libelle}
      </button>
      {erreur && <span style={{ color: "var(--danger)", fontSize: 12.5 }}>{erreur}</span>}
    </span>
  );
}

// Jeton de santé : généré ici, copié dans la variable JETON_SANTE du projet
// Railway du client ; affiché à la demande seulement
export function JetonSante({ clientId, configure }) {
  const { appeler, enCours, erreur } = useApi();
  const [jeton, setJeton] = useState("");
  const [copie, setCopie] = useState(false);
  const url = `/api/abonnements/clients/${clientId}/installation/jeton`;

  async function generer() {
    if (configure && !window.confirm("Remplacer le jeton ? L'ancien ne fonctionnera plus : il faudra mettre le nouveau dans la variable JETON_SANTE de son projet Railway.")) return;
    const r = await appeler(url, "POST");
    if (r?.jeton) setJeton(r.jeton);
  }
  async function afficher() {
    const r = await appeler(url, "GET");
    if (r?.jeton) setJeton(r.jeton);
  }
  async function retirer() {
    if (!window.confirm("Retirer le jeton ? kontrolshop ne verra plus la version, la sauvegarde ni les modules de cette installation.")) return;
    if (await appeler(url, "DELETE")) setJeton("");
  }
  async function copier() {
    try {
      await navigator.clipboard.writeText(jeton);
      setCopie(true);
      setTimeout(() => setCopie(false), 2000);
    } catch {
      // Presse-papiers refusé : le jeton reste affiché, à sélectionner
    }
  }

  return (
    <div style={{ fontSize: 13, background: "color-mix(in srgb, var(--text) 4%, transparent)", border: "1px solid var(--border)", borderRadius: 12, padding: "10px 12px", marginTop: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span style={{ fontWeight: 700 }}>🔑 Jeton de santé {configure ? <span style={{ color: "var(--success)" }}>· configuré</span> : <span style={{ color: "var(--text-muted)" }}>· aucun</span>}</span>
        <span style={{ display: "inline-flex", gap: 12, flexWrap: "wrap" }}>
          {configure && !jeton && <BoutonTexte onClick={afficher} disabled={enCours}>Afficher</BoutonTexte>}
          <BoutonTexte onClick={generer} disabled={enCours}>{configure ? "Nouveau jeton" : "Générer le jeton"}</BoutonTexte>
          {configure && <BoutonTexte onClick={retirer} disabled={enCours} couleur="var(--danger)">Retirer</BoutonTexte>}
        </span>
      </div>
      {jeton && (
        <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8, flexWrap: "wrap" }}>
          <code style={{ flex: "1 1 220px", minWidth: 0, wordBreak: "break-all", padding: "6px 9px", borderRadius: 8, background: "var(--surface)", border: "1px solid var(--border)", fontSize: 12.5 }}>{jeton}</code>
          <button type="button" onClick={copier} style={{ ...boutonContour, cursor: "pointer", padding: "6px 11px", fontSize: 12.5 }}>{copie ? "✓ Copié" : "Copier"}</button>
        </div>
      )}
      <p style={{ color: "var(--text-muted)", fontSize: 12.5, margin: "8px 0 0", lineHeight: 1.5 }}>
        Dans Railway : projet du client → son service → <strong>Variables</strong> → <code>JETON_SANTE</code> = ce jeton. Railway redéploie tout seul ; kontrolshop voit alors la version qui roule, la sauvegarde, la base et les modules.
      </p>
      <Erreur texte={erreur} />
    </div>
  );
}

// Résumé d'une installation : son adresse, sa branche et sa fréquence
export function infosSuivi(inst) {
  const adresse = adresseSante(inst);
  const branche = brancheDe(inst);
  const surveillance = SURVEILLANCES.find((s) => s.code === (inst.surveillance || "HEURE"))?.label;
  return { adresse, branche, surveillance };
}
