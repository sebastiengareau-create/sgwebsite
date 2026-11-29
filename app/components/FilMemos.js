"use client";

// Mémos internes de l'Immobilier et de la Copropriété (lib/memos.js) : le
// fil d'une fiche (locataire, copropriétaire, logement, unité, immeuble,
// bâtiment, bail, réparation, demande), ses cartes, le formulaire et les
// boutons Appeler, Texto et Courriel — chaque envoi noté dans le fil. Aussi
// utilisé par la page Mémos du module (PageMemos.js). Jamais sur les
// portails ; « Confidentiel » : gérants seulement. Toujours modifiable.

import { useState } from "react";
import Link from "next/link";
import { Icone, stylePanneau, TitrePanneau } from "./StyleSection";
import { champStyle, labelStyle, boutonLien, Erreur, useApi } from "../elevage/ui";
import { lienTexto } from "@/lib/textos";
import EnvoiGroupe from "./EnvoiGroupe";
import {
  TYPES_MEMO, TYPES_LIEN, typeMemo, etatRappel, trierMemos, dateHeureMemo, resumeFil, estPersonne, jourQuebec, fusionnerLiens, liensAffiches, resumeResultats, personnaliser,
} from "@/lib/memosCalculs";

export const TEINTE_MODULE = {
  IMMO: { couleur: "var(--immo)", fond: "var(--immo-fond)", degrade: "linear-gradient(120deg, #5b3aa6, var(--immo-fort))" },
  COPRO: { couleur: "var(--copro)", fond: "var(--copro-fond)", degrade: "linear-gradient(120deg, #1d4d98, var(--copro-fort))" },
};

const prenom = (nom) => String(nom || "").trim().split(/\s+/)[0] || "";
const boutonPetit = (couleur = "var(--text)") => ({
  display: "inline-flex", alignItems: "center", gap: 5, padding: "6px 10px", borderRadius: 9, border: "1px solid var(--border)",
  background: "var(--surface)", color: couleur, fontSize: 12.5, fontWeight: 700, cursor: "pointer", textDecoration: "none", fontFamily: "inherit", whiteSpace: "nowrap",
});
const boutonModule = (module) => ({ ...boutonPetit("#fff"), border: "none", background: TEINTE_MODULE[module].degrade, padding: "8px 14px", fontSize: 13 });

// ---------- Tuile du type ----------

export function TuileType({ type, taille = 34 }) {
  const t = typeMemo(type);
  return (
    <span aria-hidden="true" style={{
      width: taille, height: taille, borderRadius: 10, flexShrink: 0, display: "inline-flex", alignItems: "center", justifyContent: "center",
      fontSize: taille * 0.5, background: `color-mix(in srgb, ${t.couleur} 16%, var(--surface))`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${t.couleur} 30%, transparent)`,
    }}>{t.icone}</span>
  );
}

// ---------- Appeler, Texto, Courriel ----------

// Boutons pour joindre une personne : { type, cibleId, libelle, telephone, courriel }
export function BoutonsContact({ personne, onContact, compact = false }) {
  if (!personne.telephone && !personne.courriel) return null;
  return (
    <span style={{ display: "inline-flex", flexWrap: "wrap", gap: 6 }}>
      {personne.telephone && (
        <a href={`tel:${personne.telephone}`} onClick={() => onContact("APPEL", personne)} style={boutonPetit("var(--success)")} title={`Appeler ${personne.libelle}`}>
          <Icone nom="telephone" taille={14} />{compact ? null : "Appeler"}
        </a>
      )}
      {personne.telephone && (
        <button type="button" onClick={() => onContact("TEXTO", personne)} style={boutonPetit("#0e9aa7")} title={`Texto à ${personne.libelle}`}>
          <Icone nom="bulle" taille={14} />{compact ? null : "Texto"}
        </button>
      )}
      {personne.courriel && (
        <button type="button" onClick={() => onContact("COURRIEL", personne)} style={boutonPetit("var(--bleu)")} title={`Courriel à ${personne.libelle}`}>
          <Icone nom="courriel" taille={14} />{compact ? null : "Courriel"}
        </button>
      )}
    </span>
  );
}

// Fenêtre d'envoi : « Noter l'appel » en un clic, texto (de l'appli ou de
// Messages), courriel (de l'appli ou du courriel du téléphone) — noté dans
// le fil. liens : fiche d'où l'on écrit (s'ajoute au mémo)
export function Composer({ module, canal, personne, liens = [], textosDirects, courrielConfigure, onFini }) {
  const { appeler, enCours, erreur } = useApi();
  const [texte, setTexte] = useState(canal === "APPEL" ? "" : `Bonjour ${prenom(personne.libelle)},\n\n`);
  const [sujet, setSujet] = useState("");
  const [fait, setFait] = useState("");
  const t = typeMemo(canal);
  const coordonnee = canal === "COURRIEL" ? personne.courriel : personne.telephone;

  async function noter(mode) {
    const corps = { module, canal, personne: { type: personne.type, cibleId: personne.cibleId }, liens: liens.map((l) => ({ type: l.type, cibleId: l.cibleId })), texte, sujet, mode };
    const r = await appeler("/api/memos/envoyer", "POST", corps);
    if (!r) return;
    if (mode === "TELEPHONE") {
      // Noté d'abord, puis ouvert dans Messages ou le courriel du téléphone
      const lien = canal === "TEXTO"
        ? lienTexto(personne.telephone, texte.trim(), navigator.userAgent)
        : `mailto:${personne.courriel}?subject=${encodeURIComponent(sujet.trim())}&body=${encodeURIComponent(texte.trim())}`;
      if (lien) window.location.href = lien;
    }
    setFait(canal === "APPEL" ? "Appel noté dans les mémos." : mode === "APPLI" ? `${t.label} envoyé et noté dans les mémos.` : `${t.label} noté dans les mémos.`);
    setTimeout(onFini, 1600);
  }

  return (
    <div role="dialog" aria-label={`${t.label} — ${personne.libelle}`} style={{
      border: `1.5px solid color-mix(in srgb, ${t.couleur} 45%, var(--border))`, borderRadius: 14, padding: 14, marginBottom: 12,
      background: `linear-gradient(160deg, color-mix(in srgb, ${t.couleur} 9%, var(--surface)) 0%, var(--surface) 70%)`,
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
        <TuileType type={canal} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: 14.5 }}>{canal === "APPEL" ? `Appel à ${personne.libelle}` : canal === "TEXTO" ? `Texto à ${personne.libelle}` : `Courriel à ${personne.libelle}`}</div>
          <div style={{ fontSize: 12, color: "var(--text-muted)", overflowWrap: "anywhere" }}>{coordonnee}</div>
        </div>
        <button type="button" onClick={onFini} aria-label="Fermer" style={{ ...boutonLien, fontSize: 18, color: "var(--text-muted)" }}>×</button>
      </div>
      {fait ? (
        <p style={{ margin: 0, fontSize: 13.5, fontWeight: 700, color: "var(--success)" }}>✓ {fait}</p>
      ) : (
        <>
          {canal === "COURRIEL" && <input value={sujet} onChange={(e) => setSujet(e.target.value)} placeholder="Objet du courriel" aria-label="Objet" style={champStyle} />}
          <textarea
            value={texte} onChange={(e) => setTexte(e.target.value)} rows={canal === "APPEL" ? 2 : 4} aria-label={canal === "APPEL" ? "Résumé de l'appel" : "Message"}
            placeholder={canal === "APPEL" ? "Résumé de l'appel (facultatif) : ce qui a été dit, ce qui est convenu…" : ""} style={{ ...champStyle, resize: "vertical" }}
          />
          <Erreur texte={erreur} />
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            {canal === "APPEL" && <button type="button" disabled={enCours} onClick={() => noter(null)} style={boutonModule(module)}>📞 Noter l'appel</button>}
            {canal === "TEXTO" && textosDirects && <button type="button" disabled={enCours} onClick={() => noter("APPLI")} style={boutonModule(module)}>💬 Envoyer le texto</button>}
            {canal === "TEXTO" && <button type="button" disabled={enCours} onClick={() => noter("TELEPHONE")} style={textosDirects ? boutonPetit() : boutonModule(module)}>Ouvrir dans Messages</button>}
            {canal === "COURRIEL" && courrielConfigure && <button type="button" disabled={enCours} onClick={() => noter("APPLI")} style={boutonModule(module)}>✉️ Envoyer le courriel</button>}
            {canal === "COURRIEL" && <button type="button" disabled={enCours} onClick={() => noter("TELEPHONE")} style={courrielConfigure ? boutonPetit() : boutonModule(module)}>Ouvrir dans mon courriel</button>}
            <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
              {canal === "APPEL" ? "Le numéro se compose sur ton téléphone ; un clic note l'appel dans le fil." : canal === "TEXTO" ? (textosDirects ? "Part du numéro de l'entreprise." : "Part de ton téléphone.") + " Noté dans le fil." : (courrielConfigure ? "Part de l'adresse de l'entreprise." : "S'ouvre dans ton courriel.") + " Noté dans le fil."}
            </span>
          </div>
        </>
      )}
    </div>
  );
}

// ---------- Formulaire d'un mémo (nouveau ou modifié) ----------

// fixes : liens qui restent (la fiche d'où l'on écrit) ; suggeres : personnes
// de la fiche à cocher ; personnes et lieux : à ajouter au besoin
export function FormulaireMemo({ module, memo = null, fixes = [], suggeres = [], cocher = false, personnes = [], lieux = [], administrateurs = [], moi, onFini }) {
  const { appeler, enCours, erreur, setErreur } = useApi();
  const [type, setType] = useState(memo?.type || "NOTE");
  const [texte, setTexte] = useState(memo?.texte || "");
  const [epingle, setEpingle] = useState(Boolean(memo?.epingle));
  const [confidentiel, setConfidentiel] = useState(Boolean(memo?.confidentiel));
  const [rappelLe, setRappelLe] = useState(memo?.rappelLe ? memo.rappelLe.slice(0, 10) : "");
  const [responsableId, setResponsableId] = useState(memo?.responsableId || (administrateurs.some((a) => a.id === moi?.id) ? moi.id : ""));
  const cles = new Set(fixes.map((l) => `${l.type}:${l.cibleId}`));
  const [coches, setCoches] = useState(() => new Set(cocher ? suggeres.map((s) => `${s.type}:${s.cibleId}`) : []));
  // Liens ajoutés ou gardés (modification : tous ceux du mémo)
  const [autres, setAutres] = useState(() => (memo ? memo.liens.filter((l) => !cles.has(`${l.type}:${l.cibleId}`)) : []));
  const choisis = new Set([...cles, ...coches, ...autres.map((l) => `${l.type}:${l.cibleId}`)]);
  const ajoutables = [...personnes, ...lieux.map((l) => ({ type: l.type, cibleId: l.id, libelle: l.nom, detail: TYPES_LIEN[module][l.type].label }))].filter((p) => !choisis.has(`${p.type}:${p.cibleId}`));

  async function enregistrer(e) {
    e.preventDefault();
    if (!texte.trim()) return setErreur("Écris le mémo.");
    const liens = fusionnerLiens(fixes, suggeres.filter((s) => coches.has(`${s.type}:${s.cibleId}`)), autres).map((l) => ({ type: l.type, cibleId: l.cibleId }));
    if (!liens.length) return setErreur("Choisis à qui ou à quoi se rattache le mémo (une personne, un immeuble…).");
    const corps = { module, type, texte, epingle, liens, rappelLe, responsableId: rappelLe ? responsableId : "", ...(moi?.gerant && { confidentiel }) };
    const r = await appeler(memo ? `/api/memos/${memo.id}` : "/api/memos", memo ? "PATCH" : "POST", corps);
    if (r) onFini();
  }

  const puce = (l, retirer) => (
    <span key={`${l.type}:${l.cibleId}`} style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 700, padding: "4px 9px", borderRadius: 999, background: "var(--surface-alt)", border: "1px solid var(--border)" }}>
      {TYPES_LIEN[module][l.type]?.icone} {l.libelle}
      {retirer && <button type="button" onClick={retirer} aria-label={`Retirer ${l.libelle}`} style={{ ...boutonLien, fontSize: 14, color: "var(--text-muted)", lineHeight: 1 }}>×</button>}
    </span>
  );

  return (
    <form onSubmit={enregistrer} style={{ border: "1px solid var(--border)", borderRadius: 14, padding: 14, marginBottom: 12, background: "var(--surface-alt)" }}>
      <div role="radiogroup" aria-label="Type de mémo" style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
        {TYPES_MEMO.map((t) => {
          const actif = t.code === type;
          return (
            <button key={t.code} type="button" role="radio" aria-checked={actif} onClick={() => setType(t.code)} style={{
              ...boutonPetit(actif ? "#fff" : "var(--text)"), background: actif ? t.couleur : "var(--surface)", borderColor: actif ? t.couleur : "var(--border)",
            }}>{t.icone} {t.label}</button>
          );
        })}
      </div>
      <textarea value={texte} onChange={(e) => setTexte(e.target.value)} rows={4} autoFocus={!memo} aria-label="Mémo" placeholder="Ce qui a été dit, constaté ou convenu…" style={{ ...champStyle, resize: "vertical" }} />

      <div style={{ ...labelStyle, marginTop: 2 }}>Concerne</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center", marginBottom: 8 }}>
        {fixes.map((l) => puce(l))}
        {suggeres.map((s) => {
          const cle = `${s.type}:${s.cibleId}`;
          return (
            <label key={cle} style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12.5, fontWeight: 600, cursor: "pointer" }}>
              <input type="checkbox" checked={coches.has(cle)} onChange={(e) => setCoches((c) => { const n = new Set(c); if (e.target.checked) n.add(cle); else n.delete(cle); return n; })} />
              {s.libelle}
            </label>
          );
        })}
        {autres.map((l) => puce(l, () => setAutres((a) => a.filter((x) => !(x.type === l.type && x.cibleId === l.cibleId)))))}
        {ajoutables.length > 0 && (
          <select value="" aria-label="Ajouter une personne ou un lieu" onChange={(e) => {
            const p = ajoutables.find((x) => `${x.type}:${x.cibleId}` === e.target.value);
            if (p) setAutres((a) => [...a, { type: p.type, cibleId: p.cibleId, libelle: p.libelle }]);
          }} style={{ ...champStyle, width: "auto", maxWidth: "100%", marginBottom: 0, padding: "5px 8px", fontSize: 12.5 }}>
            <option value="">+ Ajouter…</option>
            {ajoutables.map((p) => <option key={`${p.type}:${p.cibleId}`} value={`${p.type}:${p.cibleId}`}>{p.libelle}{p.detail ? ` — ${p.detail}` : ""}</option>)}
          </select>
        )}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 8 }}>
        <label style={{ display: "block" }}>
          <span style={labelStyle}>Rappel le (facultatif)</span>
          <input type="date" value={rappelLe} min={memo ? undefined : jourQuebec()} onChange={(e) => setRappelLe(e.target.value)} style={champStyle} />
        </label>
        {rappelLe && (
          <label style={{ display: "block" }}>
            <span style={labelStyle}>Pour</span>
            <select value={responsableId} onChange={(e) => setResponsableId(e.target.value)} style={champStyle}>
              <option value="">— Moi —</option>
              {administrateurs.map((a) => <option key={a.id} value={a.id}>{a.nom}{a.id === moi?.id ? " (moi)" : ""}</option>)}
            </select>
          </label>
        )}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 16px", margin: "2px 0 10px" }}>
        <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, cursor: "pointer" }}>
          <input type="checkbox" checked={epingle} onChange={(e) => setEpingle(e.target.checked)} /> 📌 Épingler en haut du fil
        </label>
        {moi?.gerant && (
          <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, cursor: "pointer" }}>
            <input type="checkbox" checked={confidentiel} onChange={(e) => setConfidentiel(e.target.checked)} /> 🔒 Confidentiel (gérants seulement)
          </label>
        )}
      </div>
      <Erreur texte={erreur} />
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <button type="submit" disabled={enCours} style={boutonModule(module)}>{memo ? "Enregistrer" : "Ajouter le mémo"}</button>
        <button type="button" onClick={onFini} style={boutonPetit("var(--text-muted)")}>Annuler</button>
        <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>Interne : jamais sur les portails.</span>
      </div>
    </form>
  );
}

// ---------- Carte d'un mémo ----------

const ENVOIS = { ENVOYE: "envoyé par l'appli", OUVERT: "ouvert sur le téléphone" };

export function CarteMemo({ module, memo: m, cible = null, onContact, onModifier, surligne = false }) {
  const { appeler, enCours, erreur } = useApi();
  const t = typeMemo(m.type);
  const rappel = etatRappel(m);
  // Envoi groupé : ses destinataires sont dans le résultat, pas en puces
  const groupe = Array.isArray(m.resultats);
  const ici = (l) => cible && l.type === cible.type && l.cibleId === cible.id;
  // Sur la fiche d'une personne, ses boutons sont déjà en tête du fil
  const personnes = groupe ? [] : m.liens.filter((l) => estPersonne(module, l.type) && !l.retire && (l.telephone || l.courriel) && !ici(l));
  const liens = groupe ? m.liens.filter((l) => TYPES_LIEN[module][l.type]?.lieu && !ici(l)) : liensAffiches(module, m.liens, cible);
  const patch = (corps) => appeler(`/api/memos/${m.id}`, "PATCH", { module, ...corps });
  return (
    <article id={`memo-${m.id}`} style={{
      display: "flex", gap: 12, padding: 12, borderRadius: 14, marginBottom: 10, position: "relative",
      border: `1px solid ${surligne ? TEINTE_MODULE[module].couleur : "var(--border)"}`,
      boxShadow: surligne ? `0 0 0 3px color-mix(in srgb, ${TEINTE_MODULE[module].couleur} 25%, transparent)` : "none",
      background: m.epingle ? `linear-gradient(160deg, color-mix(in srgb, ${t.couleur} 8%, var(--surface)) 0%, var(--surface) 70%)` : "var(--surface)",
      borderLeft: `4px solid ${t.couleur}`,
    }}>
      <TuileType type={m.type} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "2px 8px" }}>
          <strong style={{ fontSize: 13.5, color: t.couleur }}>{t.label}</strong>
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{dateHeureMemo(m.creeLe)}{m.auteurNom ? ` · ${m.auteurNom}` : ""}</span>
          {m.epingle && <span title="Épinglé" style={{ fontSize: 12 }}>📌</span>}
          {m.confidentiel && <span title="Confidentiel : gérants seulement" style={{ fontSize: 11.5, fontWeight: 700, color: "var(--danger)" }}>🔒 Confidentiel</span>}
        </div>
        {liens.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 5, margin: "5px 0 2px" }}>
            {liens.map((l) => {
              const contenu = <>{TYPES_LIEN[module][l.type]?.icone} {l.libelle}</>;
              const style = { fontSize: 11.5, fontWeight: 700, padding: "2px 8px", borderRadius: 999, background: estPersonne(module, l.type) ? TEINTE_MODULE[module].fond : "var(--surface-alt)", color: "var(--text)", textDecoration: "none", border: "1px solid var(--border)" };
              return l.href ? <Link key={`${l.type}:${l.cibleId}`} href={l.href} style={style}>{contenu}</Link> : <span key={`${l.type}:${l.cibleId}`} style={{ ...style, opacity: l.retire ? 0.6 : 1 }}>{contenu}</span>;
            })}
          </div>
        )}
        {groupe && m.sujet && <div style={{ margin: "6px 0 0", fontSize: 13.5, fontWeight: 800 }}>{m.sujet}</div>}
        <p style={{ margin: "6px 0 0", fontSize: 13.5, lineHeight: 1.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{groupe ? personnaliser(m.texte, null) : m.texte}</p>
        {groupe && <ResultatsGroupe resultats={m.resultats} module={module} telephone={m.envoi === "OUVERT"} />}
        {rappel && (
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 8 }}>
            <span style={{
              display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 800, padding: "3px 10px", borderRadius: 999,
              color: rappel.couleur, background: `color-mix(in srgb, ${rappel.couleur} 13%, var(--surface))`,
            }}>
              <Icone nom={rappel.code === "FAIT" ? "crochet" : "cloche"} taille={13} />
              {rappel.code === "FAIT" ? `Rappel fait${m.faitPar ? ` par ${m.faitPar}` : ""}` : `Rappel : ${rappel.label}`}
              {rappel.code !== "FAIT" && m.responsableNom ? ` · ${m.responsableNom}` : ""}
            </span>
            {rappel.code === "FAIT"
              ? <button type="button" disabled={enCours} onClick={() => patch({ fait: false })} style={{ ...boutonLien, color: "var(--text-muted)", fontWeight: 700 }}>Annuler « Fait »</button>
              : <button type="button" disabled={enCours} onClick={() => patch({ fait: true })} style={boutonPetit("var(--success)")}><Icone nom="crochet" taille={13} />Fait</button>}
          </div>
        )}
        <Erreur texte={erreur} />
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 12px", marginTop: 8 }}>
          {onContact && personnes.slice(0, 2).map((p) => (
            <span key={`${p.type}:${p.cibleId}`} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              {personnes.length > 1 && <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{prenom(p.libelle)}</span>}
              <BoutonsContact personne={p} onContact={onContact} compact />
            </span>
          ))}
          <span style={{ display: "inline-flex", gap: 12, marginLeft: "auto" }}>
            <button type="button" disabled={enCours} onClick={() => patch({ epingle: !m.epingle })} style={{ ...boutonLien, color: "var(--text-muted)", fontWeight: 700 }}>{m.epingle ? "Désépingler" : "Épingler"}</button>
            <button type="button" onClick={() => onModifier(m)} style={{ ...boutonLien, color: "var(--accent-ombre)", fontWeight: 700 }}>Modifier</button>
            <button type="button" disabled={enCours} onClick={() => { if (window.confirm("Supprimer ce mémo ?")) appeler(`/api/memos/${m.id}?module=${module}`, "DELETE"); }} style={{ ...boutonLien, color: "var(--danger)", fontWeight: 700 }}>Supprimer</button>
          </span>
        </div>
        {(m.modifieLe || (m.envoi && !groupe)) && (
          <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 6 }}>
            {[m.envoi && !groupe && ENVOIS[m.envoi], m.modifieLe && `modifié le ${dateHeureMemo(m.modifieLe)}${m.modifiePar ? ` par ${m.modifiePar}` : ""}`].filter(Boolean).join(" · ")}
          </div>
        )}
      </div>
    </article>
  );
}

// Résultat d'un envoi groupé : le résumé, et chaque destinataire au besoin
const ETATS_ENVOI = { ENVOYE: ["envoyé", "var(--success)"], OUVERT: ["copie cachée", "var(--bleu)"], ECHEC: ["échec", "var(--danger)"], SANS: ["aucun", "var(--text-muted)"] };
function ResultatsGroupe({ resultats, module, telephone }) {
  const [ouvert, setOuvert] = useState(false);
  const r = resumeResultats(resultats);
  const etat = (code, icone) => {
    if (!code) return null;
    const [label, couleur] = ETATS_ENVOI[code] || ["—", "var(--text-muted)"];
    return <span style={{ color: couleur, fontWeight: 700, whiteSpace: "nowrap" }}>{icone} {label}</span>;
  };
  return (
    <div style={{ marginTop: 8, padding: "7px 10px", borderRadius: 10, background: TEINTE_MODULE[module].fond, fontSize: 12.5 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "2px 10px" }}>
        <span style={{ fontWeight: 700 }}>📣 {r.texte}{telephone ? " (courriel du téléphone)" : ""}</span>
        <button type="button" onClick={() => setOuvert((x) => !x)} aria-expanded={ouvert} style={{ ...boutonLien, fontSize: 12, fontWeight: 700, color: "var(--accent-ombre)" }}>{ouvert ? "Masquer" : "Voir les destinataires"}</button>
      </div>
      {ouvert && (
        <div style={{ marginTop: 6, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 3 }}>
          {resultats.map((x) => {
            const href = TYPES_LIEN[module][x.type]?.href?.(x.cibleId);
            return (
              <div key={`${x.type}:${x.cibleId}`} style={{ display: "flex", flexWrap: "wrap", gap: "0 10px", alignItems: "baseline" }}>
                <span style={{ minWidth: 0, flex: "1 1 160px" }}>
                  {href ? <Link href={href} style={{ color: "var(--text)", fontWeight: 700 }}>{x.nom}</Link> : <strong>{x.nom}</strong>}
                  <span style={{ color: "var(--text-muted)" }}> · {x.detail}</span>
                </span>
                {etat(x.courriel, "✉️")}{etat(x.texto, "💬")}
                {x.erreur && <span style={{ flexBasis: "100%", fontSize: 11.5, color: "var(--danger)" }}>{x.erreur}</span>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---------- Fil d'une fiche ----------

const VISIBLES = 6;

// Données : donneesFil (lib/memos.js). cible : { type, id } ; libelle : nom
// de la fiche ; cocher : personnes de la fiche cochées d'office (bail)
export default function FilMemos({ module, cible, libelle, memos, contacts = [], personnes = [], administrateurs = [], moi, textosDirects, courrielConfigure, cocher = false }) {
  const [formulaire, setFormulaire] = useState(false);
  const [edition, setEdition] = useState(null);
  const [envoi, setEnvoi] = useState(null);
  const [tout, setTout] = useState(false);
  const [groupe, setGroupe] = useState(false);
  const fiche = { type: cible.type, cibleId: cible.id, libelle };
  // Fiche d'un immeuble ou d'un bâtiment : écrire à tous ceux qui y habitent
  const lieu = TYPES_LIEN[module][cible.type]?.lieu ? { id: cible.id, nom: libelle } : null;
  const suggeres = contacts.filter((c) => !(c.type === cible.type && c.cibleId === cible.id));
  const tries = trierMemos(memos);
  const affiches = tout ? tries : tries.slice(0, VISIBLES);
  const ouvrirContact = (canal, personne) => { setEnvoi({ canal, personne }); setFormulaire(false); setEdition(null); setGroupe(false); };
  const commun = { module, personnes, administrateurs, moi };

  return (
    <section id="memos" style={stylePanneau} aria-label="Mémos internes">
      <TitrePanneau
        icone="crayon" teinte={TEINTE_MODULE[module]} titre="Mémos internes" sousTitre={resumeFil(memos)}
        droite={<button type="button" onClick={() => { setFormulaire((v) => !v); setEdition(null); setEnvoi(null); setGroupe(false); }} style={boutonModule(module)}>{formulaire ? "Annuler" : "+ Mémo"}</button>}
      />
      {lieu && !groupe && (
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "8px 10px", borderRadius: 12, background: TEINTE_MODULE[module].fond, marginBottom: 12 }}>
          <span style={{ minWidth: 0, fontSize: 13 }}>Coupure d'eau, travaux, {module === "IMMO" ? "entrée dans les logements" : "assemblée"}… <strong>un message à tous les {module === "IMMO" ? "locataires" : "copropriétaires"}</strong>, noté dans le dossier de chacun.</span>
          <button type="button" onClick={() => { setGroupe(true); setFormulaire(false); setEnvoi(null); setEdition(null); }} style={boutonPetit(TEINTE_MODULE[module].couleur)}>📣 Écrire à tous</button>
        </div>
      )}
      {lieu && groupe && <EnvoiGroupe module={module} lieu={lieu} textosDirects={textosDirects} courrielConfigure={courrielConfigure} onFini={() => setGroupe(false)} />}
      {contacts.some((c) => c.telephone || c.courriel) && (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 6, marginBottom: 12 }}>
          {contacts.filter((c) => c.telephone || c.courriel).map((c) => (
            <div key={`${c.type}:${c.cibleId}`} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "8px 10px", borderRadius: 12, background: TEINTE_MODULE[module].fond }}>
              <span style={{ minWidth: 0, fontSize: 13 }}>
                <strong>{c.libelle}</strong>
                <span style={{ color: "var(--text-muted)" }}>{c.telephone ? ` · ${c.telephone}` : ""}</span>
              </span>
              <BoutonsContact personne={c} onContact={ouvrirContact} />
            </div>
          ))}
        </div>
      )}
      {envoi && (
        <Composer
          key={`${envoi.canal}:${envoi.personne.cibleId}`} module={module} canal={envoi.canal} personne={envoi.personne} liens={[fiche]}
          textosDirects={textosDirects} courrielConfigure={courrielConfigure} onFini={() => setEnvoi(null)}
        />
      )}
      {formulaire && <FormulaireMemo {...commun} fixes={[fiche]} suggeres={suggeres} cocher={cocher} onFini={() => setFormulaire(false)} />}
      {tries.length === 0 && !formulaire && (
        <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>Note un appel, une visite, une entente… Les mémos restent internes : le {module === "IMMO" ? "locataire" : "copropriétaire"} ne les voit jamais.</p>
      )}
      {affiches.map((m) => (edition?.id === m.id
        ? <FormulaireMemo key={m.id} {...commun} memo={m} fixes={[]} onFini={() => setEdition(null)} />
        : <CarteMemo key={m.id} module={module} memo={m} cible={cible} onContact={ouvrirContact} onModifier={(x) => { setEdition(x); setFormulaire(false); }} />))}
      {tries.length > VISIBLES && (
        <button type="button" onClick={() => setTout((x) => !x)} style={{ ...boutonLien, fontSize: 13, fontWeight: 700, color: "var(--accent-ombre)", padding: "4px 0 0" }}>
          {tout ? "Moins" : `Tous les mémos (${tries.length})`}
        </button>
      )}
    </section>
  );
}
