"use client";

// En-tête du Barème de l'atelier : sous le ciel du moment, le mur de
// l'atelier et son tableau noir, comme un menu — les travaux les plus
// fréquents et leur temps habituel à la craie, l'horloge au mur. Un clic sur
// une ligne montre ce travail dans la liste. 6 lignes au bureau, 4 au
// téléphone.

import { cielDe, melanger, NEIGE, Arbre } from "../../components/RueIllustree";
import { graine } from "@/lib/immobilierVisuel";
import { heuresLisibles, fourchetteLisible } from "@/lib/baremeTemps";

const court = (t, n) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

function Scene({ types, visuel, nomEntreprise, className, lignes, onType }) {
  const ciel = cielDe(visuel.moment, visuel.saison);
  const neige = NEIGE[ciel.moment];
  const alea = graine("bareme-atelier");
  const teinte = (c) => melanger(c, ciel.ombre[0], ciel.ombre[1]);
  const hiver = visuel.saison === "hiver";
  const allume = ciel.halo > 0;
  const montres = types.slice(0, lignes);
  const etroit = lignes < 6;
  const W = etroit ? 440 : 700;
  const LT = etroit ? 300 : 470; // largeur du tableau
  const PAS = 20;
  const haut = 30;
  const yTableau = haut + 30;
  const HT = 46 + Math.max(2, montres.length) * PAS; // hauteur du tableau
  const SOL = yTableau + HT + 34;
  const H = SOL + 20;
  const xTableau = 30;
  const xHorloge = xTableau + LT + (W - xTableau - LT) / 2;
  const nCar = etroit ? 26 : 44;
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax meet" role="group" aria-label="Le tableau du barème de l'atelier"
      style={{ display: "block", width: "100%", aspectRatio: `${W} / ${H}`, maxHeight: 280, overflow: "visible" }}
    >
      <rect x={-2400} y={SOL - 2} width={W + 4800} height={H} fill={hiver ? neige : teinte("#b9b4aa")} />
      {[-120, -40, W + 40, W + 120].map((x) => <Arbre key={x} x={x} sol={SOL - 2} saison={visuel.saison} alea={alea} neige={neige} />)}
      {/* Le mur de l'atelier */}
      <rect x={10} y={haut} width={W - 20} height={SOL - haut} fill={teinte("#e3ddd0")} />
      <rect x={6} y={haut - 9} width={W - 12} height={10} fill={teinte("#7c838c")} />
      {hiver && <rect x={5} y={haut - 13} width={W - 10} height={5} rx={2.5} fill={neige} />}
      <rect x={W / 2 - 80} y={haut - 27} width={160} height={17} rx={4} style={{ fill: "var(--marque, #e07338)" }} />
      <text x={W / 2} y={haut - 15} textAnchor="middle" fontSize={9.5} fontWeight={900} fill="#fff" letterSpacing="0.1em" style={{ textTransform: "uppercase" }}>{court(String(nomEntreprise || "L'atelier"), 22)}</text>
      {allume && <rect x={10} y={haut} width={W - 20} height={SOL - haut} fill="#ffe9b0" opacity={ciel.halo * 0.18} />}
      {/* Le tableau noir */}
      <rect x={xTableau - 7} y={yTableau - 7} width={LT + 14} height={HT + 14} rx={4} fill={teinte("#8a5a3a")} />
      <rect x={xTableau} y={yTableau} width={LT} height={HT} rx={2} fill="#2f3a33" />
      <text x={xTableau + LT / 2} y={yTableau + 22} textAnchor="middle" fontSize={13} fontWeight={900} fill="#f4f1e6" letterSpacing="0.14em" fontFamily="ui-rounded, 'Comic Sans MS', sans-serif">BARÈME DE L&apos;ATELIER</text>
      <line x1={xTableau + 20} y1={yTableau + 30} x2={xTableau + LT - 20} y2={yTableau + 30} stroke="#f4f1e6" strokeOpacity={0.35} strokeDasharray="4 3" />
      {montres.map((t, i) => {
        const y = yTableau + 48 + i * PAS;
        const choisir = () => onType(t.cle);
        return (
          <g key={t.cle} className="vehicule-atelier" role="button" tabIndex={0} aria-label={`${t.libelle} : ${heuresLisibles(t.mediane)}, ${t.n} fois`}
            onClick={choisir} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choisir(); } }}>
            <title>{`${t.libelle} — ${heuresLisibles(t.mediane)} (${fourchetteLisible(t.bas, t.haut)}, ${t.n} fois)`}</title>
            <rect x={xTableau + 10} y={y - 13} width={LT - 20} height={18} fill="transparent" />
            <text x={xTableau + 18} y={y} fontSize={11} fontWeight={700} fill="#f4f1e6" fontFamily="ui-rounded, 'Comic Sans MS', sans-serif">{court(t.libelle, nCar)}</text>
            <text x={xTableau + LT - 18} y={y} textAnchor="end" fontSize={12} fontWeight={900} fill="#ffe08a" fontFamily="ui-rounded, 'Comic Sans MS', sans-serif">{heuresLisibles(t.mediane)}</text>
            <text x={xTableau + LT - 70} y={y} textAnchor="end" fontSize={8.5} fontWeight={700} fill="#f4f1e6" fillOpacity={0.55}>×{t.n}</text>
          </g>
        );
      })}
      {montres.length === 0 && (
        <text x={xTableau + LT / 2} y={yTableau + 62} textAnchor="middle" fontSize={11} fontWeight={700} fill="#f4f1e6" fillOpacity={0.8} fontFamily="ui-rounded, 'Comic Sans MS', sans-serif">À remplir au fil des bons facturés…</text>
      )}
      {/* La craie et la brosse */}
      <rect x={xTableau + LT - 60} y={yTableau + HT + 4} width={26} height={6} rx={1.5} fill={teinte("#c9a27a")} />
      <rect x={xTableau + LT - 26} y={yTableau + HT + 5} width={12} height={3.5} rx={1.5} fill="#f4f1e6" />
      {/* L'horloge de l'atelier */}
      <g>
        <circle cx={xHorloge} cy={yTableau + 44} r={30} fill="#fff" stroke={teinte("#3a3f47")} strokeWidth={4} />
        {Array.from({ length: 12 }, (_, k) => {
          const a = (k / 12) * Math.PI * 2;
          return <line key={k} x1={xHorloge + Math.sin(a) * 23} y1={yTableau + 44 - Math.cos(a) * 23} x2={xHorloge + Math.sin(a) * 27} y2={yTableau + 44 - Math.cos(a) * 27} stroke="#3a3f47" strokeWidth={k % 3 === 0 ? 2.2 : 1} />;
        })}
        <line x1={xHorloge} y1={yTableau + 44} x2={xHorloge + 11} y2={yTableau + 37} stroke="#2b2f36" strokeWidth={3} strokeLinecap="round" />
        <line x1={xHorloge} y1={yTableau + 44} x2={xHorloge - 4} y2={yTableau + 24} stroke="#2b2f36" strokeWidth={2} strokeLinecap="round" />
        <circle cx={xHorloge} cy={yTableau + 44} r={2.5} style={{ fill: "var(--marque, #e07338)" }} />
      </g>
      {/* L'établi */}
      <rect x={xHorloge - 50} y={SOL - 30} width={100} height={8} rx={2} fill={teinte("#8a5a3a")} />
      <rect x={xHorloge - 44} y={SOL - 22} width={6} height={20} fill={teinte("#6b4429")} />
      <rect x={xHorloge + 38} y={SOL - 22} width={6} height={20} fill={teinte("#6b4429")} />
      <rect x={xHorloge - 30} y={SOL - 40} width={22} height={10} rx={2} fill="#c0392b" />
      <rect x={xHorloge + 2} y={SOL - 37} width={30} height={4} rx={2} fill={teinte("#9aa0a8")} />
    </svg>
  );
}

// types : typesDeTravaux(…) ; onType(cle) : montrer ce travail dans la liste
export default function TableauBareme(props) {
  return (
    <div style={{ padding: "0 8px" }}>
      <Scene {...props} className="scene-large" lignes={6} />
      <Scene {...props} className="scene-etroite" lignes={4} />
    </div>
  );
}
