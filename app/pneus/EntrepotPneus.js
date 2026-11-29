"use client";

// En-tête de l'entreposage de pneus : l'entrepôt en coupe sous le ciel du
// moment — un rack par rangée du plan (occupationPlan, lib/pneusCalculs.js),
// une pile de quatre pneus par place occupée, son étiquette à la couleur de
// la saison du jeu (rouge avec « ! » s'il est à remplacer), les places
// libres en pointillé ; sous chaque rack, la rangée et ses places prises.
// Sans plan, les jeux de l'entrepôt sur des racks sans places nommées. Au
// mur, le calendrier du compte à rebours (compteARebours). Un clic sur un
// rack ouvre le plan. 3 racks au bureau, 2 au téléphone.

import { cielDe, melanger, NEIGE, Arbre } from "../components/RueIllustree";
import { graine } from "@/lib/immobilierVisuel";

export const COULEURS_SAISONS = { HIVER: "#3b74c9", ETE: "#d08a12", QUATRE_SAISONS: "#2f9e57" };
const ROUGE = "#e5484d";
const COLS = 4;
const NIVEAUX = 3;
const CASE = 42;
const HAUT_NIVEAU = 46;
const LARGEUR_RACK = COLS * CASE + 12;

function Pile({ x, sol, couleur, remplacer }) {
  return (
    <g>
      {[0, 1, 2, 3].map((k) => (
        <g key={k}>
          <rect x={x} y={sol - (k + 1) * 9} width={34} height={8.6} rx={4} fill="#2b2d31" />
          <rect x={x + 3} y={sol - (k + 1) * 9 + 3.6} width={28} height={1.3} rx={0.6} fill="#4a4d54" />
        </g>
      ))}
      <rect x={x + 10} y={sol - 30} width={14} height={9} rx={1.5} fill={remplacer ? ROUGE : couleur} stroke="#fff" strokeWidth={0.8} />
      {remplacer && <text x={x + 17} y={sol - 23.3} textAnchor="middle" fontSize={7} fontWeight={900} fill="#fff">!</text>}
    </g>
  );
}

function Rack({ x, sol, cases, titre, sousTitre, reste, teinte, onOuvrir }) {
  const hauteur = NIVEAUX * HAUT_NIVEAU;
  return (
    <g className="vehicule-atelier" role="button" tabIndex={0} aria-label={`${titre} : ${sousTitre}`}
      onClick={onOuvrir} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOuvrir(); } }}>
      <title>{`${titre} : ${sousTitre}`}</title>
      {[x, x + LARGEUR_RACK - 5].map((mx) => <rect key={mx} x={mx} y={sol - hauteur - 6} width={5} height={hauteur + 6} fill={teinte("#2f5d8a")} />)}
      {Array.from({ length: NIVEAUX }, (_, n) => <rect key={n} x={x} y={sol - n * HAUT_NIVEAU - 4} width={LARGEUR_RACK} height={4} fill={teinte("#e07338")} />)}
      {cases.map((c, i) => {
        const n = Math.floor(i / COLS);
        const col = i % COLS;
        const cx = x + 8 + col * CASE;
        const cs = sol - n * HAUT_NIVEAU - 4;
        return c ? (
          <Pile key={i} x={cx} sol={cs} couleur={COULEURS_SAISONS[c.saison] || "#64748b"} remplacer={c.remplacer} />
        ) : (
          <rect key={i} x={cx} y={cs - 36} width={34} height={35} rx={4} fill="none" stroke={teinte("#9aa0a8")} strokeWidth={1.2} strokeDasharray="3 3" />
        );
      })}
      {reste > 0 && <text x={x + LARGEUR_RACK - 8} y={sol - hauteur - 12} textAnchor="end" fontSize={9.5} fontWeight={800} fill={teinte("#5a6068")}>+{reste} places</text>}
      <rect x={x} y={sol + 6} width={LARGEUR_RACK} height={28} rx={6} fill="rgba(16,12,40,0.55)" />
      <text x={x + 8} y={sol + 18} fontSize={10} fontWeight={800} fill="#fff">{titre}</text>
      <text x={x + 8} y={sol + 29} fontSize={8.5} fill="#fff" opacity={0.9}>{sousTitre}</text>
    </g>
  );
}

function Calendrier({ x, y, compte, teinte }) {
  return (
    <g>
      <rect x={x} y={y} width={70} height={74} rx={6} fill="#fff" stroke={teinte("#c9ced5")} />
      <rect x={x} y={y} width={70} height={18} rx={6} fill={ROUGE} />
      <rect x={x} y={y + 12} width={70} height={6} fill={ROUGE} />
      {[14, 28, 42, 56].map((rx) => <circle key={rx} cx={x + rx} cy={y + 3} r={2} fill={teinte("#5a6068")} />)}
      <text x={x + 35} y={y + 13.5} textAnchor="middle" fontSize={8} fontWeight={900} fill="#fff" letterSpacing="0.08em">PNEUS</text>
      <text x={x + 35} y={y + 44} textAnchor="middle" fontSize={compte.grand.length > 5 ? 11 : 19} fontWeight={900} fill="#2b2f36">{compte.grand}</text>
      <text x={x + 35} y={y + 60} textAnchor="middle" fontSize={7.5} fontWeight={700} fill="#5a6068">{compte.petit}</text>
    </g>
  );
}

function Scene({ racks, compte, visuel, className, max, onOuvrir }) {
  const ciel = cielDe(visuel.moment, visuel.saison);
  const neige = NEIGE[ciel.moment];
  const alea = graine("entrepot-pneus");
  const teinte = (c) => melanger(c, ciel.ombre[0], ciel.ombre[1]);
  const montres = racks.slice(0, max);
  const n = Math.max(1, montres.length);
  const SOL = 196;
  const H = SOL + 40;
  const largeurBat = n * (LARGEUR_RACK + 18) + 120;
  const W = Math.max(largeurBat + 40, 420);
  const haut = SOL - NIVEAUX * HAUT_NIVEAU - 34;
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax meet" role="group" aria-label="L'entrepôt de pneus"
      style={{ display: "block", width: "100%", aspectRatio: `${W} / ${H}`, maxHeight: 250, overflow: "visible" }}
    >
      <rect x={-2400} y={SOL - 2} width={W + 4800} height={H} fill={teinte("#5d5c63")} />
      {[-120, -40, W + 40, W + 120].map((x) => <Arbre key={x} x={x} sol={SOL - 2} saison={visuel.saison} alea={alea} neige={neige} />)}
      {/* L'entrepôt en coupe */}
      <rect x={20} y={haut} width={largeurBat} height={SOL - haut} fill={teinte("#dfe3e8")} />
      <rect x={20} y={SOL - 2} width={largeurBat} height={H - SOL + 2} fill={teinte("#a9adb3")} />
      <rect x={16} y={haut - 10} width={largeurBat + 8} height={10} fill={teinte("#7c838c")} />
      {visuel.saison === "hiver" && <rect x={15} y={haut - 14} width={largeurBat + 10} height={5} rx={2.5} fill={neige} />}
      <rect x={20 + largeurBat / 2 - 60} y={haut - 30} width={120} height={18} rx={4} style={{ fill: "var(--marque, #e07338)" }} />
      <text x={20 + largeurBat / 2} y={haut - 17.5} textAnchor="middle" fontSize={10} fontWeight={900} fill="#fff" letterSpacing="0.1em">ENTREPÔT</text>
      {ciel.halo > 0 && <rect x={20} y={haut} width={largeurBat} height={SOL - haut} fill="#ffe9b0" opacity={ciel.halo * 0.15} />}
      {montres.map((r, i) => (
        <Rack key={r.cle} x={40 + i * (LARGEUR_RACK + 18)} sol={SOL - 2} cases={r.cases} titre={r.titre} sousTitre={r.sousTitre} reste={r.reste} teinte={teinte} onOuvrir={onOuvrir} />
      ))}
      {racks.length > montres.length && (
        <text x={40 + montres.length * (LARGEUR_RACK + 18) - 8} y={haut + 16} textAnchor="end" fontSize={10} fontWeight={800} fill={teinte("#5a6068")}>+{racks.length - montres.length} rangée{racks.length - montres.length > 1 ? "s" : ""}</text>
      )}
      <Calendrier x={20 + largeurBat - 92} y={haut + 18} compte={compte} teinte={teinte} />
    </svg>
  );
}

export default function EntrepotPneus({ racks, compte, visuel, onOuvrir }) {
  return (
    <div style={{ padding: "0 8px" }}>
      <Scene racks={racks} compte={compte} visuel={visuel} onOuvrir={onOuvrir} className="scene-large" max={3} />
      <Scene racks={racks} compte={compte} visuel={visuel} onOuvrir={onOuvrir} className="scene-etroite" max={2} />
    </div>
  );
}
