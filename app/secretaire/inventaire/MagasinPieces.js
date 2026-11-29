"use client";

// En-tête de l'inventaire : le magasin de pièces en coupe, sous le ciel du
// moment — un rayon par catégorie (rayonsInventaire, lib/inventaireVisuel.js),
// ses boîtes de carton à l'étiquette de la couleur de la catégorie, rouge
// pour la part de ses pièces sous leur minimum ; sous chaque rayon, son nom
// et ses chiffres. Un clic sur un rayon montre ses pièces dans la liste.
// Dehors, le camion du fournisseur quand des pièces sont en commande ; un
// clic ouvre les commandes. 6 rayons au bureau, 3 au téléphone.

import { useRouter } from "next/navigation";
import { cielDe, melanger, NEIGE, Arbre } from "../../components/RueIllustree";
import { graine } from "@/lib/immobilierVisuel";
import { COULEUR_BAS } from "@/lib/inventaireVisuel";

const RAYON = 104; // largeur d'un rayon
const PAR_TABLETTE = 4;
const NIVEAUX = 3;

function Boite({ x, y, couleur, basse, alea }) {
  const h = 22 + Math.floor(alea() * 5);
  const l = 18 + Math.floor(alea() * 3);
  return (
    <g>
      <rect x={x} y={y - h} width={l} height={h} rx={1.5} fill="#c9a26b" stroke="#9c7746" strokeWidth={0.8} />
      <rect x={x} y={y - h} width={l} height={3} fill="#b48b55" />
      <rect x={x + 3} y={y - h + 7} width={l - 6} height={6} rx={1} fill={basse ? COULEUR_BAS : couleur} />
      {basse && <text x={x + l / 2} y={y - h + 12.3} textAnchor="middle" fontSize={6} fontWeight={900} fill="#fff">!</text>}
    </g>
  );
}

function Rayon({ r, x, sol, actif, onChoisir, teinte }) {
  const alea = graine(`rayon-${r.code}`);
  const tablettes = Array.from({ length: NIVEAUX }, (_, k) => sol - 4 - k * 40);
  // Les boîtes remplissent le bas d'abord ; les rouges, réparties
  const places = [];
  for (let k = 0; k < r.boites; k++) places.push({ niveau: Math.floor(k / PAR_TABLETTE), rang: k % PAR_TABLETTE });
  const rouges = new Set(Array.from({ length: r.rouges }, (_, k) => Math.floor(((k + 0.5) * r.boites) / r.rouges)));
  const libelle = r.nom.length > 14 ? `${r.nom.slice(0, 13)}…` : r.nom;
  return (
    <g
      className="vehicule-atelier" role="button" tabIndex={0}
      aria-label={`${r.nom} : ${r.nb} pièce${r.nb > 1 ? "s" : ""}${r.bas ? `, ${r.bas} sous le minimum` : ""}`}
      onClick={() => onChoisir?.(r.code)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onChoisir?.(r.code); } }}
    >
      <title>{`${r.nom} : ${r.nb} pièce${r.nb > 1 ? "s" : ""}${r.bas ? ` · ${r.bas} sous le minimum` : ""}`}</title>
      <rect x={x - 4} y={sol - 4 - NIVEAUX * 40} width={RAYON + 8} height={NIVEAUX * 40 + 44} rx={8} fill="#fff" opacity={actif ? 0.22 : 0} />
      {/* Montants bleus et lisses orange, comme un rayonnage d'entrepôt */}
      {[x, x + RAYON - 5].map((mx) => <rect key={mx} x={mx} y={sol - 4 - NIVEAUX * 40 + 6} width={5} height={NIVEAUX * 40 - 2} fill={teinte("#2f5d8a")} />)}
      {tablettes.map((ty) => <rect key={ty} x={x} y={ty} width={RAYON} height={4} fill={teinte("#e07338")} />)}
      {places.map((p, k) => (
        <Boite key={k} x={x + 8 + p.rang * 22} y={tablettes[p.niveau]} couleur={r.couleur} basse={rouges.has(k)} alea={alea} />
      ))}
      {/* Plaque du rayon */}
      <rect x={x} y={sol + 4} width={RAYON} height={30} rx={6} fill="rgba(16,12,40,0.55)" />
      <rect x={x + 6} y={sol + 11} width={8} height={8} rx={2} fill={r.couleur} />
      <text x={x + 18} y={sol + 18} fontSize={10} fontWeight={800} fill="#fff">{libelle}</text>
      <text x={x + 6} y={sol + 29} fontSize={9} fill="#fff" opacity={0.9}>
        {r.nb} pièce{r.nb > 1 ? "s" : ""}
        {r.bas > 0 && <tspan fill="#ffb3ad" fontWeight={800}>{` · ${r.bas} bas`}</tspan>}
      </text>
    </g>
  );
}

function Camion({ x, sol, nb, teinte, onOuvrir }) {
  return (
    <g
      className="vehicule-atelier" role="link" tabIndex={0} aria-label={`${nb} pièce${nb > 1 ? "s" : ""} en commande`}
      onClick={onOuvrir} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOuvrir(); } }}
    >
      <title>{`${nb} pièce${nb > 1 ? "s" : ""} en commande — voir les commandes`}</title>
      <ellipse cx={x + 62} cy={sol + 1} rx={64} ry={3.5} fill="#000" opacity={0.2} />
      <rect x={x} y={sol - 62} width={92} height={50} rx={3} fill={teinte("#f4f1ea")} stroke={teinte("#b9b2a4")} strokeWidth={1} />
      <rect x={x} y={sol - 30} width={92} height={5} style={{ fill: "var(--marque, #e07338)" }} />
      <text x={x + 46} y={sol - 41} textAnchor="middle" fontSize={11} fontWeight={900} fill="#2b2f36">{nb}</text>
      <text x={x + 46} y={sol - 33} textAnchor="middle" fontSize={6.5} fontWeight={800} fill="#2b2f36" letterSpacing="0.05em">EN COMMANDE</text>
      <path d={`M${x + 94} ${sol - 12} V${sol - 44} H${x + 114} L${x + 126} ${sol - 28} V${sol - 12} Z`} fill={teinte("#3b74c9")} />
      <path d={`M${x + 100} ${sol - 40} H${x + 113} L${x + 121} ${sol - 29} H${x + 100} Z`} fill={teinte("#bfe0f5")} />
      <rect x={x - 2} y={sol - 14} width={130} height={4} fill={teinte("#3a3f47")} />
      {[x + 18, x + 74, x + 110].map((rx) => (
        <g key={rx}>
          <circle cx={rx} cy={sol - 6} r={7} fill="#24272c" />
          <circle cx={rx} cy={sol - 6} r={3} fill="#9aa0a8" />
        </g>
      ))}
    </g>
  );
}

function Scene({ rayons, enCommande, visuel, categorieActive, onChoisir, className, max }) {
  const router = useRouter();
  const ciel = cielDe(visuel.moment, visuel.saison);
  const neige = NEIGE[ciel.moment];
  const alea = graine("magasin");
  const teinte = (c) => melanger(c, ciel.ombre[0], ciel.ombre[1]);
  const montres = rayons.slice(0, max);
  const n = Math.max(montres.length, 1);
  const SOL = 196; // assez de ciel au-dessus pour le toit et l'enseigne
  const x0 = 24;
  const largeurBat = n * (RAYON + 14) + 26;
  const xCamion = x0 + largeurBat + 34;
  const W = Math.max(xCamion + (enCommande > 0 ? 140 : 20), 440);
  const H = SOL + 44;
  const haut = SOL - 4 - NIVEAUX * 40 - 22;
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax meet" role="group" aria-label="Le magasin de pièces : un rayon par catégorie"
      style={{ display: "block", width: "100%", aspectRatio: `${W} / ${H}`, maxHeight: 250, overflow: "visible" }}
    >
      {/* Sol : stationnement dehors, plancher de béton dedans */}
      <rect x={-2400} y={SOL - 2} width={W + 4800} height={H} fill={teinte("#5d5c63")} />
      {[-150, -60, W + 50, W + 150].map((x) => <Arbre key={x} x={x} sol={SOL - 2} saison={visuel.saison} alea={alea} neige={neige} />)}
      {/* Le magasin, en coupe : mur du fond, toit et enseigne */}
      <rect x={x0} y={haut} width={largeurBat} height={SOL - haut} fill={teinte("#dfe3e8")} />
      <rect x={x0} y={SOL - 2} width={largeurBat} height={H - SOL + 2} fill={teinte("#a9adb3")} />
      <rect x={x0 - 4} y={haut - 10} width={largeurBat + 8} height={10} fill={teinte("#7c838c")} />
      {visuel.saison === "hiver" && <rect x={x0 - 5} y={haut - 14} width={largeurBat + 10} height={5} rx={2.5} fill={neige} />}
      <rect x={x0 + largeurBat / 2 - 46} y={haut - 30} width={92} height={18} rx={4} style={{ fill: "var(--marque, #e07338)" }} />
      <text x={x0 + largeurBat / 2} y={haut - 17.5} textAnchor="middle" fontSize={10.5} fontWeight={900} fill="#fff" letterSpacing="0.12em">PIÈCES</text>
      {/* Plafonniers, allumés le soir et la nuit */}
      {Array.from({ length: n }, (_, i) => {
        const lx = x0 + 20 + i * (RAYON + 14) + RAYON / 2;
        return (
          <g key={i}>
            {ciel.halo > 0 && <path d={`M${lx - 7} ${haut + 6} L${lx + 7} ${haut + 6} L${lx + 34} ${haut + 46} L${lx - 34} ${haut + 46} Z`} fill="#fff3c4" opacity={ciel.halo * 0.22} />}
            <rect x={lx - 9} y={haut + 2} width={18} height={4} rx={2} fill={ciel.halo > 0 ? "#fff3c4" : teinte("#8d939b")} />
          </g>
        );
      })}
      {montres.length === 0 && <text x={x0 + largeurBat / 2} y={SOL - 60} textAnchor="middle" fontSize={11} fontWeight={700} fill={teinte("#5a6068")}>Rayons vides</text>}
      {montres.map((r, i) => (
        <Rayon key={r.code} r={r} x={x0 + 20 + i * (RAYON + 14)} sol={SOL} actif={categorieActive === r.code} onChoisir={onChoisir} teinte={teinte} />
      ))}
      {rayons.length > montres.length && (
        <text x={x0 + largeurBat - 8} y={haut + 14} textAnchor="end" fontSize={10} fontWeight={800} fill={teinte("#5a6068")}>+{rayons.length - montres.length} rayon{rayons.length - montres.length > 1 ? "s" : ""}</text>
      )}
      {enCommande > 0 && <Camion x={xCamion} sol={SOL + 22} nb={enCommande} teinte={teinte} onOuvrir={() => router.push("/secretaire/inventaire/commandes")} />}
    </svg>
  );
}

export default function MagasinPieces({ rayons, enCommande, visuel, categorieActive, onChoisir }) {
  return (
    <div style={{ padding: "0 8px" }}>
      <Scene rayons={rayons} enCommande={enCommande} visuel={visuel} categorieActive={categorieActive} onChoisir={onChoisir} className="scene-large" max={6} />
      <Scene rayons={rayons} enCommande={enCommande} visuel={visuel} categorieActive={categorieActive} onChoisir={onChoisir} className="scene-etroite" max={3} />
    </div>
  );
}
