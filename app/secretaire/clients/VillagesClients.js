"use client";

// En-tête des Clients : notre local au bout de la route et, le long de la
// route, les villages où habitent les clients (villagesDesClients,
// lib/clientsVisuel.js) — une grappe de maisons par ville, selon son nombre
// de clients, un panneau avec le nom et le nombre ; un clic filtre la liste
// sur cette ville. 5 villes au bureau, 3 au téléphone.

import { cielDe, melanger, NEIGE, Arbre } from "../../components/RueIllustree";
import { graine } from "@/lib/immobilierVisuel";

const MURS = ["#b9553f", "#d8cdb8", "#9fb3c4", "#c9b48f", "#e6e0d2", "#8e9a7c", "#c98f6a"];
const TOITS = ["#3d3f45", "#5a4a3f", "#2f3a4a", "#4a3b36", "#6b3a33"];
const PELOUSES = { printemps: "#86b85a", ete: "#5f9e4a", automne: "#8a9a4a", hiver: "#eef3f8" };

function Maison({ x, sol, alea, teinte, allume, neige, hiver, echelle = 1 }) {
  const mur = teinte(MURS[Math.floor(alea() * MURS.length)]);
  const toit = teinte(TOITS[Math.floor(alea() * TOITS.length)]);
  const l = 26 * echelle;
  const h = 18 * echelle;
  return (
    <g>
      <rect x={x} y={sol - h} width={l} height={h} fill={mur} />
      <path d={`M${x - 3} ${sol - h + 1} L${x + l / 2} ${sol - h - 13 * echelle} L${x + l + 3} ${sol - h + 1} Z`} fill={toit} />
      {hiver && <path d={`M${x - 2} ${sol - h - 1} L${x + l / 2} ${sol - h - 13 * echelle} L${x + l + 2} ${sol - h - 1} L${x + l / 2} ${sol - h - 9 * echelle} Z`} fill={neige} />}
      <rect x={x + 4 * echelle} y={sol - h + 5 * echelle} width={7 * echelle} height={6 * echelle} fill={allume ? "#ffe3a0" : teinte("#bfe0f5")} />
      <rect x={x + l - 10 * echelle} y={sol - 10 * echelle} width={6 * echelle} height={10 * echelle} fill={teinte("#5a4a3f")} />
    </g>
  );
}

function Scene({ villages, visuel, nomEntreprise, villeActive, onChoisir, className, max }) {
  const ciel = cielDe(visuel.moment, visuel.saison);
  const neige = NEIGE[ciel.moment];
  const alea = graine("villages");
  const teinte = (c) => melanger(c, ciel.ombre[0], ciel.ombre[1]);
  const hiver = visuel.saison === "hiver";
  const allume = ciel.halo > 0;
  const montres = villages.slice(0, max);
  const reste = villages.length - montres.length;
  const VILLAGE = 120;
  const xVillages = 160;
  const W = Math.max(xVillages + Math.max(montres.length, 2) * VILLAGE + (reste ? 40 : 20), 460);
  const SOL = 150;
  const H = SOL + 34;
  const pelouse = teinte(PELOUSES[visuel.saison] || PELOUSES.ete);
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax meet" role="group" aria-label="Les villes de nos clients"
      style={{ display: "block", width: "100%", aspectRatio: `${W} / ${H}`, maxHeight: 220, overflow: "visible" }}
    >
      {/* Collines, pelouse et route */}
      <ellipse cx={W * 0.3} cy={SOL + 10} rx={W * 0.45} ry={46} fill={teinte(hiver ? "#e4ebf3" : "#9cc47a")} opacity={0.55} />
      <ellipse cx={W * 0.8} cy={SOL + 14} rx={W * 0.4} ry={40} fill={teinte(hiver ? "#dfe7f0" : "#8ab86a")} opacity={0.5} />
      <rect x={-2400} y={SOL - 4} width={W + 4800} height={H} fill={pelouse} />
      <rect x={-2400} y={SOL + 8} width={W + 4800} height={16} fill={teinte("#5d5c63")} />
      {Array.from({ length: Math.ceil((W + 4800) / 40) }, (_, i) => -2400 + i * 40).map((x) => <rect key={x} x={x} y={SOL + 15} width={20} height={2} fill="#e9e4d4" opacity={0.4} />)}
      {[-120, -40, W + 40, W + 120].map((x) => <Arbre key={x} x={x} sol={SOL - 4} saison={visuel.saison} alea={alea} neige={neige} />)}

      {/* Notre local, au bout de la route */}
      <g>
        <rect x={18} y={SOL - 66} width={120} height={62} fill={teinte("#d9dee4")} />
        <rect x={14} y={SOL - 73} width={128} height={8} fill={teinte("#7c838c")} />
        {hiver && <rect x={13} y={SOL - 77} width={130} height={5} rx={2.5} fill={neige} />}
        <rect x={24} y={SOL - 60} width={108} height={14} rx={3} style={{ fill: "var(--marque, #e07338)" }} />
        <text x={78} y={SOL - 50} textAnchor="middle" fontSize={8.5} fontWeight={800} fill="#fff" letterSpacing="0.05em" style={{ textTransform: "uppercase" }}>{String(nomEntreprise || "Notre local").slice(0, 18)}</text>
        <rect x={26} y={SOL - 40} width={52} height={36} fill={teinte("#e4e6ea")} stroke={teinte("#8d939b")} strokeWidth={1.5} />
        <rect x={96} y={SOL - 38} width={22} height={34} fill={allume ? "#ffe3a0" : teinte("#a9d4ef")} stroke={teinte("#5a6068")} strokeWidth={1.5} />
      </g>

      {montres.map((v, i) => {
        const x0 = xVillages + i * VILLAGE;
        const choisi = villeActive === v.cle;
        const al = graine(`village-${v.cle}`);
        const maisons = [];
        // Deux rangées de maisons : derrière, plus petites ; devant
        for (let k = 0; k < v.maisons; k++) {
          const arriere = k % 2 === 1;
          const dx = (Math.floor(k / 2) * 36) + (arriere ? 18 : 0) + 4;
          maisons.push({ x: x0 + dx, sol: arriere ? SOL - 18 : SOL - 4, echelle: arriere ? 1.05 : 1.3, k });
        }
        maisons.sort((a, b) => a.sol - b.sol);
        const libelle = v.ville.length > 16 ? `${v.ville.slice(0, 15)}…` : v.ville;
        return (
          <g
            key={v.cle} className="vehicule-atelier" role="button" tabIndex={0} aria-pressed={choisi}
            aria-label={`${v.ville} : ${v.nb} client${v.nb > 1 ? "s" : ""}`}
            onClick={() => onChoisir?.(v.cle)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onChoisir?.(v.cle); } }}
          >
            <title>{`${v.ville} : ${v.nb} client${v.nb > 1 ? "s" : ""}`}</title>
            <rect x={x0 - 2} y={SOL - 100} width={VILLAGE - 8} height={130} rx={10} fill="#fff" opacity={choisi ? 0.22 : 0} />
            {maisons.map((m) => <Maison key={m.k} x={m.x} sol={m.sol} alea={al} teinte={teinte} allume={allume} neige={neige} hiver={hiver} echelle={m.echelle} />)}
            {/* Panneau de la ville */}
            <line x1={x0 + 4} y1={SOL - 4} x2={x0 + 4} y2={SOL - 72} stroke={teinte("#4a4f57")} strokeWidth={1.8} />
            <rect x={x0 + 4} y={SOL - 92} width={104} height={22} rx={4} fill={choisi ? "var(--marque, #2f6fbf)" : teinte("#2f7d4f")} stroke="#fff" strokeWidth={1.2} />
            <text x={x0 + 10} y={SOL - 82.5} fontSize={8.5} fontWeight={800} fill="#fff">{libelle}</text>
            <text x={x0 + 10} y={SOL - 73.5} fontSize={7.5} fill="#fff" opacity={0.9}>{v.nb} client{v.nb > 1 ? "s" : ""}</text>
          </g>
        );
      })}
      {reste > 0 && <text x={W - 14} y={SOL - 20} textAnchor="end" fontSize={11} fontWeight={800} fill="#fff">+{reste} ville{reste > 1 ? "s" : ""}</text>}
    </svg>
  );
}

export default function VillagesClients({ villages, visuel, nomEntreprise, villeActive, onChoisir }) {
  return (
    <div style={{ padding: "0 8px" }}>
      <Scene villages={villages} visuel={visuel} nomEntreprise={nomEntreprise} villeActive={villeActive} onChoisir={onChoisir} className="scene-large" max={5} />
      <Scene villages={villages} visuel={visuel} nomEntreprise={nomEntreprise} villeActive={villeActive} onChoisir={onChoisir} className="scene-etroite" max={3} />
    </div>
  );
}
