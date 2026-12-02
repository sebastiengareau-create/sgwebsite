"use client";

// Mes automatisations : des règles « Quand … alors … » composées par le
// propriétaire (lib/immobilierRegles.js) — liste avec interrupteur, retrait,
// suggestions d'un clic, nouvelle règle, et ce qu'elles ont fait.

import { useState } from "react";
import { TEINTES, BoutonContour } from "../../components/StyleSection";
import { DECLENCHEURS, ACTIONS, SUGGESTIONS, phraseRegle } from "@/lib/immobilierReglesDefs";
import { Panneau, Interrupteur, useApi, Erreur, champStyle, labelStyle } from "../ui";

const dateHeure = (d) => new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" }).format(new Date(d));
const dateLongue = (d) => new Intl.DateTimeFormat("fr-CA", { dateStyle: "long", timeZone: "UTC" }).format(new Date(d));
const trouver = (liste, code) => liste.find((x) => x.code === code);
const ICONES = { LETTRE_BIENVENUE: "💌", LIEN_PORTAIL: "🔑", RECU_PAIEMENT: "🧾", AVISER: "🔔" };
const NOUVELLE = { declencheur: "BAIL_SIGNE", action: "LETTRE_BIENVENUE", moment: "TOUT_DE_SUITE", jours: "7", envoyer: true };

export default function MesAutomatisations({ regles, journal, attente, courriel }) {
  const { appeler, enCours, erreur, setErreur } = useApi();
  const [ajout, setAjout] = useState(false);
  const [v, setV] = useState(NOUVELLE);
  const maj = (k, x) => setV((o) => ({ ...o, [k]: x }));
  const existe = (r) => regles.some((x) => x.declencheur === r.declencheur && x.action === r.action);
  const suggestions = SUGGESTIONS.filter((s) => !existe(s));
  const declencheur = trouver(DECLENCHEURS, v.declencheur);
  const actions = ACTIONS.filter((a) => a.pour.includes(v.declencheur));
  const action = trouver(ACTIONS, v.action);
  const apercu = { ...v, jours: Number(v.jours) || 0 };

  const envoyer = (corps) => appeler("/api/immobilier/automatisations/regles", "POST", corps);
  async function ajouter(regle) {
    const r = await envoyer({ action: "ajouter", regle });
    if (r) { setAjout(false); setV(NOUVELLE); }
  }
  function choisirDeclencheur(code) {
    const offertes = ACTIONS.filter((a) => a.pour.includes(code));
    setErreur("");
    setV((o) => ({ ...o, declencheur: code, action: offertes.some((a) => a.code === o.action) ? o.action : offertes[0].code, moment: trouver(DECLENCHEURS, code).bail ? o.moment : "TOUT_DE_SUITE" }));
  }

  return (
    <Panneau
      icone="echange" teinte={TEINTES.bleu} titre="Mes automatisations"
      sousTitre={regles.length === 0 ? "Quand … alors … : compose ce que l'appli fait toute seule" : `${regles.filter((r) => r.actif).length} active${regles.filter((r) => r.actif).length > 1 ? "s" : ""} sur ${regles.length}`}
      droite={!ajout && <BoutonContour onClick={() => { setAjout(true); setErreur(""); }} icone="plus">Nouvelle</BoutonContour>}
    >
      <Erreur texte={erreur} />

      {regles.map((r) => {
        const enAttente = attente.filter((x) => x.regleId === r.id);
        const derniere = journal.find((j) => j.regleId === r.id);
        return (
          <div key={r.id} style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: "12px 0", borderTop: "1px solid var(--border)", opacity: r.actif ? 1 : 0.6 }}>
            <span aria-hidden="true" style={{ fontSize: 20, lineHeight: "26px" }}>{ICONES[r.action] || "⚙️"}</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13.5, lineHeight: 1.5 }}>{phraseRegle(r)}</div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 3 }}>
                {!r.actif ? "En pause" : derniere ? `Dernière fois : ${dateHeure(derniere.le)} — ${derniere.texte}` : "Pas encore déclenchée"}
                {enAttente.length > 0 && ` · ${enAttente.length} à faire plus tard (la prochaine le ${dateLongue(enAttente.map((x) => x.le).sort()[0])})`}
              </div>
              {r.envoyer && !courriel && <div style={{ fontSize: 12, color: "var(--danger)", marginTop: 3 }}>L'envoi de courriel n'est pas configuré pour cette installation : rien ne part par courriel.</div>}
            </div>
            <span style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
              <Interrupteur actif={r.actif} libelle={r.actif ? "Mettre en pause" : "Réactiver"} onClick={() => envoyer({ action: "basculer", id: r.id })} disabled={enCours} />
              <button type="button" onClick={() => { if (window.confirm("Retirer cette automatisation ? Ce qui attend d'être fait est annulé.")) envoyer({ action: "supprimer", id: r.id }); }} disabled={enCours} aria-label="Retirer l'automatisation" title="Retirer" style={{ background: "none", border: "none", cursor: "pointer", color: "var(--danger)", fontSize: 15, padding: 4 }}>✕</button>
            </span>
          </div>
        );
      })}

      {ajout && (
        <div style={{ border: "1px solid var(--border)", borderRadius: 14, padding: 14, margin: "8px 0 4px", background: "var(--surface)" }}>
          <label style={labelStyle}>Quand…</label>
          <select value={v.declencheur} onChange={(e) => choisirDeclencheur(e.target.value)} style={champStyle}>
            {DECLENCHEURS.map((d) => <option key={d.code} value={d.code}>{d.label}</option>)}
          </select>
          <label style={labelStyle}>Alors…</label>
          <select value={v.action} onChange={(e) => maj("action", e.target.value)} style={champStyle}>
            {actions.map((a) => <option key={a.code} value={a.code}>{a.label}</option>)}
          </select>
          {action?.courriel === "choix" && (
            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, marginBottom: 10, cursor: "pointer" }}>
              <input type="checkbox" checked={v.envoyer} onChange={(e) => maj("envoyer", e.target.checked)} />
              L'envoyer par courriel aux locataires (sinon, elle va dans les documents du bail et leur espace en ligne)
            </label>
          )}
          {declencheur?.bail && (
            <>
              <label style={labelStyle}>À quel moment</label>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 10 }}>
                <select value={v.moment} onChange={(e) => maj("moment", e.target.value)} style={{ ...champStyle, width: "auto", marginBottom: 0 }}>
                  <option value="TOUT_DE_SUITE">Tout de suite</option>
                  <option value="AVANT_DEBUT">Avant le début du bail</option>
                </select>
                {v.moment === "AVANT_DEBUT" && (
                  <>
                    <input type="number" min={1} max={90} value={v.jours} onChange={(e) => maj("jours", e.target.value)} aria-label="Jours avant le début du bail" style={{ ...champStyle, width: 70, marginBottom: 0 }} />
                    <span style={{ fontSize: 13 }}>jours avant</span>
                  </>
                )}
              </div>
            </>
          )}
          <p style={{ fontSize: 13, margin: "4px 0 12px", padding: "10px 12px", borderRadius: 10, background: "color-mix(in srgb, var(--marque, #7c4dbd) 9%, transparent)" }}>
            {phraseRegle(apercu)}
          </p>
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
            <button type="button" onClick={() => setAjout(false)} disabled={enCours} style={{ padding: "8px 14px", borderRadius: 10, fontSize: 13, fontWeight: 700, background: "none", border: "1px solid var(--border)", color: "var(--text)", cursor: "pointer", fontFamily: "inherit" }}>Annuler</button>
            <button type="button" onClick={() => ajouter(apercu)} disabled={enCours} className="bouton-3d" style={{ padding: "8px 16px", borderRadius: 10, fontSize: 13, fontWeight: 700 }}>{enCours ? "…" : "Ajouter l'automatisation"}</button>
          </div>
        </div>
      )}

      {!ajout && suggestions.length > 0 && (
        <div style={{ borderTop: regles.length ? "1px solid var(--border)" : "none", paddingTop: regles.length ? 12 : 0 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", marginBottom: 8 }}>Suggestions — un clic pour l'ajouter</div>
          <div style={{ display: "grid", gap: 8 }}>
            {suggestions.map((s) => (
              <button key={`${s.declencheur}-${s.action}`} type="button" onClick={() => ajouter(s)} disabled={enCours} style={{ display: "flex", gap: 10, alignItems: "flex-start", textAlign: "left", padding: "10px 12px", borderRadius: 12, border: "1px dashed var(--border)", background: "none", cursor: "pointer", fontFamily: "inherit", color: "var(--text)", fontSize: 13, lineHeight: 1.45 }}>
                <span aria-hidden="true" style={{ fontSize: 17 }}>{ICONES[s.action]}</span>
                <span style={{ flex: 1 }}>{phraseRegle(s)}</span>
                <span style={{ color: "var(--accent)", fontWeight: 700, whiteSpace: "nowrap" }}>+ Ajouter</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {journal.length > 0 && (
        <details style={{ marginTop: 12, borderTop: "1px solid var(--border)", paddingTop: 10 }}>
          <summary style={{ cursor: "pointer", fontSize: 13, fontWeight: 700 }}>Ce que mes automatisations ont fait ({journal.length})</summary>
          <ul style={{ fontSize: 12.5, margin: "8px 0 0 18px", padding: 0, lineHeight: 1.6 }}>
            {journal.slice(0, 20).map((j, i) => (
              <li key={i} style={{ color: j.ok ? "var(--text)" : "var(--danger)" }}>
                <span style={{ color: "var(--text-muted)" }}>{dateHeure(j.le)} — </span>{j.texte}
              </li>
            ))}
          </ul>
        </details>
      )}
    </Panneau>
  );
}
