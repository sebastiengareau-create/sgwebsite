"use client";

// En-tête de la Productivité par employés : l'atelier sous le ciel du moment
// et, au mur, le tableau de production du jour — une colonne par employé,
// sa jauge du ratio de présence (heures sur les bons et tâches internes ÷
// heures du jour, lib/productiviteVisuel.js) verte dès 90 %, ambre dès 75 %,
// rouge en dessous, avec la ligne pointillée des 90 % ; dessous, ce qu'il
// a rapporté — sa marge, revenu moins coût, verte ou rouge ; devant, l'employé lui-même (les mêmes personnages que la
// section Employés), point vert s'il poinçonne en ce moment, pâle s'il est
// absent. Un clic montre sa carte. 8 colonnes au bureau, 4 au téléphone.

import { cielDe, melanger, NEIGE, Arbre } from "../../components/RueIllustree";
import { Personnage } from "../employes/EquipeIllustree";
import { graine } from "@/lib/immobilierVisuel";
import { prenomDe } from "@/lib/equipeVisuel";
import { COULEURS_RATIO } from "@/lib/productiviteVisuel";
import { argent } from "@/lib/format";

const PAS = 72;
const H_JAUGE = 74;
const MAX_RATIO = 110; // la jauge va jusqu'à 110 %

function Colonne({ s, x, yJauge, sol, teinte }) {
  const couleur = COULEURS_RATIO[s.niveau];
  const remplissage = s.ratio == null ? 0 : Math.min(MAX_RATIO, s.ratio) / MAX_RATIO;
  const hauteur = H_JAUGE * remplissage;
  return (
    <g opacity={s.absent ? 0.45 : 1}>
      {/* La jauge : un tube gradué */}
      <rect x={x - 10} y={yJauge} width={20} height={H_JAUGE} rx={10} fill={teinte("#d9d4c8")} stroke={teinte("#8d939b")} strokeWidth={1.2} />
      {hauteur > 0 && <rect x={x - 7} y={yJauge + H_JAUGE - hauteur + 3} width={14} height={Math.max(0, hauteur - 6)} rx={7} fill={couleur} />}
      {[0.25, 0.5, 0.75].map((k) => <line key={k} x1={x + 6} y1={yJauge + H_JAUGE * (1 - k)} x2={x + 10} y2={yJauge + H_JAUGE * (1 - k)} stroke={teinte("#8d939b")} strokeWidth={1} />)}
      <text x={x} y={yJauge - 6} textAnchor="middle" fontSize={11} fontWeight={900} fill={s.absent ? teinte("#7c838c") : couleur} style={{ paintOrder: "stroke", stroke: "#fff", strokeWidth: 3 }}>
        {s.absent ? "—" : s.ratio == null ? "—" : `${Math.round(s.ratio)} %`}
      </text>
      {/* Ce qu'il a rapporté : sa marge (revenu − coût) */}
      {!s.absent && (s.revenu > 0 || s.cout > 0) && (
        <g>
          <rect x={x - 27} y={yJauge + H_JAUGE + 6} width={54} height={13} rx={4} fill="#fffdf6" stroke="#d8d1bf" strokeWidth={0.7} />
          <text x={x} y={yJauge + H_JAUGE + 15.5} textAnchor="middle" fontSize={8} fontWeight={800} fill={s.marge >= 0 ? "#1d7a49" : "#c03b3b"}>{s.marge > 0 ? "+" : ""}{argent(s.marge, 0)}</text>
        </g>
      )}
      <Personnage p={{ id: s.id, nom: s.nom, role: s.role }} x={x} sol={sol} echelle={0.92} />
      {s.auTravail && (
        <circle cx={x + 11} cy={sol - 52} r={4} fill="#7ee2a0" stroke="#fff" strokeWidth={1.2}>
          <animate attributeName="opacity" values="1;0.35;1" dur="1.6s" repeatCount="indefinite" />
        </circle>
      )}
      <text x={x} y={sol + 16} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#fff" style={{ paintOrder: "stroke", stroke: "rgba(16,10,44,0.55)", strokeWidth: 3 }}>
        {prenomDe(s.nom).slice(0, 11)}
      </text>
      {s.absent && <text x={x} y={sol + 26} textAnchor="middle" fontSize={7.5} fontWeight={700} fill="#fff" style={{ paintOrder: "stroke", stroke: "rgba(16,10,44,0.55)", strokeWidth: 3 }}>absent</text>}
    </g>
  );
}

function Scene({ stats, visuel, nomEntreprise, className, max, onEmploye }) {
  const ciel = cielDe(visuel.moment, visuel.saison);
  const neige = NEIGE[ciel.moment];
  const alea = graine("tableau-production");
  const teinte = (c) => melanger(c, ciel.ombre[0], ciel.ombre[1]);
  const montres = stats.slice(0, max);
  const reste = stats.length - montres.length;
  const W = Math.max(60 + Math.max(montres.length, 3) * PAS + (reste ? 30 : 0), 380);
  const haut = 38;
  const yTableau = haut + 14;
  const yJauge = yTableau + 30;
  const SOL = yJauge + H_JAUGE + 80;
  const H = SOL + 32;
  const allume = ciel.halo > 0;
  const largeurTableau = W - 40;
  const y90 = yJauge + H_JAUGE * (1 - 90 / MAX_RATIO);
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax meet" role="group" aria-label="Le tableau de production du jour"
      style={{ display: "block", width: "100%", aspectRatio: `${W} / ${H}`, maxHeight: 270, overflow: "visible" }}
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
      {/* Le tableau de production */}
      <rect x={20} y={yTableau} width={largeurTableau} height={H_JAUGE + 46} rx={6} fill={teinte("#2f3a35")} stroke={teinte("#8a5a3a")} strokeWidth={4} />
      <rect x={W / 2 - 70} y={yTableau - 8} width={140} height={15} rx={4} fill={teinte("#8a5a3a")} />
      <text x={W / 2} y={yTableau + 2.5} textAnchor="middle" fontSize={8} fontWeight={900} fill="#fdf3e3" letterSpacing="0.1em">TABLEAU DE PRODUCTION</text>
      <line x1={26} y1={y90} x2={20 + largeurTableau - 6} y2={y90} stroke="#7ee2a0" strokeWidth={1.2} strokeDasharray="4 4" opacity={0.75} />
      <text x={20 + largeurTableau - 8} y={y90 - 3} textAnchor="end" fontSize={7.5} fontWeight={800} fill="#7ee2a0">90 %</text>
      {montres.length === 0 && <text x={W / 2} y={yJauge + H_JAUGE / 2} textAnchor="middle" fontSize={11} fontWeight={700} fill="#e8f0ea">Aucun employé</text>}
      {montres.map((s, i) => {
        const x = 30 + PAS / 2 + i * PAS;
        const ouvrir = () => onEmploye(s.id);
        const texte = `${s.nom}${s.absent ? " · absent" : ` · présence ${s.ratio == null ? "—" : `${Math.round(s.ratio)} %`} · marge ${argent(s.marge, 0)}`}${s.auTravail ? " · au travail" : ""}`;
        return (
          <g key={s.id} className="vehicule-atelier" role="button" tabIndex={0} aria-label={texte}
            onClick={ouvrir} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ouvrir(); } }}>
            <title>{texte}</title>
            <rect x={x - PAS / 2 + 4} y={yJauge - 20} width={PAS - 8} height={SOL - yJauge + 40} fill="transparent" />
            <Colonne s={s} x={x} yJauge={yJauge} sol={SOL + 4} teinte={teinte} />
          </g>
        );
      })}
      {reste > 0 && <text x={30 + montres.length * PAS + 6} y={yJauge + H_JAUGE / 2} fontSize={13} fontWeight={900} fill="#e8f0ea">+{reste}</text>}
    </svg>
  );
}

// stats : statsEmploye(…) de chaque employé (présents d'abord) ;
// onEmploye(id) : montre sa carte
export default function TableauProduction(props) {
  return (
    <div style={{ padding: "0 8px" }}>
      <Scene {...props} className="scene-large" max={8} />
      <Scene {...props} className="scene-etroite" max={4} />
    </div>
  );
}
