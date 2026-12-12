// Bandeau d'en-tête des écrans de l'Immobilier et de la Copropriété : la
// couleur de la marque du module en ciel de fin de journée, avec une
// silhouette d'immeubles aux fenêtres allumées (au lieu du dégradé brun et de
// l'icône en filigrane de BandeauSection, commun aux autres sections).
//   variante « immobilier » : violet, plex à corniche
//   variante « copropriete » : bleu, tours en copropriété à balcons vitrés
//   variante « ferme » : vert et blé, grange, silo et vaches au pâturage
//   variante « garage » : orange, atelier à portes de garage, auto et pneus
//   variante « premium » : or, atelier et VR (motorisé, roulotte)
//   variante « kontrolshop » : acier et orange du logo métal, le centre de
//     kontrol coiffé de son cadran, relié aux domaines qu'il gère

const SILHOUETTE = [
  // [x, largeur, hauteur, corniche]
  [0, 46, 58, true], [50, 38, 74, true], [92, 52, 50, true], [148, 34, 88, false], [186, 48, 64, true], [238, 40, 80, true], [282, 50, 56, true],
];
// Fenêtres allumées : [immeuble, colonne, rangée]
const ALLUMEES = [[0, 0, 0], [0, 1, 1], [1, 0, 2], [1, 1, 0], [2, 1, 0], [3, 0, 3], [3, 0, 1], [4, 1, 1], [4, 0, 2], [5, 1, 0], [5, 0, 3], [6, 0, 1], [6, 1, 0]];

// Tours en copropriété : [x, largeur, hauteur]
const TOURS = [[4, 52, 70], [62, 44, 92], [112, 60, 58], [178, 46, 84], [230, 56, 66], [292, 40, 78]];

export const FONDS = {
  immobilier: "linear-gradient(118deg, #22195a 0%, #4f3398 38%, #9a4a9c 70%, #ec8a5c 100%)",
  copropriete: "linear-gradient(118deg, #0d2350 0%, #1d4d98 40%, #2b86c4 72%, #5cc4c4 100%)",
  ferme: "linear-gradient(118deg, #10301a 0%, #2a5e2c 38%, #5f9a3e 70%, #e0b04f 100%)",
  garage: "linear-gradient(118deg, #241206 0%, #6a2c0f 38%, #c55a26 70%, #f2a64a 100%)",
  premium: "linear-gradient(118deg, #15110a 0%, #3b2e14 38%, #866622 70%, #d8b158 100%)",
  kontrolshop: "linear-gradient(118deg, #0b0f15 0%, #232b36 38%, #4d5866 68%, #e0641f 100%)",
};

function SilhouettePlex() {
  return (
    <>
      <circle cx="300" cy="22" r="11" fill="#ffe2b0" opacity="0.85" />
      {SILHOUETTE.map(([x, l, h, corniche]) => (
        <g key={x}>
          <rect x={x} y={100 - h} width={l} height={h} fill="#1a1240" opacity="0.6" />
          {corniche && <rect x={x - 2} y={100 - h - 3} width={l + 4} height={4} fill="#1a1240" opacity="0.6" />}
        </g>
      ))}
      {ALLUMEES.map(([i, c, r]) => {
        const [x, , h] = SILHOUETTE[i];
        return <rect key={`${i}-${c}-${r}`} x={x + 8 + c * 16} y={100 - h + 9 + r * 17} width={8} height={10} rx={1} fill="#ffd36b" opacity="0.9" />;
      })}
    </>
  );
}

function SilhouetteTours() {
  return (
    <>
      <circle cx="44" cy="20" r="10" fill="#fff4cf" opacity="0.8" />
      {TOURS.map(([x, l, h], i) => (
        <g key={x}>
          <rect x={x} y={100 - h} width={l} height={h} fill="#0b1a3d" opacity="0.55" />
          {/* Balcons vitrés et fenêtres allumées, un étage sur deux */}
          {Array.from({ length: Math.floor((h - 10) / 12) }, (_, e) => (
            <g key={e}>
              <rect x={x + 3} y={100 - h + 8 + e * 12} width={l - 6} height={2} fill="#bfe6ff" opacity="0.35" />
              {(e + i) % 2 === 0 && <rect x={x + 6 + ((e * 7 + i * 5) % Math.max(6, l - 18))} y={100 - h + 2 + e * 12} width={7} height={6} rx={1} fill="#ffd36b" opacity="0.9" />}
            </g>
          ))}
        </g>
      ))}
    </>
  );
}

// Grange à comble brisé, silo, clôture et quelques vaches
function SilhouetteFerme() {
  const ombre = "#0c2210";
  const vache = (x, y, e, sens = 1) => (
    <g key={x} transform={`translate(${x} ${y}) scale(${sens * e} ${e})`} fill={ombre} opacity="0.62">
      <rect x={-19} y={-26} width={38} height={17} rx={8.5} />
      {[-14, -9, 8, 13].map((px) => <rect key={px} x={px} y={-11} width={3.6} height={11} />)}
      <rect x={16} y={-33} width={13} height={10.5} rx={4.2} />
    </g>
  );
  return (
    <>
      <circle cx="290" cy="22" r="11" fill="#fff1c4" opacity="0.85" />
      <g fill={ombre} opacity="0.62">
        <rect x="150" y="56" width="70" height="44" />
        <polygon points="146,57 158,38 185,29 212,38 224,57" />
        <rect x="226" y="34" width="16" height="66" />
        <path d="M226 34 a8 7 0 0 1 16 0 z" />
      </g>
      <rect x="177" y="72" width="16" height="12" fill="#ffd36b" opacity="0.85" />
      {vache(60, 98, 0.62)}
      {vache(100, 96, 0.5, -1)}
      {vache(272, 99, 0.6, -1)}
      {vache(310, 97, 0.46)}
      <g stroke={ombre} strokeWidth="1.6" opacity="0.55">
        <line x1="0" y1="90" x2="140" y2="90" />
        {[6, 30, 54, 78, 102, 126].map((x) => <line key={x} x1={x} y1="86" x2={x} y2="100" />)}
      </g>
    </>
  );
}

// Atelier à portes de garage, avec une auto (ou des VR) et des pneus empilés
function SilhouetteAtelier({ vr }) {
  const ombre = "#1c0d04";
  return (
    <>
      <circle cx="300" cy="20" r="10" fill="#fff0cf" opacity="0.85" />
      <g fill={ombre} opacity="0.58">
        <rect x="118" y="42" width="150" height="58" />
        <rect x="114" y="38" width="158" height="6" />
      </g>
      <rect x="128" y="47" width="130" height="9" rx="2" fill="#ffd36b" opacity="0.75" />
      {[132, 176, 220].map((x) => (
        <g key={x}>
          <rect x={x} y="62" width="36" height="38" fill="#0e0602" opacity="0.5" />
          <rect x={x + 3} y="66" width="30" height="30" fill="#ffd36b" opacity="0.3" />
        </g>
      ))}
      <g fill={ombre} opacity="0.62">
        {vr ? (
          <>
            <rect x="12" y="62" width="72" height="32" rx="4" />
            <rect x="70" y="62" width="20" height="12" rx="3" />
            <path d="M84 74 H92 Q98 76 98 84 V94 H84 Z" />
            <circle cx="30" cy="96" r="5.5" /><circle cx="78" cy="96" r="5.5" />
            <rect x="278" y="66" width="50" height="28" rx="7" />
            <circle cx="300" cy="96" r="5" />
          </>
        ) : (
          <>
            <path d="M30 84 L38 72 H62 L70 84 Z" />
            <rect x="20" y="82" width="62" height="12" rx="4" />
            <circle cx="36" cy="95" r="5.5" /><circle cx="68" cy="95" r="5.5" />
            {[0, 1, 2, 3].map((i) => <rect key={i} x="284" y={94 - i * 7} width="22" height="6.4" rx="3.2" />)}
          </>
        )}
      </g>
    </>
  );
}

// Centre de kontrol (kontrolshop lui-même) : la tour vitrée coiffée du
// cadran de la marque — arc aux couleurs des secteurs, aiguille orange —,
// reliée par des flux pointillés au garage, à la ferme, au plex et à la tour
// de copropriété qu'elle gère. Couleurs des secteurs en dur : celles de
// lib/marque.js (SECTEURS), ce fichier restant sans dépendance.
const COULEURS_CADRAN = ["#457a3c", "#e07338", "#b8902f", "#7c4dbd", "#2f6db5"];
const CADRAN_K = { x: 214, y: 22, r: 14 };
const pointCadran = (deg, r = CADRAN_K.r) => [CADRAN_K.x + r * Math.sin((deg * Math.PI) / 180), CADRAN_K.y - r * Math.cos((deg * Math.PI) / 180)];
// Domaines reliés : [x du haut, y du haut, couleur du flux]
const DOMAINES_K = [[76, 64, "#457a3c"], [136, 70, "#e07338"], [266, 56, "#7c4dbd"], [306, 40, "#2f6db5"]];

function SilhouetteKontrol() {
  const ombre = "#070a10";
  const pas = 240 / COULEURS_CADRAN.length;
  return (
    <>
      {/* Flux du cadran vers chaque domaine */}
      {DOMAINES_K.map(([x, y, couleur]) => {
        const cx = (CADRAN_K.x + x) / 2;
        const cy = Math.min(CADRAN_K.y, y) - 14;
        return <path key={x} d={`M${CADRAN_K.x} ${CADRAN_K.y} Q${cx} ${cy} ${x} ${y}`} fill="none" stroke={couleur} strokeWidth="1.6" strokeDasharray="2 4" strokeLinecap="round" opacity="0.8" />;
      })}
      <g fill={ombre} opacity="0.6">
        {/* Ferme : grange à comble brisé et silo */}
        <path d="M58 100 V80 L64 70 L76 64 L88 70 L94 80 V100 Z" />
        <rect x="98" y="66" width="10" height="34" />
        {/* Garage : atelier à deux portes */}
        <rect x="116" y="70" width="44" height="30" />
        {/* Tour du centre de kontrol, couronnée */}
        <rect x="194" y="40" width="40" height="60" />
        <rect x="190" y="36" width="48" height="5" />
        <rect x="211" y="32" width="6" height="5" />
        {/* Plex et tour de copropriété */}
        <rect x="250" y="56" width="32" height="44" />
        <rect x="248" y="53" width="36" height="4" />
        <rect x="292" y="40" width="28" height="60" />
      </g>
      {/* Portes du garage, fenêtres allumées */}
      {[121, 139].map((x) => <rect key={x} x={x} y="80" width="15" height="20" fill="#ffd36b" opacity="0.32" />)}
      <rect x="70" y="76" width="12" height="9" fill="#ffd36b" opacity="0.8" />
      {[[200, 48], [222, 48], [211, 58], [200, 68], [222, 78], [211, 88]].map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="7" height="6" rx="1" fill="#ffd36b" opacity="0.9" />)}
      {[[256, 64], [270, 76], [256, 86]].map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="7" height="8" rx="1" fill="#ffd36b" opacity="0.85" />)}
      {[[298, 48], [308, 62], [298, 76], [308, 88]].map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="6" height="5" rx="1" fill="#ffd36b" opacity="0.85" />)}
      {/* Cadran : arc des secteurs et aiguille « sous kontrol » */}
      <circle cx={CADRAN_K.x} cy={CADRAN_K.y} r={CADRAN_K.r + 4} fill={ombre} opacity="0.55" />
      {COULEURS_CADRAN.map((couleur, i) => {
        const [x1, y1] = pointCadran(-120 + i * pas + 2);
        const [x2, y2] = pointCadran(-120 + (i + 1) * pas - 2);
        return <path key={couleur} d={`M${x1.toFixed(1)} ${y1.toFixed(1)} A${CADRAN_K.r} ${CADRAN_K.r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`} fill="none" stroke={couleur} strokeWidth="3" strokeLinecap="round" />;
      })}
      {(() => {
        const [x, y] = pointCadran(58, CADRAN_K.r - 3);
        return <line x1={CADRAN_K.x} y1={CADRAN_K.y} x2={x.toFixed(1)} y2={y.toFixed(1)} stroke="#ff8a3d" strokeWidth="2.6" strokeLinecap="round" />;
      })()}
      <circle cx={CADRAN_K.x} cy={CADRAN_K.y} r="2.6" fill="#ff8a3d" />
    </>
  );
}

// Silhouette d'une variante seule (viewBox 0 0 332 100) — aussi dans la
// carte de l'entreprise en tête du menu (CarteEntreprise.js)
export function SilhouetteSecteur({ variante }) {
  if (variante === "copropriete") return <SilhouetteTours />;
  if (variante === "ferme") return <SilhouetteFerme />;
  if (variante === "garage") return <SilhouetteAtelier />;
  if (variante === "premium") return <SilhouetteAtelier vr />;
  if (variante === "kontrolshop") return <SilhouetteKontrol />;
  return <SilhouettePlex />;
}

export default function BandeauBatiments({ icone, titre, sousTitre, children, variante = "immobilier" }) {
  return (
    <div style={{
      position: "relative", overflow: "hidden", borderRadius: 16, padding: "22px 20px", marginBottom: 16,
      background: FONDS[variante] || FONDS.immobilier, border: "1px solid var(--border)",
    }}>
      <svg viewBox="0 0 332 100" preserveAspectRatio="xMaxYMax meet" aria-hidden="true" style={{ position: "absolute", right: 0, bottom: 0, height: "100%", width: "min(60%, 340px)" }}>
        {/* Côté gauche estompé : le texte qui passe devant reste lisible */}
        <defs>
          <linearGradient id={`fondu-${variante}`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0.1" />
            <stop offset="0.45" stopColor="#fff" stopOpacity="1" />
          </linearGradient>
          <mask id={`masque-${variante}`}><rect x="0" y="0" width="332" height="100" fill={`url(#fondu-${variante})`} /></mask>
        </defs>
        <g mask={`url(#masque-${variante})`}>
          <SilhouetteSecteur variante={variante} />
        </g>
      </svg>
      <div style={{ position: "relative" }}>
        <h1 style={{ fontSize: 21, margin: 0, color: "#fff", textShadow: "0 1px 8px rgba(20,10,50,0.35)" }}>{icone} {titre}</h1>
        {sousTitre && <p style={{ color: "rgba(255,255,255,0.88)", fontSize: 13, margin: "4px 0 0", maxWidth: 500 }}>{sousTitre}</p>}
        {children}
      </div>
    </div>
  );
}
