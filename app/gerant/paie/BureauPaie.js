"use client";

// En-tête de la Paie : le bureau de paie sous le ciel du moment — l'équipe
// devant (les mêmes personnages que la section Employés, vêtements de la
// couleur de leur rôle), une enveloppe de paie à la main pour ceux payés au
// dernier lot, avec un point ambre si ce lot est encore en brouillon ; un
// clic ouvre la fiche de l'employé. Au mur, le calendrier de la prochaine
// paie (prochainePaieVue, lib/paieVisuel.js), qui ouvre le lot à faire.
// 10 employés au bureau, 5 au téléphone.

import { useRouter } from "next/navigation";
import { cielDe, melanger, NEIGE, Arbre } from "../../components/RueIllustree";
import { Personnage } from "../employes/EquipeIllustree";
import { graine } from "@/lib/immobilierVisuel";
import { prenomDe } from "@/lib/equipeVisuel";

const ROUGE = "#e5484d";

function Enveloppe({ x, y, brouillon }) {
  return (
    <g>
      <rect x={x} y={y} width={13} height={9} rx={1.2} fill="#fffdf6" stroke="#cfc8b6" strokeWidth={0.6} />
      <path d={`M${x} ${y} L${x + 6.5} ${y + 5} L${x + 13} ${y}`} stroke="#cfc8b6" strokeWidth={0.7} fill="none" />
      <rect x={x + 1} y={y + 6.5} width={11} height={1.6} style={{ fill: "var(--marque, #e07338)" }} />
      {brouillon && <circle cx={x + 12.5} cy={y} r={2.6} fill="#e0a526" stroke="#fff" strokeWidth={0.8} />}
    </g>
  );
}

function Calendrier({ x, y, vue, teinte, onOuvrir }) {
  return (
    <g className="vehicule-atelier" role="link" tabIndex={0} aria-label={vue ? vue.texte : "Calculer la paie"}
      onClick={onOuvrir} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOuvrir(); } }}>
      <title>{vue ? vue.texte : "Aucune paie prévue — calculer la paie"}</title>
      <rect x={x} y={y} width={74} height={76} rx={6} fill="#fff" stroke={teinte("#c9ced5")} />
      <rect x={x} y={y} width={74} height={18} rx={6} fill={ROUGE} />
      <rect x={x} y={y + 12} width={74} height={6} fill={ROUGE} />
      {[15, 30, 44, 59].map((rx) => <circle key={rx} cx={x + rx} cy={y + 3} r={2} fill={teinte("#5a6068")} />)}
      <text x={x + 37} y={y + 13.5} textAnchor="middle" fontSize={8} fontWeight={900} fill="#fff" letterSpacing="0.08em">PAIE</text>
      <text x={x + 37} y={y + 45} textAnchor="middle" fontSize={vue && vue.grand.length > 5 ? 11 : 19} fontWeight={900} fill="#2b2f36">{vue ? vue.grand : "—"}</text>
      <text x={x + 37} y={y + 62} textAnchor="middle" fontSize={7.5} fontWeight={700} fill="#5a6068">{vue ? vue.petit : "à prévoir"}</text>
    </g>
  );
}

function Scene({ personnes, payes, brouillon, vue, visuel, nomEntreprise, className, max, onCalendrier }) {
  const router = useRouter();
  const ciel = cielDe(visuel.moment, visuel.saison);
  const neige = NEIGE[ciel.moment];
  const alea = graine("bureau-paie");
  const teinte = (c) => melanger(c, ciel.ombre[0], ciel.ombre[1]);
  const montrees = personnes.slice(0, max);
  const reste = personnes.length - montrees.length;
  const ESPACE = 60;
  const W = Math.max(montrees.length * ESPACE + 230, 480);
  const SOL = 150;
  const H = SOL + 30;
  const haut = SOL - 112;
  const allume = ciel.halo > 0;
  const largeur = W - 60;
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax meet" role="group" aria-label="Le bureau de paie et l'équipe"
      style={{ display: "block", width: "100%", aspectRatio: `${W} / ${H}`, maxHeight: 230, overflow: "visible" }}
    >
      <rect x={-2400} y={SOL - 2} width={W + 4800} height={20} fill={visuel.saison === "hiver" ? neige : teinte("#c4bfb4")} />
      <rect x={-2400} y={SOL + 18} width={W + 4800} height={H} fill={teinte("#5d5c63")} />
      {[-120, -40, W + 40, W + 120].map((x) => <Arbre key={x} x={x} sol={SOL - 2} saison={visuel.saison} alea={alea} neige={neige} />)}
      {/* Le bureau : façade, enseigne, vitrines */}
      <rect x={30} y={haut} width={largeur} height={SOL - 2 - haut} fill={teinte("#d9dee4")} />
      <rect x={26} y={haut - 8} width={largeur + 8} height={9} fill={teinte("#7c838c")} />
      {visuel.saison === "hiver" && <rect x={25} y={haut - 12} width={largeur + 10} height={5} rx={2.5} fill={neige} />}
      <rect x={44} y={haut + 8} width={Math.min(220, largeur - 130)} height={17} rx={4} style={{ fill: "var(--marque, #e07338)" }} />
      <text x={44 + Math.min(220, largeur - 130) / 2} y={haut + 20.5} textAnchor="middle" fontSize={10} fontWeight={800} fill="#fff" letterSpacing="0.08em" style={{ textTransform: "uppercase" }}>{String(nomEntreprise || "Notre équipe").slice(0, 24)}</text>
      {Array.from({ length: Math.max(2, Math.floor((largeur - 130) / 90)) }, (_, i) => (
        <rect key={i} x={44 + i * 90} y={haut + 34} width={70} height={34} rx={2} fill={allume ? "#ffe3a0" : teinte("#a9d4ef")} stroke={teinte("#5a6068")} strokeWidth={2} />
      ))}
      <Calendrier x={30 + largeur - 92} y={haut + 14} vue={vue} teinte={teinte} onOuvrir={onCalendrier} />
      {montrees.map((p, i) => {
        const x = 70 + i * ESPACE;
        const paye = payes.has(p.id);
        const ouvrir = () => router.push(`/gerant/employes/${p.id}`);
        return (
          <g key={p.id} className="vehicule-atelier" role="link" tabIndex={0} aria-label={`${p.nom}${paye ? brouillon ? " · paie en brouillon" : " · payé au dernier lot" : ""}`}
            onClick={ouvrir} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ouvrir(); } }}>
            <title>{`${p.nom}${paye ? brouillon ? " · paie en brouillon" : " · payé au dernier lot" : ""}`}</title>
            <rect x={x - ESPACE / 2 + 4} y={SOL - 70} width={ESPACE - 8} height={96} fill="transparent" />
            <Personnage p={p} x={x} sol={SOL + 6} />
            {paye && <Enveloppe x={x + 8} y={SOL - 20} brouillon={brouillon} />}
            <text x={x} y={SOL + 26} textAnchor="middle" fontSize={10} fontWeight={800} fill="#fff" style={{ paintOrder: "stroke", stroke: "rgba(16,10,44,0.55)", strokeWidth: 3 }}>{prenomDe(p.nom).slice(0, 11)}</text>
          </g>
        );
      })}
      {reste > 0 && <text x={70 + montrees.length * ESPACE - 10} y={SOL + 26} fontSize={11} fontWeight={800} fill="#fff">+{reste}</text>}
    </svg>
  );
}

export default function BureauPaie({ personnes, payes, brouillon, vue, visuel, nomEntreprise, onCalendrier }) {
  const props = { personnes, payes, brouillon, vue, visuel, nomEntreprise, onCalendrier };
  return (
    <div style={{ padding: "0 8px" }}>
      <Scene {...props} className="scene-large" max={10} />
      <Scene {...props} className="scene-etroite" max={5} />
    </div>
  );
}
