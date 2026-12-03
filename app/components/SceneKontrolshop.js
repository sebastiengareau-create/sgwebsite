"use client";

// Scène de connexion de l'installation kontrolshop elle-même (profil
// marqueGenerique) : le logiciel qui gère plusieurs domaines. Au centre, le
// centre de kontrol — immeuble vitré à l'enseigne kontrolshop, coiffé du
// cadran à aiguille de la marque, son arc fait des couleurs des secteurs —,
// relié par des flux lumineux à chaque domaine qu'il gère, dessiné dans sa
// couleur (lib/marque.js, SECTEURS) avec son étiquette : la ferme, le
// garage, le VR, le plex de l'Immobilier, la tour de la Copropriété et la
// boutique. Le ciel (CielIllustre, posé par la page) suit le moment de la
// journée au Québec : fenêtres allumées le soir, neige l'hiver. Décoratif,
// sans lien ; tout est dessiné ici.

import { graine } from "@/lib/immobilierVisuel";
import { SECTEURS } from "@/lib/marque";
import { cielDe, melanger, assombrir, eclaircir, Arbre, Lampadaire, NEIGE } from "./RueIllustree";

const L = 1000;
const SOL = 200;
const H = 236;
const CADRAN = { x: 500, y: 54, r: 30 };

// Point à `deg` degrés (sens horaire depuis le haut) d'un cercle
const polaire = (cx, cy, r, deg) => [cx + r * Math.sin((deg * Math.PI) / 180), cy - r * Math.cos((deg * Math.PI) / 180)];
function arc(cx, cy, r, de, a) {
  const [x1, y1] = polaire(cx, cy, r, de);
  const [x2, y2] = polaire(cx, cy, r, a);
  return `M${x1.toFixed(1)} ${y1.toFixed(1)} A${r} ${r} 0 ${a - de > 180 ? 1 : 0} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

// Les domaines : centre, haut du bâtiment (pour l'étiquette) et secteur
const DOMAINES = [
  { cle: "ferme", x: 82, haut: SOL - 84 },
  { cle: "garage", x: 212, haut: SOL - 62 },
  { cle: "premium", x: 334, haut: SOL - 50 },
  { cle: "immobilier", x: 670, haut: SOL - 98 },
  { cle: "copropriete", x: 790, haut: SOL - 140 },
  { cle: "boutique", x: 916, haut: SOL - 62 },
];

export default function SceneKontrolshop({ moment, saison, hauteurMax = 260, hauteurMin = 120, cle = "a" }) {
  const ciel = cielDe(moment, saison);
  const alea = graine(`kontrolshop-${cle}`);
  const hiver = saison === "hiver";
  const neige = NEIGE[ciel.moment];
  const nuit = ciel.halo >= 0.5;
  const teinte = (c, f = 1) => melanger(c, ciel.ombre[0], ciel.ombre[1] * f);
  // Fenêtre : allumée le soir et la nuit, reflet du ciel le jour
  const vitre = (i = 0) => (nuit ? (i % 4 === 3 ? "#3a3858" : "#ffd36b") : teinte(i % 3 === 1 ? "#bcd8ef" : "#a3c4e2"));
  const c = (k) => SECTEURS[k].couleur;
  const id = (n) => `ks-${n}-${cle}`;
  const sol = hiver ? neige : ciel.sol;

  // Collines et ville lointaines
  const loin = [];
  for (let x = -2400; x < L + 2400;) {
    const l = 50 + alea() * 80;
    const h = 18 + alea() * 46;
    loin.push(<rect key={x} x={x} y={SOL - h} width={l} height={h} fill={ciel.loin} opacity={0.55} />);
    x += l + 10 + alea() * 40;
  }

  // Cadran de la marque : l'arc des secteurs, l'aiguille « sous kontrol »
  const secteurs = ["ferme", "garage", "premium", "immobilier", "copropriete"];
  const pas = 240 / secteurs.length;

  return (
    <svg viewBox={`0 0 ${L} ${H}`} preserveAspectRatio="xMidYMax meet" role="img" aria-label="kontrolshop : un seul logiciel pour tous tes domaines"
      style={{ display: "block", width: "100%", aspectRatio: `${L} / ${H}`, maxHeight: hauteurMax, minHeight: hauteurMin, overflow: "visible" }}
    >
      <defs>
        <linearGradient id={id("verre")} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={teinte("#36506f")} />
          <stop offset="1" stopColor={teinte("#1a263a")} />
        </linearGradient>
        <filter id={id("halo")} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.5" /></filter>
        <style>{`
          .flux-ks { stroke-dasharray: 2 8; animation: flux-ks 1.8s linear infinite; }
          @keyframes flux-ks { to { stroke-dashoffset: -20; } }
          @media (prefers-reduced-motion: reduce) { .flux-ks { animation: none; } }
        `}</style>
      </defs>

      {/* Décor : ville lointaine, sol, allée */}
      <g>{loin}</g>
      <rect x={-2400} y={SOL} width={L + 4800} height={H - SOL + 60} fill={sol} />
      <rect x={-2400} y={SOL + 14} width={L + 4800} height={H - SOL + 60} fill={hiver ? assombrir(neige, 0.08) : ciel.rue} />
      {[-180, -60, 60, 180, 300, 420, 540, 660, 780, 900, 1020, 1140].map((x) => (
        <rect key={x} x={x} y={SOL + 24} width={40} height={3} rx={1.5} fill={hiver ? "#c9d2de" : "#e8e3d4"} opacity={0.55} />
      ))}

      {/* Flux du centre de kontrol vers chaque domaine */}
      {DOMAINES.map((d) => {
        const [x0, y0] = [CADRAN.x, CADRAN.y];
        const y1 = d.haut - 24;
        const cx = (x0 + d.x) / 2;
        const cy = Math.min(y0, y1) - 34;
        const chemin = `M${x0} ${y0} Q${cx} ${cy} ${d.x} ${y1}`;
        return (
          <g key={d.cle}>
            <path d={chemin} fill="none" stroke={c(d.cle)} strokeWidth={5} opacity={nuit ? 0.35 : 0.18} filter={`url(#${id("halo")})`} />
            <path d={chemin} fill="none" stroke={eclaircir(c(d.cle), 0.35)} strokeWidth={2.2} strokeLinecap="round" className="flux-ks" />
          </g>
        );
      })}

      {/* Arbres et lampadaires */}
      {/* Appelés comme fonctions, chacun avec sa graine : le dessin reste le
          même au serveur et au navigateur */}
      {[140, 402, 846].map((x) => <g key={x}>{Arbre({ x, sol: SOL, saison, alea: graine(`ks-arbre-${x}`), neige })}</g>)}
      <Lampadaire x={600} sol={SOL} ciel={ciel} />

      {/* La ferme : silo et grange rouge à comble brisé */}
      <g>
        <rect x={18} y={SOL - 82} width={24} height={82} fill={teinte("#c9cdd2")} />
        <path d={`M18 ${SOL - 82} Q30 ${SOL - 98} 42 ${SOL - 82} Z`} fill={teinte("#9aa3ad")} />
        {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={18} y={SOL - 70 + i * 15} width={24} height={1.5} fill="#000" opacity={0.12} />)}
        <path d={`M48 ${SOL} V${SOL - 46} L56 ${SOL - 68} L82 ${SOL - 84} L108 ${SOL - 68} L116 ${SOL - 46} V${SOL} Z`} fill={teinte("#b8432f")} />
        <path d={`M46 ${SOL - 46} L56 ${SOL - 70} L82 ${SOL - 86} L108 ${SOL - 70} L118 ${SOL - 46}`} fill="none" stroke={hiver ? neige : teinte("#f2ece0")} strokeWidth={hiver ? 4 : 2.5} />
        <rect x={68} y={SOL - 34} width={28} height={34} fill={teinte("#8a2f22")} stroke={teinte("#f2ece0")} strokeWidth={2} />
        <path d={`M68 ${SOL - 34} L96 ${SOL} M96 ${SOL - 34} L68 ${SOL}`} stroke={teinte("#f2ece0")} strokeWidth={2} />
        <rect x={76} y={SOL - 62} width={12} height={12} fill={vitre(1)} stroke={teinte("#f2ece0")} strokeWidth={1.5} />
      </g>

      {/* Le garage : portes de garage, bande à la couleur du secteur */}
      <g>
        <rect x={160} y={SOL - 58} width={110} height={58} fill={teinte("#c9ced5")} />
        <rect x={156} y={SOL - 62} width={118} height={8} fill={teinte(c("garage"))} />
        {hiver && <rect x={156} y={SOL - 65} width={118} height={4} rx={2} fill={neige} />}
        {[0, 1].map((i) => (
          <g key={i}>
            <rect x={168 + i * 44} y={SOL - 42} width={38} height={42} fill={teinte(i ? "#e9ecef" : "#3a3f47")} />
            {/* Une auto vue de face, sur le pont */}
            {!i && (
              <g>
                <path d={`M177 ${SOL - 17} L180 ${SOL - 27} H196 L199 ${SOL - 17} Z`} fill={teinte("#a83224")} />
                <path d={`M181 ${SOL - 18} L183 ${SOL - 25} H193 L195 ${SOL - 18} Z`} fill={teinte(nuit ? "#5d7a99" : "#9cc0e0")} />
                <rect x={173} y={SOL - 18} width={30} height={11} rx={3} fill={teinte("#c0392b")} />
                <circle cx={178} cy={SOL - 13} r={2} fill="#fff3c4" /><circle cx={198} cy={SOL - 13} r={2} fill="#fff3c4" />
                <rect x={175} y={SOL - 7} width={5} height={5} rx={1} fill="#23272d" /><rect x={196} y={SOL - 7} width={5} height={5} rx={1} fill="#23272d" />
              </g>
            )}
            {i === 1 && [1, 2, 3, 4].map((r) => <rect key={r} x={212} y={SOL - 42 + r * 8.4} width={38} height={1} fill="#000" opacity={0.15} />)}
          </g>
        ))}
        <rect x={254} y={SOL - 40} width={12} height={16} fill={vitre(2)} />
      </g>

      {/* Le VR : motorisé à bande dorée */}
      <g>
        <path d={`M284 ${SOL - 10} V${SOL - 48} Q284 ${SOL - 52} 288 ${SOL - 52} H356 Q368 ${SOL - 52} 370 ${SOL - 40} L384 ${SOL - 26} V${SOL - 10} Z`} fill={teinte("#f4f2ec")} />
        <path d={`M356 ${SOL - 52} Q368 ${SOL - 52} 370 ${SOL - 40} L362 ${SOL - 40} Z`} fill={teinte("#e0ddd4")} />
        <rect x={284} y={SOL - 28} width={100} height={5} fill={teinte(c("premium"))} />
        <rect x={284} y={SOL - 22} width={100} height={2} fill={teinte(assombrir(c("premium"), 0.3))} />
        <path d={`M368 ${SOL - 38} L382 ${SOL - 27} H368 Z`} fill={teinte("#7fa6c9")} />
        <rect x={294} y={SOL - 44} width={16} height={10} rx={1.5} fill={vitre(0)} />
        <rect x={318} y={SOL - 44} width={22} height={10} rx={1.5} fill={vitre(2)} />
        <rect x={346} y={SOL - 40} width={10} height={28} rx={1} fill={teinte("#d8d4c8")} />
        {[302, 364].map((x) => (
          <g key={x}><circle cx={x} cy={SOL - 9} r={9} fill="#23272d" /><circle cx={x} cy={SOL - 9} r={3.5} fill="#9aa3ad" /></g>
        ))}
        {hiver && <rect x={286} y={SOL - 55} width={70} height={4} rx={2} fill={neige} />}
      </g>

      {/* Le centre de kontrol */}
      <g>
        {/* Mât et cadran */}
        <rect x={496} y={CADRAN.y + CADRAN.r - 2} width={8} height={90 - (CADRAN.y + CADRAN.r) + 4} fill={teinte("#2c3e57")} />
        <circle cx={CADRAN.x} cy={CADRAN.y} r={CADRAN.r + 10} fill="#fff" opacity={nuit ? 0.22 : 0.12} filter={`url(#${id("halo")})`} />
        <circle cx={CADRAN.x} cy={CADRAN.y} r={CADRAN.r} fill={eclaircir(teinte("#eef1f5"), nuit ? 0.1 : 0)} stroke={teinte("#2c3e57")} strokeWidth={4} />
        {secteurs.map((k, i) => (
          <path key={k} d={arc(CADRAN.x, CADRAN.y, CADRAN.r - 8, -120 + i * pas + 2, -120 + (i + 1) * pas - 2)} fill="none" stroke={c(k)} strokeWidth={6} />
        ))}
        {Array.from({ length: 9 }, (_, i) => {
          const [x1, y1] = polaire(CADRAN.x, CADRAN.y, CADRAN.r - 14, -120 + i * 30);
          const [x2, y2] = polaire(CADRAN.x, CADRAN.y, CADRAN.r - 18, -120 + i * 30);
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#2c3e57" strokeWidth={1.4} />;
        })}
        {(() => {
          const [x, y] = polaire(CADRAN.x, CADRAN.y, CADRAN.r - 9, 48);
          return <line x1={CADRAN.x} y1={CADRAN.y} x2={x} y2={y} stroke="#1b2638" strokeWidth={3} strokeLinecap="round" />;
        })()}
        <circle cx={CADRAN.x} cy={CADRAN.y} r={4} fill="#1b2638" />

        {/* L'immeuble vitré */}
        <rect x={424} y={90} width={152} height={SOL - 90} fill={`url(#${id("verre")})`} />
        {/* Bande des couleurs des secteurs */}
        {secteurs.concat("boutique").map((k, i) => <rect key={k} x={424 + i * (152 / 6)} y={90} width={152 / 6 + 0.5} height={5} fill={teinte(c(k))} />)}
        {hiver && <rect x={420} y={85} width={160} height={5} rx={2.5} fill={neige} />}
        <rect x={436} y={102} width={128} height={20} rx={3} fill="#0f1726" opacity={0.75} />
        <text x={500} y={116.5} textAnchor="middle" fill="#ffffff" fontSize={13.5} fontWeight={700} letterSpacing="0.06em" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif">kontrolshop</text>
        {[0, 1, 2].map((r) => Array.from({ length: 6 }, (_, k) => (
          <rect key={`${r}-${k}`} x={434 + k * 22.5} y={130 + r * 16} width={16} height={10} rx={1} fill={vitre(r * 6 + k + (r === 1 ? 2 : 0))} opacity={nuit ? 0.95 : 0.8} />
        )))}
        {/* Entrée vitrée */}
        <rect x={482} y={SOL - 26} width={36} height={26} fill={teinte(nuit ? "#ffe3a0" : "#9cc0e0")} opacity={0.9} />
        <rect x={499} y={SOL - 26} width={2} height={26} fill={teinte("#2c3e57")} />
        <rect x={476} y={SOL - 30} width={48} height={4} fill={teinte("#2c3e57")} />
      </g>

      {/* Le plex de l'Immobilier : brique, corniche, balcons */}
      <g>
        <rect x={628} y={SOL - 92} width={84} height={92} fill={teinte("#b4533c")} />
        <rect x={624} y={SOL - 98} width={92} height={8} fill={teinte(assombrir("#b4533c", 0.35))} />
        {hiver && <rect x={624} y={SOL - 101} width={92} height={4} rx={2} fill={neige} />}
        {[0, 1, 2].map((e) => (
          <g key={e}>
            {[0, 1].map((k) => <rect key={k} x={640 + k * 40} y={SOL - 82 + e * 28} width={20} height={16} fill={vitre(e * 2 + k)} />)}
            {e < 2 && <rect x={632} y={SOL - 62 + e * 28} width={76} height={3} fill={teinte(c("immobilier"))} />}
          </g>
        ))}
        <path d={`M712 ${SOL} L712 ${SOL - 40} M700 ${SOL} L712 ${SOL - 12} M700 ${SOL - 12} L712 ${SOL - 28}`} stroke={teinte("#2c2838")} strokeWidth={2} />
      </g>

      {/* La tour de la Copropriété : balcons vitrés */}
      <g>
        <rect x={758} y={SOL - 140} width={64} height={140} fill={teinte("#d7d2c9")} />
        <rect x={754} y={SOL - 144} width={72} height={6} fill={teinte(c("copropriete"))} />
        {hiver && <rect x={754} y={SOL - 147} width={72} height={4} rx={2} fill={neige} />}
        {Array.from({ length: 8 }, (_, e) => (
          <g key={e}>
            {[0, 1].map((k) => <rect key={k} x={766 + k * 26} y={SOL - 132 + e * 16} width={22} height={9} fill={vitre(e + k * 3)} />)}
            <rect x={760} y={SOL - 122 + e * 16} width={60} height={2.4} fill="#bfe6ff" opacity={0.6} />
          </g>
        ))}
      </g>

      {/* La boutique : auvent rayé à la couleur du secteur, vitrine */}
      <g>
        <rect x={872} y={SOL - 58} width={88} height={58} fill={teinte("#e4ddd0")} />
        <rect x={868} y={SOL - 62} width={96} height={6} fill={teinte(assombrir("#e4ddd0", 0.3))} />
        {hiver && <rect x={868} y={SOL - 65} width={96} height={4} rx={2} fill={neige} />}
        {Array.from({ length: 6 }, (_, i) => (
          <path key={i} d={`M${872 + i * 14.67} ${SOL - 50} h14.67 l-1 12 a6.3 6.3 0 0 1 -12.67 0 Z`} fill={teinte(i % 2 ? "#ffffff" : c("boutique"))} />
        ))}
        <rect x={878} y={SOL - 34} width={46} height={28} fill={vitre(1)} />
        <rect x={930} y={SOL - 34} width={22} height={34} fill={teinte(assombrir(c("boutique"), 0.25))} />
      </g>

      {/* Étiquette de chaque domaine, là où arrive son flux */}
      {DOMAINES.map((d) => {
        const texte = SECTEURS[d.cle].libelle.toUpperCase();
        const l = texte.length * 6.6 + 16;
        const y = d.haut - 24;
        return (
          <g key={d.cle}>
            <rect x={d.x - l / 2} y={y} width={l} height={15} rx={7.5} fill={c(d.cle)} stroke="#ffffff" strokeWidth={1.4} />
            <text x={d.x} y={y + 10.8} textAnchor="middle" fill="#ffffff" fontSize={9.5} fontWeight={700} letterSpacing="0.06em" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif">{texte}</text>
            <line x1={d.x} y1={y + 15} x2={d.x} y2={d.haut - 4} stroke={c(d.cle)} strokeWidth={1.6} opacity={0.8} />
            <circle cx={d.x} cy={y} r={3} fill="#ffffff" stroke={c(d.cle)} strokeWidth={1.5} />
          </g>
        );
      })}
    </svg>
  );
}
