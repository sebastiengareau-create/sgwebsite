"use client";

// Dessins du Budget et réel : les 12 mois en colonnes sous le ciel du moment
// (en-tête), la course du résultat net cumulé (budget, réel, projection) et
// le petit graphique des mois d'un compte.

import { useEffect, useState } from "react";
import { argent } from "@/lib/format";
import { ETATS_ECART } from "@/lib/budgetCalculs";
import { CielIllustre, VOILES } from "../../../components/RueIllustree";

// Les deux couleurs des colonnes : revenus et dépenses
const OR = { face: "#f6cf62", tranche: "#e0a526", bord: "#94650c" };
const GRENAT = { face: "#c95a68", tranche: "#a83a4a", bord: "#5e1825" };

export const court = (v) => {
  const a = Math.abs(v);
  const signe = v < 0 ? "−" : "";
  if (a >= 1000000) return `${signe}${(a / 1000000).toLocaleString("fr-CA", { maximumFractionDigits: 1 })} M$`;
  if (a >= 1000) return `${signe}${(a / 1000).toLocaleString("fr-CA", { maximumFractionDigits: 1 })} k$`;
  return `${signe}${Math.round(a)} $`;
};

const puce = { display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 10px", borderRadius: 999, background: "rgba(255,255,255,0.14)", border: "1px solid rgba(255,255,255,0.22)", whiteSpace: "nowrap" };

// En-tête : ciel, titre, phrase, puces, puis les 12 mois en colonnes —
// revenus en or, dépenses en grenat ; le budget en pointillé derrière, le
// réel plein devant. Un clic choisit le mois.
export function HeroBudget({ visuel, titre, phrase, puces, statut, analyse, exercice, mois, courant, onMois, avecBudget }) {
  return (
    <section style={{ position: "relative", overflow: "hidden", borderRadius: 20, marginBottom: 14, border: "1px solid var(--border)", boxShadow: "0 12px 30px rgba(40, 20, 90, 0.18)" }}>
      <CielIllustre moment={visuel.moment} saison={visuel.saison} />
      <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: VOILES[visuel.moment] || VOILES.jour }} />
      <div style={{ position: "relative", padding: "18px 20px 4px", color: "#fff", textShadow: "0 1px 10px rgba(10,5,30,0.35)" }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <span style={{ ...puce, fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", textShadow: "none" }}>📊 BUDGET ET RÉEL</span>
          {statut && <span style={{ ...puce, fontSize: 11, fontWeight: 800, textShadow: "none", background: statut.fond, border: "none" }}>{statut.texte}</span>}
        </div>
        <h1 style={{ fontSize: 26, lineHeight: 1.2, margin: "10px 0 4px", color: "#fff" }}>{titre}</h1>
        <p style={{ margin: 0, fontSize: 14.5, maxWidth: 560, color: "rgba(255,255,255,0.95)" }}>{phrase}</p>
        {puces.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 12, fontSize: 12.5, fontWeight: 600, textShadow: "none" }}>
            {puces.map((p) => <span key={p} style={puce}>{p}</span>)}
          </div>
        )}
      </div>
      <ColonnesMois analyse={analyse} exercice={exercice} mois={mois} courant={courant} onMois={onMois} avecBudget={avecBudget} />
    </section>
  );
}

const H = 200;
const SOL = 160;
const HAUT = 112; // hauteur de la plus grande colonne

// Largeur d'un mois : à l'échelle 1 au bureau, resserrée au téléphone
function useLargeurMois() {
  const [S, setS] = useState(96);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 700px)");
    const maj = () => setS(mq.matches ? 58 : 96);
    maj();
    mq.addEventListener("change", maj);
    return () => mq.removeEventListener("change", maj);
  }, []);
  return S;
}

function ColonnesMois({ analyse, exercice, mois, courant, onMois, avecBudget }) {
  const [survol, setSurvol] = useState(null);
  const S = useLargeurMois();
  const c = S / 64; // écart des deux colonnes d'un mois
  const { revenus, depenses, resultat } = analyse;
  const max = Math.max(1, ...revenus.budget, ...revenus.reel, ...depenses.budget, ...depenses.reel);
  const h = (v) => Math.max(0, (v / max) * HAUT);
  const W = S * 12;
  const montre = survol ?? mois;

  return (
    <div style={{ position: "relative" }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Revenus et dépenses de chaque mois, budget et réel" style={{ display: "block" }}>
        <defs>
          <linearGradient id="bud-or" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={OR.face} /><stop offset="1" stopColor={OR.tranche} /></linearGradient>
          <linearGradient id="bud-grenat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={GRENAT.face} /><stop offset="1" stopColor={GRENAT.tranche} /></linearGradient>
          <linearGradient id="bud-sol" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="rgba(20,12,50,0.55)" /><stop offset="1" stopColor="rgba(20,12,50,0.8)" /></linearGradient>
        </defs>
        <rect x={0} y={SOL} width={W} height={H - SOL} fill="url(#bud-sol)" />
        <line x1={0} x2={W} y1={SOL} y2={SOL} stroke="rgba(255,255,255,0.5)" strokeWidth={1} />
        {exercice.map((m, i) => {
          const x = i * S;
          const futur = i > courant;
          const choisi = i === mois;
          const etat = resultat.budget[i] || resultat.reel[i] ? ETATS_ECART[resultat.parMois[i].etat] : ETATS_ECART.VIDE;
          const col = (cx, budget, reel, grad) => (
            <g>
              {avecBudget && budget > 0 && (
                <rect x={cx} y={SOL - h(budget)} width={18 * c} height={h(budget)} rx={3} fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.85)" strokeWidth={1.2} strokeDasharray="3 2.5" />
              )}
              {!futur && reel > 0 && (
                <rect x={cx + 3 * c} y={SOL - h(reel)} width={12 * c} height={h(reel)} rx={2.5} fill={`url(#${grad})`} className="bud-colonne" style={{ animationDelay: `${i * 45}ms` }} />
              )}
            </g>
          );
          return (
            <g key={m.cle} style={{ cursor: "pointer" }} onClick={() => onMois(i)} onMouseEnter={() => setSurvol(i)} onMouseLeave={() => setSurvol(null)}>
              <rect x={x + 2} y={6} width={S - 4} height={H - 8} rx={10} fill={choisi ? "rgba(255,255,255,0.16)" : "transparent"} stroke={choisi ? "rgba(255,255,255,0.55)" : "none"} />
              {col(x + S / 2 - 22 * c + 2, revenus.budget[i], revenus.reel[i], "bud-or")}
              {col(x + S / 2 + 4 * c, depenses.budget[i], depenses.reel[i], "bud-grenat")}
              {!futur && avecBudget && <circle cx={x + S / 2} cy={SOL + 10} r={4} fill={etat.couleur} stroke="#fff" strokeWidth={1.2} />}
              <text x={x + S / 2} y={SOL + 28} textAnchor="middle" fontSize={11.5} fontWeight={choisi ? 800 : 600} fill="#fff">{m.court}</text>
              {i === courant && <text x={i === 11 ? x + S - 3 : x + S / 2} y={SOL + 36} textAnchor={i === 11 ? "end" : "middle"} fontSize={8.5} fontWeight={800} fill="#ffe08a" letterSpacing="0.06em">AUJOURD'HUI</text>}
              <title>{`${m.court} ${m.annee} — revenus ${argent(revenus.reel[i])} sur ${argent(revenus.budget[i])} · dépenses ${argent(depenses.reel[i])} sur ${argent(depenses.budget[i])}`}</title>
            </g>
          );
        })}
      </svg>
      <div className="bud-infobulle" style={{ background: "rgba(16,10,44,0.6)", color: "#fff", borderRadius: 12, padding: "6px 10px", fontSize: 11.5, lineHeight: 1.45, fontVariantNumeric: "tabular-nums", pointerEvents: "none" }}>
        <strong style={{ fontSize: 12 }}>{exercice[montre].court} {exercice[montre].annee}</strong><br />
        <span style={{ color: OR.face }}>●</span> Revenus {court(revenus.reel[montre])}{avecBudget ? ` / ${court(revenus.budget[montre])}` : ""}<br />
        <span style={{ color: GRENAT.face }}>●</span> Dépenses {court(depenses.reel[montre])}{avecBudget ? ` / ${court(depenses.budget[montre])}` : ""}<br />
        Résultat <strong>{court(resultat.reel[montre])}</strong>{avecBudget ? ` / ${court(resultat.budget[montre])}` : ""}
      </div>
    </div>
  );
}

export function LegendeColonnes() {
  const item = (fond, bord, texte) => (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
      <span style={{ width: 12, height: 12, borderRadius: 3, background: fond, border: bord }} />{texte}
    </span>
  );
  return (
    <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 12, color: "var(--text-muted)", margin: "-4px 0 16px" }}>
      {item(`linear-gradient(${OR.face}, ${OR.tranche})`, "none", "Revenus réels")}
      {item(`linear-gradient(${GRENAT.face}, ${GRENAT.tranche})`, "none", "Dépenses réelles")}
      {item("transparent", "1.5px dashed var(--text-muted)", "Budget")}
      {Object.entries(ETATS_ECART).filter(([k]) => ["FAVORABLE", "CONFORME", "ATTENTION", "DEFAVORABLE"].includes(k)).map(([k, e]) => (
        <span key={k} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><span style={{ width: 9, height: 9, borderRadius: "50%", background: e.couleur }} />{e.label}</span>
      ))}
    </div>
  );
}

// La course du résultat net cumulé : budget (pointillé), réel (plein, aire
// teintée) et projection jusqu'à la fin de l'exercice (tirets)
export function CourseResultat({ points, exercice, courant, mois }) {
  const W = 760, HT = 250, G = 54, D = 92, HAUTP = 18, BAS = 34;
  const valeurs = points.flatMap((p) => [p.budget, p.reel, p.projection]).filter((v) => v !== null);
  let min = Math.min(0, ...valeurs), max = Math.max(0, ...valeurs);
  if (max - min < 1) max = min + 1;
  const marge = (max - min) * 0.08;
  min -= marge; max += marge;
  const x = (i) => G + (i * (W - G - D)) / 11;
  const y = (v) => HAUTP + ((max - v) * (HT - HAUTP - BAS)) / (max - min);
  const chemin = (cle) => points.map((p, i) => (p[cle] === null ? null : [x(i), y(p[cle])])).filter(Boolean).map((pt, k) => `${k ? "L" : "M"}${pt[0].toFixed(1)},${pt[1].toFixed(1)}`).join(" ");
  const reels = points.map((p, i) => (p.reel === null ? null : i)).filter((i) => i !== null);
  const dernier = reels.length ? reels[reels.length - 1] : -1;
  const aire = dernier >= 0 ? `${chemin("reel")} L${x(dernier).toFixed(1)},${y(0).toFixed(1)} L${x(0).toFixed(1)},${y(0).toFixed(1)} Z` : "";
  const fin = points[11];
  const finReel = fin.projection ?? fin.reel;
  const enAvance = dernier >= 0 && points[dernier].reel >= points[dernier].budget;
  const couleurReel = enAvance ? "#2f9e5b" : "#c8413b";
  const graduations = 4;
  const pas = (max - min) / graduations;

  // Étiquettes de fin, écartées si elles se chevauchent
  let yB = y(fin.budget), yR = finReel === null ? null : y(finReel);
  if (yR !== null && Math.abs(yB - yR) < 36) { const m = (yB + yR) / 2; if (yB < yR) { yB = m - 18; yR = m + 18; } else { yB = m + 18; yR = m - 18; } }

  return (
    <svg viewBox={`0 0 ${W} ${HT}`} width="100%" role="img" aria-label="Résultat net cumulé : budget, réel et projection" style={{ display: "block" }}>
      <defs>
        <linearGradient id="bud-aire" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={couleurReel} stopOpacity={0.32} /><stop offset="1" stopColor={couleurReel} stopOpacity={0.02} /></linearGradient>
      </defs>
      {Array.from({ length: graduations + 1 }, (_, k) => {
        const v = min + k * pas;
        return (
          <g key={k}>
            <line x1={G} x2={W - D} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeWidth={1} />
            <text x={G - 8} y={y(v) + 4} textAnchor="end" fontSize={11} fill="var(--text-muted)">{court(v)}</text>
          </g>
        );
      })}
      <line x1={G} x2={W - D} y1={y(0)} y2={y(0)} stroke="var(--text-muted)" strokeWidth={1.2} opacity={0.6} />
      <rect x={x(mois) - 14} y={HAUTP - 6} width={28} height={HT - HAUTP - BAS + 12} rx={8} fill="var(--marque, var(--accent))" opacity={0.08} />
      {courant >= 0 && courant <= 11 && (
        <g>
          <line x1={x(courant)} x2={x(courant)} y1={HAUTP - 6} y2={HT - BAS + 4} stroke="#d08a12" strokeWidth={1.4} strokeDasharray="2 3" />
          <text x={x(courant)} y={HAUTP - 8} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#d08a12" letterSpacing="0.05em">AUJOURD'HUI</text>
        </g>
      )}
      {aire && <path d={aire} fill="url(#bud-aire)" />}
      <path d={chemin("budget")} fill="none" stroke="var(--text-muted)" strokeWidth={2.2} strokeDasharray="6 5" strokeLinecap="round" />
      <path d={chemin("projection")} fill="none" stroke={couleurReel} strokeWidth={2.4} strokeDasharray="2 5" strokeLinecap="round" opacity={0.9} />
      {dernier >= 0 && <path d={chemin("reel")} fill="none" stroke={couleurReel} strokeWidth={3.2} strokeLinejoin="round" strokeLinecap="round" className="bud-trace" />}
      {points.map((p, i) => (
        <g key={i}>
          {p.reel !== null && <circle cx={x(i)} cy={y(p.reel)} r={i === dernier ? 5.5 : 3.4} fill={i === dernier ? couleurReel : "var(--surface)"} stroke={couleurReel} strokeWidth={2} />}
          <text x={x(i)} y={HT - BAS + 20} textAnchor="middle" fontSize={11} fontWeight={i === mois ? 800 : 500} fill={i === mois ? "var(--text)" : "var(--text-muted)"}>{exercice[i].court}</text>
          <title>{`${exercice[i].court} ${exercice[i].annee} — cumul budget ${argent(p.budget)}${p.reel !== null ? ` · réel ${argent(p.reel)}` : ""}${p.projection !== null && p.reel === null ? ` · projection ${argent(p.projection)}` : ""}`}</title>
        </g>
      ))}
      <text x={W - D + 8} y={yB + 4} fontSize={11} fontWeight={700} fill="var(--text-muted)">Budget</text>
      <text x={W - D + 8} y={yB + 17} fontSize={12} fontWeight={800} fill="var(--text-muted)">{court(fin.budget)}</text>
      {yR !== null && (
        <>
          <text x={W - D + 8} y={yR + 4} fontSize={11} fontWeight={700} fill={couleurReel}>{fin.projection !== null ? "Projection" : "Réel"}</text>
          <text x={W - D + 8} y={yR + 17} fontSize={12} fontWeight={800} fill={couleurReel}>{court(finReel)}</text>
        </>
      )}
    </svg>
  );
}

// Les 12 mois d'un compte : budget en pointillé, réel plein (vert ou rouge
// selon l'écart du mois), exercice précédent en point
export function MiniMois({ ligne, exercice, courant }) {
  const W = 12 * 40, HT = 110, SOLM = 86;
  const max = Math.max(1, ...ligne.budget, ...ligne.reel, ...ligne.precedent);
  const h = (v) => Math.max(0, (v / max) * 72);
  const favorable = (i) => (ligne.type === "REVENU" ? ligne.reel[i] >= ligne.budget[i] : ligne.reel[i] <= ligne.budget[i]);
  return (
    <svg viewBox={`0 0 ${W} ${HT}`} width="100%" style={{ display: "block", maxWidth: 620 }} role="img" aria-label={`Mois par mois : ${ligne.nom}`}>
      <line x1={0} x2={W} y1={SOLM} y2={SOLM} stroke="var(--border)" />
      {exercice.map((m, i) => {
        const cx = i * 40 + 20;
        return (
          <g key={m.cle}>
            {ligne.budget[i] > 0 && <rect x={cx - 11} y={SOLM - h(ligne.budget[i])} width={22} height={h(ligne.budget[i])} rx={3} fill="none" stroke="var(--text-muted)" strokeDasharray="3 2.5" />}
            {i <= courant && ligne.reel[i] > 0 && <rect x={cx - 7} y={SOLM - h(ligne.reel[i])} width={14} height={h(ligne.reel[i])} rx={2.5} fill={favorable(i) ? "#2f9e5b" : "#c8413b"} opacity={0.85} />}
            {ligne.precedent[i] > 0 && <circle cx={cx} cy={SOLM - h(ligne.precedent[i])} r={2.6} fill="#4F82C0" />}
            <text x={cx} y={SOLM + 16} textAnchor="middle" fontSize={10} fill="var(--text-muted)">{m.court}</text>
            <title>{`${m.court} — budget ${argent(ligne.budget[i])} · réel ${argent(ligne.reel[i])} · an passé ${argent(ligne.precedent[i])}`}</title>
          </g>
        );
      })}
    </svg>
  );
}
