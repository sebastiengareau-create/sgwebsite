"use client";

// En-tête de « Rentabilité par période » : l'atelier sous le ciel du moment
// et, pour chaque employé qui a travaillé sur des bons, sa balance — à
// gauche les pièces d'or du revenu qu'il a généré, à droite les jetons
// grenat de son coût réel (balances, lib/rentabiliteVisuel.js) ; le plateau
// le plus lourd penche. À côté, l'employé lui-même (les mêmes personnages
// que la section Employés), et dessous son prénom et sa marge, verte ou
// rouge. Un clic montre sa carte. 5 balances au bureau, 2 au téléphone,
// « +N » au-delà.

import { cielDe, melanger, NEIGE, Arbre } from "../../../components/RueIllustree";
import { Personnage } from "../../employes/EquipeIllustree";
import { graine } from "@/lib/immobilierVisuel";
import { NIVEAUX_RENTABILITE } from "@/lib/rentabiliteVisuel";
import { argent } from "@/lib/format";

const PAS = 128;
const BRAS = 34; // demi-longueur du fléau
const HAUT_PIVOT = 74;

function Plateau({ x, y, nombre, couleur, bord, teinte }) {
  return (
    <g>
      <line x1={x} y1={y} x2={x - 14} y2={y + 26} stroke={teinte("#6b7078")} strokeWidth={0.9} />
      <line x1={x} y1={y} x2={x + 14} y2={y + 26} stroke={teinte("#6b7078")} strokeWidth={0.9} />
      {Array.from({ length: nombre }, (_, k) => (
        <ellipse key={k} cx={x + (k % 2 ? 0.8 : -0.8)} cy={y + 24 - k * 3.1} rx={8} ry={2.4} fill={couleur} stroke={bord} strokeWidth={0.7} />
      ))}
      <path d={`M${x - 16} ${y + 26} Q${x} ${y + 37} ${x + 16} ${y + 26} Z`} fill={teinte("#c9a24a")} stroke={teinte("#8a6a22")} strokeWidth={0.8} />
    </g>
  );
}

function Balance({ b, cx, sol, teinte }) {
  const py = sol - HAUT_PIVOT;
  const rad = (b.angle * Math.PI) / 180;
  const gauche = { x: cx - BRAS * Math.cos(rad), y: py + BRAS * Math.sin(rad) };
  const droite = { x: cx + BRAS * Math.cos(rad), y: py - BRAS * Math.sin(rad) };
  return (
    <g>
      {/* Le pied et la colonne */}
      <rect x={cx - 17} y={sol - 6} width={34} height={6} rx={2} fill={teinte("#7a5a1c")} />
      <rect x={cx - 2.5} y={py} width={5} height={HAUT_PIVOT - 6} fill={teinte("#a8822e")} />
      <path d={`M${cx - 8} ${py + 10} L${cx} ${py - 8} L${cx + 8} ${py + 10} Z`} fill={teinte("#a8822e")} opacity={0.35} />
      {/* Le fléau, incliné vers le plateau le plus lourd */}
      <line x1={gauche.x} y1={gauche.y} x2={droite.x} y2={droite.y} stroke={teinte("#8a6a22")} strokeWidth={3.2} strokeLinecap="round" />
      <circle cx={cx} cy={py} r={4} fill={teinte("#d4b23a")} stroke={teinte("#8a6a22")} strokeWidth={0.8} />
      <Plateau x={gauche.x} y={gauche.y} nombre={b.pieces} couleur="#e9bd3c" bord="#a07a12" teinte={teinte} />
      <Plateau x={droite.x} y={droite.y} nombre={b.jetons} couleur="#9b2c3a" bord="#5e1520" teinte={teinte} />
    </g>
  );
}

function Scene({ balances, visuel, nomEntreprise, className, max, onEmploye }) {
  const ciel = cielDe(visuel.moment, visuel.saison);
  const neige = NEIGE[ciel.moment];
  const alea = graine("balances-rentabilite");
  const teinte = (c) => melanger(c, ciel.ombre[0], ciel.ombre[1]);
  const montrees = balances.slice(0, max);
  const reste = balances.length - montrees.length;
  const W = Math.max(40 + Math.max(montrees.length, 2) * PAS + (reste ? 36 : 0), 300);
  const haut = 36;
  const SOL = haut + 156;
  const H = SOL + 40;
  const allume = ciel.halo > 0;
  const depart = (W - montrees.length * PAS - (reste ? 36 : 0)) / 2;
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax meet" role="group" aria-label="La balance de chaque employé : son revenu contre son coût"
      style={{ display: "block", width: "100%", aspectRatio: `${W} / ${H}`, maxHeight: 280, overflow: "visible" }}
    >
      <rect x={-2400} y={SOL - 2} width={W + 4800} height={H} fill={visuel.saison === "hiver" ? neige : teinte("#b9b4aa")} />
      {[-120, -40, W + 40, W + 120].map((x) => <Arbre key={x} x={x} sol={SOL - 2} saison={visuel.saison} alea={alea} neige={neige} />)}
      {/* L'atelier en coupe : mur, toit, enseigne */}
      <rect x={10} y={haut} width={W - 20} height={SOL - haut} fill={teinte("#e4ded2")} />
      <rect x={6} y={haut - 9} width={W - 12} height={10} fill={teinte("#7c838c")} />
      {visuel.saison === "hiver" && <rect x={5} y={haut - 13} width={W - 10} height={5} rx={2.5} fill={neige} />}
      <rect x={W / 2 - 74} y={haut - 28} width={148} height={17} rx={4} style={{ fill: "var(--marque, #e07338)" }} />
      <text x={W / 2} y={haut - 16} textAnchor="middle" fontSize={9.5} fontWeight={900} fill="#fff" letterSpacing="0.1em" style={{ textTransform: "uppercase" }}>{String(nomEntreprise || "Notre atelier").slice(0, 22)}</text>
      {allume && <rect x={10} y={haut} width={W - 20} height={SOL - haut} fill="#ffe9b0" opacity={ciel.halo * 0.18} />}
      {/* La plaque : revenu ⚖ coût */}
      <rect x={W / 2 - 66} y={haut + 10} width={132} height={16} rx={4} fill={teinte("#3a3f47")} />
      <text x={W / 2} y={haut + 21} textAnchor="middle" fontSize={8} fontWeight={900} fill="#fff" letterSpacing="0.08em">REVENU ⚖ COÛT</text>
      {montrees.length === 0 && <text x={W / 2} y={SOL - 50} textAnchor="middle" fontSize={11} fontWeight={700} fill={teinte("#7c838c")}>Aucune heure sur un bon</text>}
      {montrees.map((b, i) => {
        const cx = depart + i * PAS + PAS / 2 + 10;
        const N = NIVEAUX_RENTABILITE[b.niveau];
        const ouvrir = () => onEmploye(b.id);
        const texte = `${b.nom} · revenu ${argent(b.revenu, 0)} · coût ${argent(b.cout, 0)} · marge ${argent(b.marge, 0)}${b.taux !== null ? ` (${String(Math.round(b.taux)).replace("-", "−")} %)` : ""}`;
        return (
          <g key={b.id} className="vehicule-atelier" role="button" tabIndex={0} aria-label={texte}
            onClick={ouvrir} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ouvrir(); } }}>
            <title>{texte}</title>
            <rect x={cx - PAS / 2 - 8} y={haut + 30} width={PAS} height={SOL - haut + 6} fill="transparent" />
            <Personnage p={{ id: b.id, nom: b.nom, role: b.role }} x={cx - 54} sol={SOL + 2} echelle={0.92} />
            <Balance b={b} cx={cx + 8} sol={SOL} teinte={teinte} />
            <text x={cx - 8} y={SOL + 15} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#fff" style={{ paintOrder: "stroke", stroke: "rgba(16,10,44,0.55)", strokeWidth: 3 }}>
              {b.prenom.slice(0, 12)}
            </text>
            <rect x={cx - 38} y={SOL + 20} width={60} height={14} rx={4} fill="#fffdf6" stroke={N.couleur} strokeWidth={0.9} />
            <text x={cx - 8} y={SOL + 30} textAnchor="middle" fontSize={8.5} fontWeight={900} fill={b.marge >= 0 ? "#1d7a49" : "#c03b3b"}>
              {b.marge > 0 ? "+" : ""}{argent(b.marge, 0)}
            </text>
          </g>
        );
      })}
      {reste > 0 && <text x={depart + montrees.length * PAS + 18} y={SOL - 40} fontSize={14} fontWeight={900} fill={teinte("#5a6068")}>+{reste}</text>}
    </svg>
  );
}

// balances : balances(…) (la meilleure marge d'abord) ; onEmploye(id) : montre sa carte
export default function BalancesRentabilite(props) {
  return (
    <div style={{ padding: "0 8px" }}>
      <Scene {...props} className="scene-large" max={5} />
      <Scene {...props} className="scene-etroite" max={2} />
    </div>
  );
}
