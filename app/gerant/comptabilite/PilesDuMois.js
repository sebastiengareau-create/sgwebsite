"use client";

// En-tête de la Comptabilité : les 12 derniers mois en piles de pièces sur
// le comptoir, sous le ciel du moment (HeroRue) — pièces d'or pour les
// revenus, jetons grenat pour les dépenses, hauteur proportionnelle au plus
// grand montant des 12 mois (pilesDesMois, lib/comptaVisuel.js). Le mois en
// cours porte ses montants ; survoler ou toucher un autre mois les montre.
// Au téléphone, les 6 derniers mois.

import { useState } from "react";
import { argent } from "@/lib/format";
import { NOMS_MOIS } from "@/lib/comptaVisuel";
import { cielDe, melanger } from "../../components/RueIllustree";

export const OR = { face: "#f6cf62", tranche: "#e0a526", bord: "#94650c" };
export const GRENAT = { face: "#c95a68", tranche: "#a83a4a", bord: "#5e1825" };

const PAS = 5; // épaisseur d'une pièce
const H = 212;
const COMPTOIR = 176;

// Montant court pour l'étiquette au-dessus d'une pile : 12,4 k$, 860 $
function court(v) {
  const a = Math.abs(v);
  if (a >= 1000000) return `${(v / 1000000).toLocaleString("fr-CA", { maximumFractionDigits: 1 })} M$`;
  if (a >= 1000) return `${(v / 1000).toLocaleString("fr-CA", { maximumFractionDigits: 1 })} k$`;
  return `${Math.round(v)} $`;
}

function Pile({ x, n, couleurs, decale = 0 }) {
  if (!n) return <ellipse cx={x} cy={COMPTOIR + 1} rx={10} ry={2.4} fill="#000" opacity={0.12} />;
  const pieces = [];
  for (let k = 0; k < n; k++) {
    const dx = ((k * 7 + decale) % 3) - 1; // léger désordre, toujours le même
    const y = COMPTOIR - (k + 1) * PAS;
    pieces.push(
      <g key={k}>
        <rect x={x - 11 + dx} y={y} width={22} height={PAS} rx={2.4} fill={couleurs.tranche} />
        <rect x={x - 11 + dx} y={y + PAS - 1.2} width={22} height={1.2} fill={couleurs.bord} opacity={0.55} />
      </g>,
    );
  }
  const dxHaut = (((n - 1) * 7 + decale) % 3) - 1;
  return (
    <g>
      <ellipse cx={x} cy={COMPTOIR + 1} rx={13} ry={2.6} fill="#000" opacity={0.2} />
      {pieces}
      <ellipse cx={x + dxHaut} cy={COMPTOIR - n * PAS} rx={11} ry={3.4} fill={couleurs.face} stroke={couleurs.bord} strokeWidth={0.8} />
    </g>
  );
}

function Scene({ mois, moment, saison, className }) {
  const [actif, setActif] = useState(null);
  const ciel = cielDe(moment, saison);
  const teinte = (c) => melanger(c, ciel.ombre[0], ciel.ombre[1]);
  const S = 64; // largeur d'un mois
  const W = S * mois.length;
  const dernier = mois.length - 1;
  const montre = actif ?? dernier;
  const m = mois[montre];
  const xm = montre * S + S / 2;
  // La bulle se pose au-dessus de la plus haute pile : elle ne cache jamais une pile
  const hautPile = COMPTOIR - Math.max(0, ...mois.flatMap((p) => [p.piecesRevenus, p.piecesDepenses])) * PAS - 4;
  const bulleL = 178;
  const bulleH = 64;
  const bulleX = Math.min(Math.max(xm - bulleL / 2, 4), W - bulleL - 4);
  const bulleY = Math.max(hautPile - bulleH - 8, 4);
  const titre = `${NOMS_MOIS[m.mois - 1][0].toUpperCase()}${NOMS_MOIS[m.mois - 1].slice(1)} ${m.annee}`;
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax meet" style={{ display: "block", width: "100%", height: "auto", maxHeight: 240, overflow: "visible" }} role="group" aria-label="Revenus et dépenses des derniers mois">
      {/* Le comptoir */}
      <rect x={-600} y={COMPTOIR} width={W + 1200} height={H - COMPTOIR + 40} fill={teinte("#7a4b2a")} />
      <rect x={-600} y={COMPTOIR} width={W + 1200} height={4} fill={teinte("#a8724a")} />
      <rect x={-600} y={COMPTOIR + 4} width={W + 1200} height={2} fill="#000" opacity={0.15} />
      {saison === "hiver" && moment !== "nuit" && <rect x={-600} y={COMPTOIR + 30} width={W + 1200} height={H} fill="#fff" opacity={0.04} />}
      {mois.map((p, i) => {
        const cx = i * S + S / 2;
        const enCours = i === dernier;
        const choisi = i === montre;
        return (
          <g
            key={`${p.annee}-${p.mois}`} className="pile-mois" tabIndex={0}
            aria-label={`${NOMS_MOIS[p.mois - 1]} ${p.annee} : revenus ${argent(p.revenus)}, dépenses ${argent(p.depenses)}, ${p.benefice >= 0 ? "bénéfice" : "perte"} ${argent(Math.abs(p.benefice))}`}
            onMouseEnter={() => setActif(i)} onMouseLeave={() => setActif(null)} onFocus={() => setActif(i)} onBlur={() => setActif(null)}
          >
            <rect x={i * S + 2} y={10} width={S - 4} height={COMPTOIR - 10} rx={10} fill="#fff" opacity={choisi ? 0.13 : 0} />
            <Pile x={cx - 12} n={p.piecesRevenus} couleurs={OR} decale={i} />
            <Pile x={cx + 12} n={p.piecesDepenses} couleurs={GRENAT} decale={i + 1} />
            <text x={cx} y={COMPTOIR + 22} textAnchor="middle" fontSize={11.5} fontWeight={enCours || choisi ? 800 : 600} fill="#fff" opacity={enCours || choisi ? 1 : 0.8}>{p.libelle}</text>
            {p.benefice < -0.005 && <circle cx={cx} cy={COMPTOIR + 30} r={2.6} fill="#ff8a7a" />}
            <rect x={i * S} y={0} width={S} height={H} fill="transparent" />
          </g>
        );
      })}
      {/* Les montants du mois choisi (le mois en cours, sinon celui survolé) */}
      <g pointerEvents="none">
        <rect x={bulleX} y={bulleY} width={bulleL} height={bulleH} rx={10} fill="rgba(16,12,40,0.82)" />
        <text x={bulleX + 10} y={bulleY + 16} fontSize={11.5} fontWeight={800} fill="#fff">{titre}{montre === dernier ? " · en cours" : ""}</text>
        <circle cx={bulleX + 14} cy={bulleY + 29} r={4} fill={OR.tranche} />
        <text x={bulleX + 24} y={bulleY + 33} fontSize={11} fill="#fff">Revenus {court(m.revenus)}</text>
        <circle cx={bulleX + 14} cy={bulleY + 44} r={4} fill={GRENAT.face} />
        <text x={bulleX + 24} y={bulleY + 48} fontSize={11} fill="#fff">Dépenses {court(m.depenses)}</text>
        <text x={bulleX + 10} y={bulleY + 60} fontSize={10.5} fontWeight={700} fill={m.benefice < -0.005 ? "#ffb3a8" : "#a6efc0"}>{m.benefice < -0.005 ? "Perte" : "Bénéfice"} {court(Math.abs(m.benefice))}</text>
      </g>
    </svg>
  );
}

// mois : pilesDesMois(…) des 12 derniers mois ; visuel : { moment, saison }
export default function PilesDuMois({ mois, visuel }) {
  return (
    <div style={{ padding: "4px 10px 0" }}>
      <Scene mois={mois} moment={visuel.moment} saison={visuel.saison} className="piles-large" />
      <Scene mois={mois.slice(-6)} moment={visuel.moment} saison={visuel.saison} className="piles-etroite" />
    </div>
  );
}

// Légende sous les puces de l'en-tête
export function LegendePiles() {
  const point = (c) => ({ width: 11, height: 11, borderRadius: 999, background: c.tranche, border: `1.5px solid ${c.face}`, display: "inline-block" });
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12, marginTop: 12, fontSize: 12.5, fontWeight: 600, textShadow: "none" }}>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><span style={point(OR)} />Revenus</span>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><span style={point(GRENAT)} />Dépenses</span>
      <span style={{ opacity: 0.85 }}>Derniers mois · point rouge : mois en perte</span>
    </div>
  );
}
