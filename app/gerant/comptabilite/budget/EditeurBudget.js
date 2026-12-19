"use client";

// Éditeur du budget : chaque compte de revenu et de dépense, ses 12 mois et
// son total. Taper un total le répartit sur les mois (également, ou comme
// le réel de l'an passé pour garder la saisonnalité) ; outils par ligne et
// pour tout le budget (hausse en %, repartir du réel de l'an passé).

import { useMemo, useState } from "react";
import { argent } from "@/lib/format";
import { lireMontant } from "../../../components/ChampArgent";
import { repartirEgal, repartirSelonProfil, appliquerHausse, zeros } from "@/lib/budgetCalculs";
import { BoutonPlein, BoutonContour } from "../../../components/StyleSection";

const texte = (v) => (v ? String(Math.round(v * 100) / 100).replace(".", ",") : "");
const valeur = (t) => {
  const n = lireMontant(t);
  return Number.isFinite(n) ? n : 0;
};
const total = (mois) => Math.round(mois.reduce((s, t) => s + valeur(t), 0) * 100) / 100;

const caseMois = { width: 76, padding: "6px 6px", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12.5, textAlign: "right", background: "var(--surface)", color: "var(--text)", fontVariantNumeric: "tabular-nums", boxSizing: "border-box" };
const th = { padding: "6px 4px", fontSize: 11.5, fontWeight: 700, color: "var(--text-muted)", textAlign: "right", whiteSpace: "nowrap", position: "sticky", top: 0, background: "var(--surface)" };
const tdNom = { position: "sticky", left: 0, zIndex: 1, background: "var(--surface)", padding: "4px 10px 4px 0", fontSize: 13, minWidth: 190, maxWidth: 240 };
const petitBouton = { border: "1px solid var(--border)", background: "var(--surface-alt)", color: "var(--text)", borderRadius: 7, padding: "3px 7px", fontSize: 11.5, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" };

export default function EditeurBudget({ budget, relies = new Map(), comptes, precedent, exercice, onAnnuler, onEnregistre }) {
  const [valeurs, setValeurs] = useState(() => Object.fromEntries(comptes.map((c) => [c.id, (budget.lignes[c.id] || zeros()).map(texte)])));
  const [repartition, setRepartition] = useState("egal");
  const [hausse, setHausse] = useState("3");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");

  const sections = [
    { type: "REVENU", titre: "Revenus", couleur: "#6FA96B" },
    { type: "DEPENSE", titre: "Dépenses", couleur: "#C15B4A" },
  ];

  const totaux = useMemo(() => {
    const parType = { REVENU: zeros(), DEPENSE: zeros() };
    for (const c of comptes) (valeurs[c.id] || []).forEach((t, i) => { parType[c.type][i] += valeur(t); });
    return parType;
  }, [valeurs, comptes]);

  const changer = (id, i, t) => setValeurs((v) => ({ ...v, [id]: v[id].map((x, k) => (k === i ? t : x)) }));
  const remplir = (id, mois) => setValeurs((v) => ({ ...v, [id]: mois.map(texte) }));
  const repartirTotal = (id, t) => {
    const n = valeur(t);
    remplir(id, repartition === "profil" ? repartirSelonProfil(n, precedent[id]) : repartirEgal(n));
  };

  function pourTous(fn) {
    setValeurs((v) => Object.fromEntries(comptes.map((c) => [c.id, relies.has(c.id) ? v[c.id] : fn(c, v[c.id]).map(texte)])));
  }

  async function enregistrer() {
    setEnCours(true); setErreur("");
    const lignes = Object.fromEntries(Object.entries(valeurs).map(([id, mois]) => [id, mois.map(valeur)]));
    const rep = await fetch(`/api/comptabilite/budgets/${budget.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lignes }) });
    const data = await rep.json().catch(() => ({}));
    setEnCours(false);
    if (!rep.ok) { setErreur(data.erreur || "Enregistrement impossible."); return; }
    onEnregistre();
  }

  const avecPrecedent = Object.values(precedent).some((m) => m.some((v) => v !== 0));

  return (
    <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 18, padding: 18, marginBottom: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18 }}>Modifier le budget</h2>
          <p style={{ margin: "2px 0 0", fontSize: 12.5, color: "var(--text-muted)" }}>Tape un montant par mois, ou un total annuel dans la dernière colonne : il se répartit sur les mois.{relies.size > 0 && ` Les comptes ${[...new Set([...relies.values()].map((m) => m.icone))].join(" ")} viennent du budget d'un module et se modifient là.`}</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <BoutonContour onClick={onAnnuler}>Annuler</BoutonContour>
          <BoutonPlein onClick={enregistrer} icone="crochet">{enCours ? "Enregistrement…" : "Enregistrer le budget"}</BoutonPlein>
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", padding: "10px 12px", borderRadius: 12, background: "var(--surface-alt)", marginBottom: 12, fontSize: 13 }}>
        <label style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          Un total se répartit
          <select value={repartition} onChange={(e) => setRepartition(e.target.value)} style={{ ...caseMois, width: "auto", textAlign: "left" }}>
            <option value="egal">également sur les 12 mois</option>
            <option value="profil" disabled={!avecPrecedent}>comme le réel de l'an passé (saisons)</option>
          </select>
        </label>
        <span style={{ width: 1, height: 22, background: "var(--border)" }} />
        <label style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          Hausse de
          <input value={hausse} onChange={(e) => setHausse(e.target.value)} inputMode="decimal" style={{ ...caseMois, width: 56 }} /> %
        </label>
        <button type="button" style={petitBouton} onClick={() => pourTous((c, mois) => appliquerHausse(mois.map(valeur), valeur(hausse)))}>Appliquer à tout le budget</button>
        {avecPrecedent && (
          <button type="button" style={petitBouton} onClick={() => pourTous((c) => appliquerHausse(precedent[c.id] || zeros(), valeur(hausse)).map((v) => Math.max(0, v)))}>
            Repartir du réel de l'an passé + {hausse || 0} %
          </button>
        )}
        <button type="button" style={{ ...petitBouton, color: "var(--danger)" }} onClick={() => { if (confirm("Effacer tous les montants du budget ?")) pourTous(() => zeros()); }}>Tout effacer</button>
      </div>

      <div style={{ overflowX: "auto", maxHeight: "70vh", overflowY: "auto", border: "1px solid var(--border)", borderRadius: 12 }}>
        <table style={{ borderCollapse: "separate", borderSpacing: "3px 3px", width: "max-content", padding: "0 8px 8px" }}>
          <thead>
            <tr>
              <th style={{ ...th, ...tdNom, zIndex: 2, textAlign: "left" }}>Compte</th>
              {exercice.map((m) => <th key={m.cle} style={th}>{m.court}{m.mois === 1 && exercice[0].mois !== 1 ? ` ${m.annee}` : ""}</th>)}
              <th style={{ ...th, color: "var(--text)" }}>Total annuel</th>
              <th style={th}>An passé</th>
              <th style={th} />
            </tr>
          </thead>
          <tbody>
            {sections.map((s) => {
              const liste = comptes.filter((c) => c.type === s.type);
              const totalSection = totaux[s.type].reduce((a, b) => a + b, 0);
              return [
                <tr key={`t-${s.type}`}>
                  <td colSpan={16} style={{ ...tdNom, maxWidth: "none", paddingTop: 12, fontWeight: 800, fontSize: 12, letterSpacing: "0.06em", textTransform: "uppercase", color: s.couleur }}>{s.titre}</td>
                </tr>,
                ...liste.map((c) => {
                  const mois = valeurs[c.id];
                  const tot = total(mois);
                  const an = (precedent[c.id] || []).reduce((a, b) => a + b, 0);
                  const relie = relies.has(c.id);
                  return (
                    <tr key={c.id}>
                      <td style={tdNom} title={`${c.numero} — ${c.nom}`}>
                        <span style={{ color: "var(--text-muted)", fontVariantNumeric: "tabular-nums", marginRight: 6 }}>{c.numero}</span>
                        <span style={{ fontWeight: 600 }}>{c.nom}</span>
                        {!c.actif && <span style={{ fontSize: 11, color: "var(--text-muted)" }}> (inactif)</span>}
                        {relie && <span title={`Tiré du budget ${relies.get(c.id).de} : se modifie dans ${relies.get(c.id).ou}`} style={{ marginLeft: 6, fontSize: 11 }}>{relies.get(c.id).icone}</span>}
                      </td>
                      {mois.map((t, i) => (
                        <td key={i}><input value={t} onChange={(e) => changer(c.id, i, e.target.value)} disabled={relie} inputMode="decimal" placeholder="0" aria-label={`${c.nom}, ${exercice[i].court}`} style={relie ? { ...caseMois, background: "rgba(59,125,216,0.08)", color: "var(--text-muted)" } : caseMois} /></td>
                      ))}
                      <td>
                        <input
                          key={tot} defaultValue={texte(tot)} disabled={relie} inputMode="decimal" placeholder="0" aria-label={`${c.nom}, total annuel`}
                          onBlur={(e) => { if (valeur(e.target.value) !== tot) repartirTotal(c.id, e.target.value); }}
                          onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
                          style={{ ...caseMois, width: 96, fontWeight: 800, background: "color-mix(in srgb, var(--marque, var(--accent)) 8%, var(--surface))" }}
                        />
                      </td>
                      <td style={{ fontSize: 12, color: "var(--text-muted)", textAlign: "right", whiteSpace: "nowrap", padding: "0 6px", fontVariantNumeric: "tabular-nums" }}>{an ? argent(an, 0) : "—"}</td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {!relie && an > 0 && <button type="button" style={petitBouton} title="Copier le réel de l'an passé, mois par mois" onClick={() => remplir(c.id, (precedent[c.id] || zeros()).map((v) => Math.max(0, Math.round(v))))}>↺ an passé</button>}{" "}
                        {!relie && tot !== 0 && <button type="button" style={petitBouton} title="Répartir le total également sur les 12 mois" onClick={() => remplir(c.id, repartirEgal(tot))}>= égal</button>}
                      </td>
                    </tr>
                  );
                }),
                <tr key={`s-${s.type}`}>
                  <td style={{ ...tdNom, fontWeight: 800 }}>Total des {s.titre.toLowerCase()}</td>
                  {totaux[s.type].map((v, i) => <td key={i} style={{ fontSize: 12, fontWeight: 800, textAlign: "right", padding: "0 6px", fontVariantNumeric: "tabular-nums" }}>{argent(v, 0)}</td>)}
                  <td style={{ fontSize: 13, fontWeight: 800, textAlign: "right", padding: "0 6px", fontVariantNumeric: "tabular-nums" }}>{argent(totalSection, 0)}</td>
                  <td colSpan={2} />
                </tr>,
              ];
            })}
            <tr>
              <td style={{ ...tdNom, fontWeight: 800, paddingTop: 10 }}>Résultat net prévu</td>
              {exercice.map((m, i) => {
                const v = totaux.REVENU[i] - totaux.DEPENSE[i];
                return <td key={m.cle} style={{ fontSize: 12, fontWeight: 800, textAlign: "right", padding: "10px 6px 0", color: v < 0 ? "var(--danger)" : "var(--success)", fontVariantNumeric: "tabular-nums" }}>{argent(v, 0)}</td>;
              })}
              {(() => {
                const v = totaux.REVENU.reduce((a, b) => a + b, 0) - totaux.DEPENSE.reduce((a, b) => a + b, 0);
                return <td style={{ fontSize: 13.5, fontWeight: 800, textAlign: "right", padding: "10px 6px 0", color: v < 0 ? "var(--danger)" : "var(--success)", fontVariantNumeric: "tabular-nums" }}>{argent(v, 0)}</td>;
              })()}
              <td colSpan={2} />
            </tr>
          </tbody>
        </table>
      </div>
      {erreur && <p style={{ color: "var(--danger)", fontWeight: 700, fontSize: 13.5, margin: "10px 0 0" }}>{erreur}</p>}
    </div>
  );
}
