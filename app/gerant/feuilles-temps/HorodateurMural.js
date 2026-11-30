"use client";

// En-tête des Feuilles de temps : l'horodateur mural sous le ciel du moment
// — l'horloge à pointer (l'heure du chargement) et, à côté, le râtelier des
// cartes de pointage, une par employé de la période (cartesPointage,
// lib/quartsVisuel.js) : bande de la couleur de son rôle, prénom, heures
// payées et jauge vers les heures normales (orange au-delà), étiquette rouge
// des anomalies, point vert s'il est au travail. La plaque du râtelier dit
// où en est la période (en cours, à approuver, approuvée 🔒). Un clic sur une
// carte ouvre la feuille de l'employé. 8 cartes au bureau, 4 au téléphone.

import { cielDe, melanger, NEIGE, Arbre } from "../../components/RueIllustree";
import { graine } from "@/lib/immobilierVisuel";
import { couleurRole } from "@/lib/equipeVisuel";

const L = 58; // largeur d'une carte
const PAS = 68;
const H_CARTE = 88;

const chiffre = (n) => (Number(n) || 0).toLocaleString("fr-CA", { maximumFractionDigits: 1 });

function Carte({ c, x, y }) {
  const couleur = couleurRole(c.role);
  const largeurJauge = L - 12;
  const normal = Math.min(1, c.ratio);
  const surplus = Math.max(0, c.ratio - 1) / 0.25; // jusqu'à 125 %
  return (
    <g>
      <rect x={x + 1.5} y={y + 2} width={L} height={H_CARTE} rx={3} fill="rgba(0,0,0,0.18)" />
      <rect x={x} y={y} width={L} height={H_CARTE} rx={3} fill="#fffdf6" stroke="#d8d1bf" strokeWidth={0.8} />
      <rect x={x} y={y} width={L} height={11} rx={3} fill={couleur} />
      {[30, 36].map((ly) => <line key={ly} x1={x + 4} y1={y + ly + 30} x2={x + L - 4} y2={y + ly + 30} stroke="#ece5d4" strokeWidth={0.6} />)}
      <text x={x + L / 2} y={y + 23} textAnchor="middle" fontSize={8.5} fontWeight={800} fill="#2b2f36">{c.prenom.slice(0, 10)}</text>
      <text x={x + L / 2} y={y + 43} textAnchor="middle" fontSize={15} fontWeight={900} fill="#2b2f36">{chiffre(c.payees)}<tspan fontSize={8} fontWeight={700} fill="#5a6068"> h</tspan></text>
      <rect x={x + 6} y={y + 50} width={largeurJauge} height={5} rx={2.5} fill="#e7e1d2" />
      <rect x={x + 6} y={y + 50} width={largeurJauge * normal} height={5} rx={2.5} fill="#2f9e57" />
      {surplus > 0 && <rect x={x + 6 + largeurJauge * 0.8} y={y + 50} width={largeurJauge * 0.2 * Math.min(1, surplus)} height={5} rx={2.5} fill="#e07a1f" />}
      {c.sup > 0 && <text x={x + L / 2} y={y + 66} textAnchor="middle" fontSize={6.8} fontWeight={800} fill="#c9661a">+{chiffre(c.sup)} h supp.</text>}
      {c.enCours && (
        <g>
          <circle cx={x + 7} cy={y + 5.5} r={3.2} fill="#7ee2a0" stroke="#fff" strokeWidth={1}>
            <animate attributeName="opacity" values="1;0.35;1" dur="1.6s" repeatCount="indefinite" />
          </circle>
          <text x={x + L / 2} y={y + 80} textAnchor="middle" fontSize={6.5} fontWeight={800} fill="#2f9e57">AU TRAVAIL</text>
        </g>
      )}
      {c.anomalies > 0 && (
        <g>
          <circle cx={x + L - 4} cy={y + 2} r={7} fill={c.bloquantes > 0 ? "#d64545" : "#e0a526"} stroke="#fff" strokeWidth={1.3} />
          <text x={x + L - 4} y={y + 5.2} textAnchor="middle" fontSize={8.5} fontWeight={900} fill="#fff">{c.anomalies}</text>
        </g>
      )}
    </g>
  );
}

function Horloge({ x, y, heure, teinte }) {
  const [h, m] = String(heure || "00:00").split(":").map(Number);
  const cx = x + 39;
  const cy = y + 36;
  const angleM = (m / 60) * 360;
  const angleH = ((h % 12) / 12) * 360 + (m / 60) * 30;
  const aiguille = (angle, long) => ({ x2: cx + long * Math.sin((angle * Math.PI) / 180), y2: cy - long * Math.cos((angle * Math.PI) / 180) });
  return (
    <g>
      <title>{`Horodateur — ${heure}`}</title>
      <rect x={x} y={y} width={78} height={116} rx={9} fill={teinte("#4b5059")} />
      <rect x={x + 4} y={y + 4} width={70} height={108} rx={7} fill={teinte("#5f656e")} />
      <circle cx={cx} cy={cy} r={25} fill="#fffdf6" stroke={teinte("#2b2f36")} strokeWidth={2.5} />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return <line key={i} x1={cx + 20 * Math.sin(a)} y1={cy - 20 * Math.cos(a)} x2={cx + (i % 3 ? 22 : 23.5) * Math.sin(a)} y2={cy - (i % 3 ? 22 : 23.5) * Math.cos(a)} stroke="#2b2f36" strokeWidth={i % 3 ? 1 : 2} />;
      })}
      <line x1={cx} y1={cy} {...aiguille(angleH, 12)} stroke="#2b2f36" strokeWidth={2.6} strokeLinecap="round" />
      <line x1={cx} y1={cy} {...aiguille(angleM, 18)} stroke="#2b2f36" strokeWidth={1.6} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={2} style={{ fill: "var(--marque, #e07338)" }} />
      <rect x={x + 12} y={y + 68} width={54} height={13} rx={3} style={{ fill: "var(--marque, #e07338)" }} />
      <text x={cx} y={y + 77.5} textAnchor="middle" fontSize={7} fontWeight={900} fill="#fff" letterSpacing="0.1em">POINÇON</text>
      {/* la fente, une carte à moitié insérée */}
      <rect x={x + 24} y={y + 84} width={30} height={14} rx={1.5} fill="#fffdf6" stroke="#d8d1bf" strokeWidth={0.6} transform={`rotate(-4 ${cx} ${y + 92})`} />
      <rect x={x + 18} y={y + 95} width={42} height={5} rx={2} fill="#1f2328" />
      <text x={cx} y={y + 110} textAnchor="middle" fontSize={8.5} fontWeight={800} fill="#7ee2a0" fontFamily="ui-monospace, monospace">{heure}</text>
    </g>
  );
}

function Scene({ cartes, etat, heure, visuel, nomEntreprise, className, max, onEmploye }) {
  const ciel = cielDe(visuel.moment, visuel.saison);
  const neige = NEIGE[ciel.moment];
  const alea = graine("horodateur-mural");
  const teinte = (c) => melanger(c, ciel.ombre[0], ciel.ombre[1]);
  const montrees = cartes.slice(0, max);
  const reste = cartes.length - montrees.length;
  const largeurRatelier = Math.max(3, montrees.length) * PAS + 20 + (reste ? 30 : 0);
  const xRatelier = 136;
  const W = Math.max(xRatelier + largeurRatelier + 30, 420);
  const haut = 38;
  const yRatelier = haut + 30;
  const SOL = yRatelier + H_CARTE + 52;
  const H = SOL + 22;
  const allume = ciel.halo > 0;
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax meet" role="group" aria-label="L'horodateur et les cartes de pointage de la période"
      style={{ display: "block", width: "100%", aspectRatio: `${W} / ${H}`, maxHeight: 250, overflow: "visible" }}
    >
      <rect x={-2400} y={SOL - 2} width={W + 4800} height={H} fill={visuel.saison === "hiver" ? neige : teinte("#b9b4aa")} />
      {[-120, -40, W + 40, W + 120].map((x) => <Arbre key={x} x={x} sol={SOL - 2} saison={visuel.saison} alea={alea} neige={neige} />)}
      {/* Le mur de l'atelier, le toit, l'enseigne */}
      <rect x={14} y={haut} width={W - 28} height={SOL - haut} fill={teinte("#ece6da")} />
      <rect x={10} y={haut - 9} width={W - 20} height={10} fill={teinte("#7c838c")} />
      {visuel.saison === "hiver" && <rect x={9} y={haut - 13} width={W - 18} height={5} rx={2.5} fill={neige} />}
      <rect x={W / 2 - 74} y={haut - 28} width={148} height={17} rx={4} style={{ fill: "var(--marque, #e07338)" }} />
      <text x={W / 2} y={haut - 16} textAnchor="middle" fontSize={9.5} fontWeight={900} fill="#fff" letterSpacing="0.1em" style={{ textTransform: "uppercase" }}>{String(nomEntreprise || "Notre équipe").slice(0, 22)}</text>
      {allume && <rect x={14} y={haut} width={W - 28} height={SOL - haut} fill="#ffe9b0" opacity={ciel.halo * 0.18} />}
      <Horloge x={36} y={yRatelier - 6} heure={heure} teinte={teinte} />
      {/* Le râtelier des cartes */}
      <rect x={xRatelier} y={yRatelier - 12} width={largeurRatelier} height={H_CARTE + 30} rx={5} fill={teinte("#8d939b")} />
      <rect x={xRatelier + 4} y={yRatelier - 8} width={largeurRatelier - 8} height={H_CARTE + 22} rx={3} fill={teinte("#b9bec5")} />
      <rect x={xRatelier + largeurRatelier / 2 - 62} y={yRatelier - 22} width={124} height={17} rx={5} fill={etat.couleur} stroke="#fff" strokeWidth={1} />
      <text x={xRatelier + largeurRatelier / 2} y={yRatelier - 10.5} textAnchor="middle" fontSize={8.5} fontWeight={900} fill="#fff" letterSpacing="0.06em">{etat.code === "VERROUILLEE" ? "🔒 " : ""}{etat.court.toUpperCase()}</text>
      {montrees.length === 0 && <text x={xRatelier + largeurRatelier / 2} y={yRatelier + H_CARTE / 2} textAnchor="middle" fontSize={11} fontWeight={700} fill={teinte("#5a6068")}>Aucun pointage</text>}
      {montrees.map((c, i) => {
        const x = xRatelier + 14 + i * PAS;
        const ouvrir = () => onEmploye(c.id);
        const texte = `${c.nom} · ${chiffre(c.payees)} h payées${c.sup > 0 ? ` dont ${chiffre(c.sup)} h supp.` : ""}${c.anomalies ? ` · ${c.anomalies} anomalie${c.anomalies > 1 ? "s" : ""}` : ""}${c.enCours ? " · au travail" : ""}`;
        return (
          <g key={c.id} className="vehicule-atelier" role="button" tabIndex={0} aria-label={texte}
            onClick={ouvrir} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ouvrir(); } }}>
            <title>{texte}</title>
            {/* fente du râtelier */}
            <rect x={x - 3} y={yRatelier + 14} width={L + 6} height={8} rx={2} fill={teinte("#6e747c")} />
            <Carte c={c} x={x} y={yRatelier - 2} />
          </g>
        );
      })}
      {reste > 0 && <text x={xRatelier + 14 + montrees.length * PAS + 6} y={yRatelier + H_CARTE / 2} fontSize={13} fontWeight={900} fill={teinte("#3a3f47")}>+{reste}</text>}
      {/* Le banc devant le mur */}
      <rect x={xRatelier + 10} y={SOL - 18} width={Math.min(largeurRatelier - 20, 220)} height={6} rx={2} fill={teinte("#8a5a3a")} />
      <rect x={xRatelier + 18} y={SOL - 12} width={5} height={10} fill={teinte("#6e4a31")} />
      <rect x={xRatelier + Math.min(largeurRatelier - 20, 220)} y={SOL - 12} width={5} height={10} fill={teinte("#6e4a31")} />
    </svg>
  );
}

// cartes : cartesPointage(…) ; etat : etatPeriode(…) ; heure : « 14:05 »
// (heure du Québec au chargement) ; onEmploye(id) : ouvre sa feuille
export default function HorodateurMural(props) {
  return (
    <div style={{ padding: "0 8px" }}>
      <Scene {...props} className="scene-large" max={8} />
      <Scene {...props} className="scene-etroite" max={4} />
    </div>
  );
}
