"use client";

// En-tête de la fiche d'un fournisseur : son entrepôt à gauche (enseigne à
// son nom, dans une couleur tirée de son identifiant), notre local à droite
// (enseigne à la couleur de la déclinaison) et, entre les deux, son camion :
// sur la route avec le nombre de commandes en chemin, sinon garé à son quai.
// Un clic sur le camion ouvre les commandes de ce fournisseur.

import { useRouter } from "next/navigation";
import { cielDe, melanger, NEIGE, Arbre } from "../../../components/RueIllustree";
import { graine } from "@/lib/immobilierVisuel";

const COULEURS = ["#2f6fbf", "#2f9e57", "#c2410c", "#8b5cf6", "#0e9aa7", "#b45309", "#be185d"];

export function couleurFournisseur(id) {
  const alea = graine(`fournisseur-${id}`);
  return COULEURS[Math.floor(alea() * COULEURS.length)];
}

function Camion({ x, sol, couleur, teinte, texte, sens = 1 }) {
  return (
    <g transform={`translate(${x} ${sol}) scale(${sens} 1)`}>
      <ellipse cx={0} cy={1} rx={66} ry={3.5} fill="#000" opacity={0.2} />
      <rect x={-64} y={-62} width={92} height={50} rx={3} fill={teinte("#f4f1ea")} stroke={teinte("#b9b2a4")} strokeWidth={1} />
      <rect x={-64} y={-30} width={92} height={5} fill={couleur} />
      <path d="M30 -12 V-44 H50 L62 -28 V-12 Z" fill={couleur} />
      <path d="M36 -40 H49 L57 -29 H36 Z" fill={teinte("#bfe0f5")} />
      <rect x={-66} y={-14} width={130} height={4} fill={teinte("#3a3f47")} />
      {[-46, 10, 46].map((rx) => (
        <g key={rx}>
          <circle cx={rx} cy={-6} r={7} fill="#24272c" />
          <circle cx={rx} cy={-6} r={3} fill="#9aa0a8" />
        </g>
      ))}
      {texte && (
        <g transform={`scale(${sens} 1)`}>
          <text x={-18 * sens} y={-40} textAnchor="middle" fontSize={11} fontWeight={900} fill="#2b2f36">{texte[0]}</text>
          <text x={-18 * sens} y={-32} textAnchor="middle" fontSize={6.5} fontWeight={800} fill="#2b2f36" letterSpacing="0.05em">{texte[1]}</text>
        </g>
      )}
    </g>
  );
}

function Scene({ fournisseur, enRoute, visuel, nomEntreprise, className, compact }) {
  const router = useRouter();
  const ciel = cielDe(visuel.moment, visuel.saison);
  const neige = NEIGE[ciel.moment];
  const alea = graine(`livraison-${fournisseur.id}`);
  const teinte = (c) => melanger(c, ciel.ombre[0], ciel.ombre[1]);
  const couleur = couleurFournisseur(fournisseur.id);
  const W = compact ? 470 : 660;
  const SOL = 150;
  const H = SOL + 40;
  const allume = ciel.halo > 0;
  const largeurEntrepot = compact ? 170 : 220;
  const xLocal = W - (compact ? 118 : 150);
  const largeurLocal = compact ? 100 : 130;
  const surLaRoute = enRoute > 0;
  const xCamion = surLaRoute ? (largeurEntrepot + 20 + xLocal) / 2 + 6 : 24 + largeurEntrepot - 70;
  const ouvrir = () => router.push(`/secretaire/inventaire/commandes?fournisseur=${fournisseur.id}`);
  const vitre = allume ? "#ffe3a0" : teinte("#a9d4ef");
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax meet" role="group" aria-label={`${fournisseur.nom} : son entrepôt, son camion et notre local`}
      style={{ display: "block", width: "100%", aspectRatio: `${W} / ${H}`, maxHeight: 220, overflow: "visible" }}
    >
      <rect x={-2400} y={SOL - 2} width={W + 4800} height={H} fill={teinte("#5d5c63")} />
      <rect x={-2400} y={SOL + 26} width={W + 4800} height={H} fill={visuel.saison === "hiver" ? neige : teinte("#b9b4aa")} />
      {Array.from({ length: Math.ceil((W + 4800) / 44) }, (_, i) => -2400 + i * 44).map((x) => <rect key={x} x={x} y={SOL + 11} width={22} height={2} fill="#e9e4d4" opacity={0.35} />)}
      {[-130, -50, W + 50, W + 130].map((x) => <Arbre key={x} x={x} sol={SOL - 2} saison={visuel.saison} alea={alea} neige={neige} />)}

      {/* L'entrepôt du fournisseur : toit en dents de scie, enseigne, quai */}
      <g>
        <rect x={24} y={SOL - 92} width={largeurEntrepot} height={90} fill={teinte("#cfd3d8")} />
        {Array.from({ length: 5 }, (_, i) => {
          const l = largeurEntrepot / 5;
          return <path key={i} d={`M${24 + i * l} ${SOL - 92} L${24 + i * l + l * 0.7} ${SOL - 108} L${24 + (i + 1) * l} ${SOL - 108} L${24 + (i + 1) * l} ${SOL - 92} Z`} fill={teinte("#8a9099")} />;
        })}
        {visuel.saison === "hiver" && <rect x={22} y={SOL - 111} width={largeurEntrepot + 4} height={4} rx={2} fill={neige} />}
        <rect x={34} y={SOL - 84} width={largeurEntrepot - 20} height={18} rx={3} fill={couleur} />
        <text x={24 + largeurEntrepot / 2} y={SOL - 71} textAnchor="middle" fontSize={compact ? 9 : 10.5} fontWeight={900} fill="#fff" letterSpacing="0.04em" style={{ textTransform: "uppercase" }}>{String(fournisseur.nom).slice(0, compact ? 21 : 26)}</text>
        {[0, 1].map((k) => (
          <g key={k}>
            <rect x={40 + k * 62} y={SOL - 52} width={50} height={50} fill={teinte("#e4e6ea")} stroke={teinte("#8d939b")} strokeWidth={1.5} />
            {[1, 2, 3, 4].map((j) => <line key={j} x1={40 + k * 62} y1={SOL - 52 + 10 * j} x2={90 + k * 62} y2={SOL - 52 + 10 * j} stroke={teinte("#9aa0a8")} />)}
          </g>
        ))}
        <rect x={24 + largeurEntrepot - 34} y={SOL - 40} width={22} height={38} fill={vitre} stroke={teinte("#5a6068")} strokeWidth={1.5} />
      </g>

      {/* Notre local */}
      <g>
        <rect x={xLocal} y={SOL - 70} width={largeurLocal} height={68} fill={teinte("#d9dee4")} />
        <rect x={xLocal - 3} y={SOL - 77} width={largeurLocal + 6} height={8} fill={teinte("#7c838c")} />
        {visuel.saison === "hiver" && <rect x={xLocal - 4} y={SOL - 81} width={largeurLocal + 8} height={4} rx={2} fill={neige} />}
        <rect x={xLocal + 8} y={SOL - 64} width={largeurLocal - 16} height={14} rx={3} style={{ fill: "var(--marque, #e07338)" }} />
        <text x={xLocal + largeurLocal / 2} y={SOL - 54} textAnchor="middle" fontSize={8.5} fontWeight={800} fill="#fff" letterSpacing="0.05em" style={{ textTransform: "uppercase" }}>{String(nomEntreprise || "Notre local").slice(0, compact ? 14 : 18)}</text>
        <rect x={xLocal + 10} y={SOL - 42} width={largeurLocal * 0.45} height={40} fill={teinte("#e4e6ea")} stroke={teinte("#8d939b")} strokeWidth={1.5} />
        <rect x={xLocal + largeurLocal - 34} y={SOL - 40} width={22} height={38} fill={vitre} stroke={teinte("#5a6068")} strokeWidth={1.5} />
      </g>

      {/* Son camion : en route vers nous, ou à son quai */}
      <g
        className="vehicule-atelier" role="link" tabIndex={0}
        aria-label={surLaRoute ? `${enRoute} commande${enRoute > 1 ? "s" : ""} en route — voir les commandes` : "Aucune commande en route — commander"}
        onClick={ouvrir} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ouvrir(); } }}
      >
        <title>{surLaRoute ? `${enRoute} commande${enRoute > 1 ? "s" : ""} en route` : "Aucune commande en route"}</title>
        <Camion x={xCamion} sol={SOL + (surLaRoute ? 20 : 8)} couleur={couleur} teinte={teinte} texte={surLaRoute ? [String(enRoute), enRoute > 1 ? "COMMANDES" : "COMMANDE"] : null} />
      </g>
    </svg>
  );
}

export default function LivraisonFournisseur({ fournisseur, enRoute, visuel, nomEntreprise }) {
  return (
    <div style={{ padding: "0 8px" }}>
      <Scene fournisseur={fournisseur} enRoute={enRoute} visuel={visuel} nomEntreprise={nomEntreprise} className="scene-large" />
      <Scene fournisseur={fournisseur} enRoute={enRoute} visuel={visuel} nomEntreprise={nomEntreprise} className="scene-etroite" compact />
    </div>
  );
}
