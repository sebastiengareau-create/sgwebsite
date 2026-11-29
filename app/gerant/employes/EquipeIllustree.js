"use client";

// En-tête des Employés : l'équipe devant le local de l'entreprise, sous le
// ciel du moment — chaque employé actif dessiné en personnage (teint et
// cheveux tirés de son identifiant, vêtements de la couleur de son rôle,
// casquette du mécanicien, cravate du gérant), ceux au travail d'abord avec
// une pastille verte (ambre en pause) ; son prénom à ses pieds ; un clic
// ouvre sa fiche. 10 au bureau, 5 au téléphone, « +N » au-delà. Sur la fiche
// d'un employé, lui seul (`seul`).

import { useRouter } from "next/navigation";
import { cielDe, melanger, NEIGE, Arbre } from "../../components/RueIllustree";
import { graine } from "@/lib/immobilierVisuel";
import { couleurRole, prenomDe } from "@/lib/equipeVisuel";

const PEAUX = ["#f6d5bd", "#f1c7a5", "#e0ac83", "#c68863", "#8d5a3b"];
const CHEVEUX = ["#2b1d14", "#4a3222", "#8a5a2b", "#c9a15a", "#1c1c1c", "#a8a8a8"];
const PANTALONS = ["#2f3440", "#3b4a63", "#4a4036"];
const PASTILLES = { TACHE: "#2f9e57", PRESENT: "#2f9e57", PAUSE: "#e0a526" };

export function Personnage({ p, x, sol, echelle = 1 }) {
  const alea = graine(`personne-${p.id}`);
  const peau = PEAUX[Math.floor(alea() * PEAUX.length)];
  const cheveux = CHEVEUX[Math.floor(alea() * CHEVEUX.length)];
  const pantalon = PANTALONS[Math.floor(alea() * PANTALONS.length)];
  const longs = alea() < 0.4;
  const couleur = couleurRole(p.role);
  const fonce = melanger(couleur, "#000000", 0.35);
  const mecanicien = p.role === "MECANICIEN";
  const cravate = p.role === "GERANT" || p.role === "NIVEAU4";
  return (
    <g transform={`translate(${x} ${sol}) scale(${echelle})`}>
      <ellipse cx={0} cy={1} rx={12} ry={2.5} fill="#000" opacity={0.18} />
      {/* Jambes, souliers */}
      <rect x={-6} y={-20} width={5} height={19} rx={1.5} fill={mecanicien ? fonce : pantalon} />
      <rect x={1} y={-20} width={5} height={19} rx={1.5} fill={mecanicien ? fonce : pantalon} />
      <rect x={-7.5} y={-2} width={7} height={3} rx={1.5} fill="#1f1f22" />
      <rect x={0.5} y={-2} width={7} height={3} rx={1.5} fill="#1f1f22" />
      {/* Cheveux longs derrière */}
      {longs && <rect x={-8} y={-50} width={16} height={16} rx={6} fill={cheveux} />}
      {/* Corps et bras */}
      <rect x={-12.5} y={-38} width={4.5} height={17} rx={2.2} fill={couleur} />
      <rect x={8} y={-38} width={4.5} height={17} rx={2.2} fill={couleur} />
      <circle cx={-10.3} cy={-20.5} r={2.4} fill={peau} />
      <circle cx={10.3} cy={-20.5} r={2.4} fill={peau} />
      <rect x={-9} y={-40} width={18} height={22} rx={5} fill={couleur} />
      {cravate && (
        <g>
          <path d="M-4 -40 L0 -36 L4 -40 Z" fill="#fff" />
          <path d="M-1.3 -37 H1.3 L2.2 -27 L0 -24.5 L-2.2 -27 Z" fill={fonce} />
        </g>
      )}
      {mecanicien && <rect x={2} y={-35} width={5} height={4} rx={1} fill={fonce} />}
      {/* Tête */}
      <rect x={-2.5} y={-43} width={5} height={4} fill={peau} />
      <circle cx={0} cy={-48} r={7.5} fill={peau} />
      <circle cx={-2.6} cy={-48.5} r={0.9} fill="#2b2b2b" />
      <circle cx={2.6} cy={-48.5} r={0.9} fill="#2b2b2b" />
      <path d="M-2.4 -45 Q0 -43.2 2.4 -45" stroke="#7a3f2c" strokeWidth={0.9} fill="none" strokeLinecap="round" />
      {mecanicien ? (
        <g>
          <path d="M-7.8 -50 A7.8 7.8 0 0 1 7.8 -50 Z" fill={fonce} />
          <rect x={3} y={-51.5} width={8} height={2.4} rx={1.2} fill={fonce} />
        </g>
      ) : (
        <path d="M-7.8 -48.5 A7.8 7.8 0 0 1 7.8 -48.5 Q4 -53 -1 -51 Q-5 -50 -7.8 -48.5 Z" fill={cheveux} />
      )}
      {p.etat && PASTILLES[p.etat] && (
        <g>
          <circle cx={0} cy={-66} r={6.5} fill={PASTILLES[p.etat]} stroke="#fff" strokeWidth={1.5} />
          <path d="M0 -69 V-66 L2.3 -64.6" stroke="#fff" strokeWidth={1.4} fill="none" strokeLinecap="round" />
        </g>
      )}
    </g>
  );
}

function Scene({ personnes, visuel, nomEntreprise, className, max, seul }) {
  const router = useRouter();
  const ciel = cielDe(visuel.moment, visuel.saison);
  const neige = NEIGE[ciel.moment];
  const alea = graine("equipe");
  const teinte = (c) => melanger(c, ciel.ombre[0], ciel.ombre[1]);
  const montrees = personnes.slice(0, max);
  const reste = personnes.length - montrees.length;
  const ESPACE = seul ? 90 : 64;
  const W = Math.max(montrees.length * ESPACE + 120, seul ? 360 : 520);
  const SOL = 150;
  const H = SOL + 30;
  const allume = ciel.halo > 0;
  const largeurLocal = W - 60;
  const haut = SOL - (seul ? 128 : 104); // plus haut derrière un seul personnage, plus grand
  const fenetres = Math.max(3, Math.round(largeurLocal / 90));
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax meet" role="group" aria-label="L'équipe devant le local"
      style={{ display: "block", width: "100%", aspectRatio: `${W} / ${H}`, maxHeight: seul ? 200 : 230, overflow: "visible" }}
    >
      {/* Trottoir et rue */}
      <rect x={-2400} y={SOL - 2} width={W + 4800} height={20} fill={visuel.saison === "hiver" ? neige : teinte("#c4bfb4")} />
      <rect x={-2400} y={SOL + 18} width={W + 4800} height={H} fill={teinte("#5d5c63")} />
      {[-120, -40, W + 40, W + 120].map((x) => <Arbre key={x} x={x} sol={SOL - 2} saison={visuel.saison} alea={alea} neige={neige} />)}
      {/* Le local : façade, enseigne, vitrines et porte */}
      <rect x={30} y={haut} width={largeurLocal} height={SOL - 2 - haut} fill={teinte("#d9dee4")} />
      <rect x={26} y={haut - 8} width={largeurLocal + 8} height={9} fill={teinte("#7c838c")} />
      {visuel.saison === "hiver" && <rect x={25} y={haut - 12} width={largeurLocal + 10} height={5} rx={2.5} fill={neige} />}
      <rect x={30 + largeurLocal / 2 - Math.min(110, largeurLocal / 2 - 10)} y={haut + 8} width={Math.min(220, largeurLocal - 20)} height={17} rx={4} style={{ fill: "var(--marque, #e07338)" }} />
      <text x={30 + largeurLocal / 2} y={haut + 20.5} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#fff" letterSpacing="0.08em" style={{ textTransform: "uppercase" }}>{String(nomEntreprise || "Notre équipe").slice(0, 26)}</text>
      {Array.from({ length: fenetres }, (_, i) => {
        const l = largeurLocal / fenetres;
        const fx = 30 + i * l + 10;
        const porte = i === Math.floor(fenetres / 2);
        return porte ? (
          <g key={i}>
            <rect x={fx + l / 2 - 24} y={SOL - 56} width={28} height={54} fill={allume ? "#ffe3a0" : teinte("#9cc8e6")} stroke={teinte("#5a6068")} strokeWidth={2} />
            <line x1={fx + l / 2 - 10} y1={SOL - 56} x2={fx + l / 2 - 10} y2={SOL - 2} stroke={teinte("#5a6068")} strokeWidth={1.5} />
          </g>
        ) : (
          <rect key={i} x={fx} y={haut + 36} width={l - 20} height={36} rx={2} fill={allume ? "#ffe3a0" : teinte("#a9d4ef")} stroke={teinte("#5a6068")} strokeWidth={2} opacity={allume ? 0.95 : 1} />
        );
      })}
      {montrees.map((p, i) => {
        const x = W / 2 + (i - (montrees.length - 1) / 2) * ESPACE;
        const ouvrir = () => router.push(`/gerant/employes/${p.id}`);
        return (
          <g
            key={p.id} className="vehicule-atelier" role="link" tabIndex={0} aria-label={`${p.nom}${p.detail ? ` · ${p.detail}` : ""}`}
            onClick={seul ? undefined : ouvrir} onKeyDown={seul ? undefined : (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ouvrir(); } }}
            style={seul ? { cursor: "default" } : undefined}
          >
            <title>{`${p.nom}${p.detail ? ` · ${p.detail}` : ""}`}</title>
            <rect x={x - ESPACE / 2 + 4} y={SOL - 80} width={ESPACE - 8} height={100} fill="transparent" />
            <Personnage p={p} x={x} sol={SOL + 6} echelle={seul ? 1.25 : 1} />
            {!seul && <text x={x} y={SOL + 26} textAnchor="middle" fontSize={10} fontWeight={800} fill="#fff" style={{ paintOrder: "stroke", stroke: "rgba(16,10,44,0.55)", strokeWidth: 3 }}>{prenomDe(p.nom).slice(0, 11)}</text>}
          </g>
        );
      })}
      {reste > 0 && <text x={W - 26} y={SOL + 26} textAnchor="end" fontSize={11} fontWeight={800} fill="#fff">+{reste}</text>}
    </svg>
  );
}

export default function EquipeIllustree({ personnes, visuel, nomEntreprise, seul = false }) {
  return (
    <div style={{ padding: "0 8px" }}>
      <Scene personnes={personnes} visuel={visuel} nomEntreprise={nomEntreprise} className="scene-large" max={10} seul={seul} />
      <Scene personnes={personnes} visuel={visuel} nomEntreprise={nomEntreprise} className="scene-etroite" max={5} seul={seul} />
    </div>
  );
}
