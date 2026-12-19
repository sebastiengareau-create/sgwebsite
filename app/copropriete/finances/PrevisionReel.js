"use client";

// Budget par poste : prévision et réel de l'exercice (previsionReel,
// lib/coproprieteCalculs.js) — dans Charges → Budget et Charges → Dépenses —
// et l'éditeur des prévisions par poste d'un budget (BudgetCopro.postes).

import { useState } from "react";
import ChampArgent from "../../components/ChampArgent";
import { argent, POSTES_BUDGET_COPRO, totalPostes } from "@/lib/coproprieteCalculs";
import { Tableau, cellule, celluleDroite, useApi, Erreur, boutonPrincipal, champStyle, BoutonTexte } from "../ui";

const COULEUR = { OK: "var(--success)", ATTENTION: "#D98A2B", DEPASSE: "var(--danger)", FONDS: "#5B8FD1" };
const pc = (n) => `${String(n).replace(".", ",")} %`;

function Barre({ l }) {
  if (!(l.prevu > 0)) return <span style={{ fontSize: 12, color: "var(--danger)", fontWeight: 700 }}>hors budget</span>;
  const largeur = Math.min(100, (l.reel / l.prevu) * 100);
  const repere = Math.min(100, (l.aDate / l.prevu) * 100);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: "flex-end" }}>
      <div style={{ position: "relative", width: 90, height: 8, borderRadius: 4, background: "var(--surface-alt)", overflow: "hidden" }} title={`Prévu à ce jour : ${argent(l.aDate)}`}>
        <div style={{ height: 8, width: `${largeur}%`, background: COULEUR[l.etat], borderRadius: 4 }} />
        {l.etat !== "FONDS" && repere < 100 && <div style={{ position: "absolute", top: 0, bottom: 0, left: `${repere}%`, width: 2, background: "var(--text)", opacity: 0.45 }} />}
      </div>
      <span style={{ fontSize: 12, fontWeight: 700, color: l.etat === "FONDS" ? undefined : COULEUR[l.etat], minWidth: 44, textAlign: "right" }}>{pc(l.pourcent)}</span>
    </div>
  );
}

function Ligne({ l, gras, choisi, onChoisir, attenue }) {
  const cliquable = Boolean(onChoisir);
  return (
    <tr
      onClick={cliquable ? () => onChoisir(l.code) : undefined}
      style={{ cursor: cliquable ? "pointer" : undefined, fontWeight: gras || choisi ? 700 : undefined, opacity: attenue ? 0.45 : 1, background: gras ? "var(--surface-alt)" : undefined }}
    >
      <td style={cellule}>{l.label}</td>
      <td style={celluleDroite}>{argent(l.prevu)}</td>
      <td style={{ ...celluleDroite, color: "var(--text-muted)" }}>{argent(l.aDate)}</td>
      <td style={{ ...celluleDroite, color: l.etat === "DEPASSE" ? "var(--danger)" : undefined }}>{argent(l.reel)}</td>
      <td style={{ ...celluleDroite, color: l.ecart < 0 && l.etat !== "FONDS" ? "var(--danger)" : undefined }}>{l.ecart < 0 ? `− ${argent(-l.ecart)}` : argent(l.ecart)}</td>
      <td style={celluleDroite}><Barre l={l} /></td>
    </tr>
  );
}

// pr : previsionReel(…) ; poste / onChoisir : un clic sur un poste le choisit (Dépenses)
export function TableauPrevision({ pr, poste = "", onChoisir }) {
  const pourcentEcoule = Math.round(pr.fraction * 100);
  return (
    <>
      <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "0 0 8px" }}>
        {pr.fraction >= 1 ? "Exercice terminé." : `${pourcentEcoule} % de l'exercice écoulé : « prévu à ce jour » est la prévision au prorata des jours (le trait sur la barre).`}
        {onChoisir && " Un clic sur un poste ne montre que ses dépenses dans la liste."}
      </p>
      <Tableau entetes={["Poste", "Prévu", "Prévu à ce jour", "Réel", "Écart (reste)", "Utilisé"]} alignDroite={[1, 2, 3, 4, 5]}>
        {pr.lignes.map((l) => <Ligne key={l.code} l={l} choisi={poste === l.code} attenue={poste && poste !== l.code} onChoisir={onChoisir} />)}
        {Math.abs(pr.nonReparti) >= 0.01 && (
          <tr style={{ color: "var(--text-muted)" }}>
            <td style={cellule}>{pr.avecPostes ? "Non réparti par poste" : "Charges courantes (non réparties par poste)"}</td>
            <td style={celluleDroite}>{argent(pr.nonReparti)}</td>
            <td style={celluleDroite} colSpan={4} />
          </tr>
        )}
        <Ligne l={pr.courantes} gras />
        {pr.fonds.map((l) => <Ligne key={l.code} l={l} choisi={poste === l.code} attenue={poste && poste !== l.code} onChoisir={onChoisir} />)}
      </Tableau>
      {pr.fonds.length > 0 && <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "6px 0 0" }}>Fonds : contribution de l'année comparée à ce que le fonds a payé — il peut payer davantage, à même son solde accumulé.</p>}
    </>
  );
}

// Prévisions par poste d'un budget. reelPrecedent : { code: montant } du
// réel de l'exercice précédent, pour partir de ce qui a été dépensé
export function EditeurPostes({ budget, reelPrecedent = {}, onFini }) {
  const depart = Object.fromEntries(POSTES_BUDGET_COPRO.map((p) => [p.code, budget.postes?.[p.code] ? Number(budget.postes[p.code]).toFixed(2) : ""]));
  const [valeurs, setValeurs] = useState(depart);
  const { appeler, enCours, erreur } = useApi();
  const nombres = Object.fromEntries(Object.entries(valeurs).map(([k, v]) => [k, Number(v) || 0]));
  const total = totalPostes(nombres);
  const avecPrecedent = Object.keys(reelPrecedent).some((k) => POSTES_BUDGET_COPRO.some((p) => p.code === k) && reelPrecedent[k] > 0);

  function reprendre() {
    setValeurs(Object.fromEntries(POSTES_BUDGET_COPRO.map((p) => [p.code, reelPrecedent[p.code] > 0 ? (Math.ceil(reelPrecedent[p.code] / 100) * 100).toFixed(2) : ""])));
  }
  async function enregistrer() {
    const data = await appeler(`/api/copropriete/budgets/${budget.id}`, "PATCH", { postes: valeurs });
    if (data) onFini?.();
  }

  return (
    <div>
      <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "0 0 10px" }}>
        Prévision annuelle de chaque poste des charges courantes. Une fois les postes remplis, les charges courantes du budget en sont la somme — les cotisations à générer suivent ; celles déjà générées restent. Les fonds de prévoyance et d'autoassurance se règlent dans le budget lui-même.
      </p>
      {avecPrecedent && <div style={{ marginBottom: 10 }}><BoutonTexte onClick={reprendre}>↺ Partir du réel de l'exercice précédent (arrondi à la centaine)</BoutonTexte></div>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "4px 16px" }}>
        {POSTES_BUDGET_COPRO.map((p) => (
          <label key={p.code} style={{ display: "block", fontSize: 13, marginBottom: 6 }}>
            <span style={{ display: "block", fontWeight: 600, marginBottom: 3 }}>{p.label}</span>
            <ChampArgent value={valeurs[p.code]} onChange={(e) => setValeurs((x) => ({ ...x, [p.code]: e.target.value }))} placeholder="0,00 $" negatif={false} style={{ ...champStyle, marginBottom: 2 }} />
            {reelPrecedent[p.code] > 0 && <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>Réel de l'exercice précédent : {argent(reelPrecedent[p.code])}</span>}
          </label>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginTop: 10, fontSize: 14 }}>
        <span>Charges courantes : <strong>{argent(total)}</strong>{total !== budget.chargesCourantes && <span style={{ color: "var(--text-muted)" }}> (actuellement {argent(budget.chargesCourantes)})</span>}</span>
        <button type="button" onClick={enregistrer} disabled={enCours} className="bouton-3d" style={{ ...boutonPrincipal, width: "auto", padding: "11px 20px" }}>{enCours ? "Enregistrement…" : "Enregistrer les postes"}</button>
      </div>
      <Erreur texte={erreur} />
    </div>
  );
}
