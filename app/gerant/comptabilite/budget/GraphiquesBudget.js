"use client";

// Dessins du budget : les 12 mois en colonnes, la course du résultat net cumulé
// (budget, réel, projection) et les 12 mois d'un compte. Styles : .bud-mois,
// globals.css.

import { argent } from "@/lib/format";
import { ETATS_ECART } from "@/lib/budgetCalculs";

export const COULEURS = { revenus: "#2f8f4f", depenses: "#c0392b", resultat: "#2563a8" };

export const court = (v) => {
  const a = Math.abs(v);
  const signe = v < 0 ? "−" : "";
  if (a >= 1000000) return `${signe}${(a / 1000000).toLocaleString("fr-CA", { maximumFractionDigits: 1 })} M$`;
  if (a >= 1000) return `${signe}${(a / 1000).toLocaleString("fr-CA", { maximumFractionDigits: 1 })} k$`;
  return `${signe}${Math.round(a)} $`;
};

// Les 12 mois : revenus et dépenses côte à côte, le budget en pointillé derrière,
// le réel plein devant, un point pour l'état du mois. Un clic choisit le mois.
const S = 64, H = 190, SOL = 142, HAUT = 126;
export function ColonnesMois({ analyse, exercice, mois, courant, onMois, avecBudget }) {
  const { revenus, depenses, resultat } = analyse, W = S * 12;
  const max = Math.max(1, ...revenus.budget, ...revenus.reel, ...depenses.budget, ...depenses.reel), h = (v) => Math.max(0, (v / max) * HAUT);
  const colonne = (x, budget, reel, couleur, connu, i) => (
    <g>
      {avecBudget && budget > 0 && <rect x={x} y={SOL - h(budget)} width={21} height={h(budget)} rx={3} className="prevu" />}
      {connu && reel > 0 && <rect x={x + 3} y={SOL - h(reel)} width={15} height={h(reel)} rx={2.5} fill={couleur} className="bud-colonne" style={{ animationDelay: `${i * 45}ms` }} />}
    </g>
  );
  return (
    <div className="bud-mois">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Revenus et dépenses de chaque mois, budget et réel">
        <line x1={0} x2={W} y1={SOL} y2={SOL} className="sol" />
        {exercice.map((m, i) => {
          const x = i * S, connu = i <= courant, etat = resultat.budget[i] || resultat.reel[i] ? ETATS_ECART[resultat.parMois[i].etat] : ETATS_ECART.VIDE;
          return (
            <g key={m.cle} className={i === mois ? "choisi" : undefined} onClick={() => onMois(i)}>
              <rect x={x + 2} y={4} width={S - 4} height={H - 8} rx={10} className="fond" />
              {colonne(x + S / 2 - 23, revenus.budget[i], revenus.reel[i], COULEURS.revenus, connu, i)}
              {colonne(x + S / 2 + 2, depenses.budget[i], depenses.reel[i], COULEURS.depenses, connu, i)}
              {connu && avecBudget && <circle cx={x + S / 2} cy={SOL + 11} r={4} fill={etat.couleur} />}
              <text x={x + S / 2} y={SOL + 31} textAnchor="middle">{m.court}</text>
              <title>{`${m.court} ${m.annee} : revenus ${argent(revenus.reel[i])}${avecBudget ? ` sur ${argent(revenus.budget[i])}` : ""}, dépenses ${argent(depenses.reel[i])}${avecBudget ? ` sur ${argent(depenses.budget[i])}` : ""}`}</title>
            </g>
          );
        })}
      </svg>
      <p><i style={{ background: COULEURS.revenus }} />Revenus<i style={{ background: COULEURS.depenses }} />Dépenses{avecBudget && <><i className="prevu" />Budget</>}</p>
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
          <text x={x(courant)} y={HAUTP - 8} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#d08a12">Aujourd'hui</text>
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
          <title>{`${exercice[i].court} ${exercice[i].annee} : budget ${argent(p.budget)} au total${p.reel !== null ? `, réel ${argent(p.reel)}` : ""}${p.projection !== null && p.reel === null ? `, projection ${argent(p.projection)}` : ""}`}</title>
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
            <text x={cx} y={SOLM + 20} textAnchor="middle" fontSize={15} fill="var(--text-muted)">{m.court[0].toUpperCase()}</text>
            <title>{`${m.court} : budget ${argent(ligne.budget[i])}, réel ${argent(ligne.reel[i])}, an passé ${argent(ligne.precedent[i])}`}</title>
          </g>
        );
      })}
    </svg>
  );
}
