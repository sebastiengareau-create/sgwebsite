"use client";

// En-tête du calendrier : le stationnement de l'atelier, une place réservée
// par rendez-vous du jour (placesDuJour, lib/calendrierVisuel.js). Sur le
// poteau de chaque place, l'heure — verte quand le bon est créé (le véhicule
// y est garé, même dessin et même couleur que dans l'atelier), ambre quand
// l'heure est passée sans bon, bleue (comme un panneau de stationnement)
// quand il est à venir — trois couleurs qui restent distinctes de celle de
// chaque déclinaison ; au sol, « RÉSERVÉ » et le prénom du client. Un clic ouvre le
// rendez-vous. 8 places au bureau (6 en VR), 3 au téléphone (2 en VR, devant
// un atelier plus étroit), « +N » au-delà.

import { Vehicule } from "../../components/AtelierIllustre";
import { cielDe, melanger, NEIGE, Arbre } from "../../components/RueIllustree";
import { graine } from "@/lib/immobilierVisuel";

const PLAQUES = { ARRIVE: "#2f9e57", ATTENDU: "#e0a526", A_VENIR: "#3b74c9" };

function Atelier({ x, sol, ciel, saison, neige, nomEntreprise, compact }) {
  const teinte = (c) => melanger(c, ciel.ombre[0], ciel.ombre[1]);
  const L = compact ? 112 : 176;
  const H = 66;
  const haut = sol - H;
  const allume = ciel.halo > 0;
  return (
    <g>
      <rect x={x} y={haut} width={L} height={H} fill={teinte("#c9ced5")} />
      <rect x={x - 3} y={haut - 7} width={L + 6} height={8} fill={teinte("#7c838c")} />
      {saison === "hiver" && <rect x={x - 4} y={haut - 11} width={L + 8} height={5} rx={2.5} fill={neige} />}
      <rect x={x + 8} y={haut + 6} width={L - 16} height={15} rx={3} style={{ fill: "var(--marque, #e07338)" }} />
      <text x={x + L / 2} y={haut + 17} textAnchor="middle" fontSize={10} fontWeight={800} fill="#fff" letterSpacing="0.06em" style={{ textTransform: "uppercase" }}>{String(nomEntreprise || "Atelier").slice(0, compact ? 14 : 24)}</text>
      {/* Bureau vitré et deux portes de garage */}
      <rect x={x + 8} y={sol - 36} width={34} height={24} fill={allume ? "#ffe3a0" : teinte("#a9d4ef")} stroke={teinte("#5a6068")} strokeWidth={2} />
      {(compact ? [x + 50] : [x + 54, x + 114]).map((px) => (
        <g key={px}>
          <rect x={px} y={sol - 40} width={54} height={40} fill={teinte("#e4e6ea")} stroke={teinte("#8d939b")} strokeWidth={1.5} />
          {[1, 2, 3].map((k) => <line key={k} x1={px} y1={sol - 40 + 10 * k} x2={px + 54} y2={sol - 40 + 10 * k} stroke={teinte("#9aa0a8")} />)}
          <rect x={px + 8} y={sol - 34} width={38} height={5} fill={allume ? "#ffe3a0" : teinte("#a9d4ef")} />
        </g>
      ))}
    </g>
  );
}

function Scene({ places, vr, visuel, nomEntreprise, onChoisir, className, max, compact }) {
  const ciel = cielDe(visuel.moment, visuel.saison);
  const neige = NEIGE[ciel.moment];
  const alea = graine("stationnement");
  const montrees = places.slice(0, max);
  const reste = places.length - montrees.length;
  const P = vr ? 124 : 86; // largeur d'une place
  const SOL = vr ? 118 : 102;
  const H = SOL + 40;
  const xP = compact ? 156 : 226;
  const W = Math.max(xP + Math.max(montrees.length, 3) * P + (reste ? 50 : 30), compact ? 380 : 520);
  const teinte = (c) => melanger(c, ciel.ombre[0], ciel.ombre[1]);
  const hautPoteau = vr ? 66 : 50;
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax meet" role="group" aria-label="Les places réservées du jour"
      style={{ display: "block", width: "100%", aspectRatio: `${W} / ${H}`, maxHeight: 210, overflow: "visible" }}
    >
      {/* Stationnement asphalté, trottoir */}
      <rect x={-2400} y={SOL - 4} width={W + 4800} height={H} fill={teinte("#5d5c63")} />
      <rect x={-2400} y={SOL + 26} width={W + 4800} height={H} fill={visuel.saison === "hiver" ? neige : teinte("#b9b4aa")} />
      {[-140, -50, W + 40, W + 140].map((x) => <Arbre key={x} x={x} sol={SOL - 4} saison={visuel.saison} alea={alea} neige={neige} />)}
      <Atelier x={24} sol={SOL - 4} ciel={ciel} saison={visuel.saison} neige={neige} nomEntreprise={nomEntreprise} compact={compact} />

      {montrees.length === 0 && (
        <text x={xP + 1.5 * P} y={SOL + 14} textAnchor="middle" fontSize={11} fontWeight={700} fill="#fff" opacity={0.8}>Aucune place réservée</text>
      )}
      {montrees.map((p, i) => {
        const x = xP + i * P;
        const cx = x + P / 2;
        return (
          <g
            key={p.id} className="vehicule-atelier" role="button" tabIndex={0} aria-label={p.texte}
            onClick={() => onChoisir?.(p.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onChoisir?.(p.id); } }}
          >
            <title>{p.texte}</title>
            <rect x={x} y={SOL - hautPoteau - 24} width={P} height={hautPoteau + 52} fill="transparent" />
            {/* Lignes de la place */}
            <rect x={x} y={SOL - 2} width={2.5} height={26} fill="#fff" opacity={0.7} />
            {i === montrees.length - 1 && <rect x={x + P - 2.5} y={SOL - 2} width={2.5} height={26} fill="#fff" opacity={0.7} />}
            {/* Poteau et plaque de l'heure */}
            <line x1={cx} y1={SOL - 2} x2={cx} y2={SOL - hautPoteau} stroke={teinte("#4a4f57")} strokeWidth={2} />
            <rect x={cx - 25} y={SOL - hautPoteau - 18} width={50} height={18} rx={4} style={{ fill: PLAQUES[p.etat] }} stroke="#fff" strokeWidth={1.2} />
            <text x={cx} y={SOL - hautPoteau - 5.5} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#fff">{p.heure}</text>
            {p.etat === "ARRIVE" ? (
              <>
                <ellipse cx={cx} cy={SOL + 9} rx={P * 0.42} ry={3} fill="#000" opacity={0.2} />
                <Vehicule v={p} x={cx} y={SOL + 8} sens={i % 2 ? -1 : 1} vr={vr} ciel={ciel} saison={visuel.saison} dehors neige={neige} />
              </>
            ) : (
              <text x={cx} y={SOL + 8} textAnchor="middle" fontSize={9} fontWeight={800} letterSpacing="0.12em" fill="#fff" opacity={0.45}>RÉSERVÉ</text>
            )}
            <text x={cx} y={SOL + 20} textAnchor="middle" fontSize={9.5} fontWeight={700} fill="#fff" opacity={0.9}>{p.nom}</text>
          </g>
        );
      })}
      {reste > 0 && (
        <text x={xP + montrees.length * P + 10} y={SOL + 10} fontSize={12} fontWeight={800} fill="#fff">+{reste}</text>
      )}
    </svg>
  );
}

export default function StationnementDuJour({ places, vr, visuel, nomEntreprise, onChoisir }) {
  return (
    <>
      <Scene places={places} vr={vr} visuel={visuel} nomEntreprise={nomEntreprise} onChoisir={onChoisir} className="scene-large" max={vr ? 6 : 8} />
      <Scene places={places} vr={vr} visuel={visuel} nomEntreprise={nomEntreprise} onChoisir={onChoisir} className="scene-etroite" max={vr ? 2 : 3} compact />
    </>
  );
}
