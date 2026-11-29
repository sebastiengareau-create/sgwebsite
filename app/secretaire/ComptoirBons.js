"use client";

// En-tête des Bons de commande / Factures : le comptoir de service en coupe,
// sous le ciel du moment — au mur, le rail où chaque bon ouvert est accroché
// en fiche (fichesDuRail, lib/bonsVisuel.js) : bande de la couleur de son
// état, numéro, prénom du client, point vert quand un chrono tourne ; un clic
// ouvre le bon. Sur le comptoir, la caisse affiche la facturation du jour.
// 12 fiches au bureau, 5 au téléphone, « +N » au-delà.

import { useRouter } from "next/navigation";
import { cielDe, melanger, NEIGE, Arbre } from "../components/RueIllustree";
import { graine } from "@/lib/immobilierVisuel";
import { ETATS_FICHE } from "@/lib/bonsVisuel";
import { argent } from "@/lib/format";

const L = 44; // largeur d'une fiche
const PAS = 52;

function Fiche({ f, x, y, alea }) {
  const angle = (alea() - 0.5) * 6;
  const couleur = ETATS_FICHE[f.etat].couleur;
  return (
    <g transform={`rotate(${angle} ${x + L / 2} ${y})`}>
      <rect x={x + L / 2 - 5} y={y - 4} width={10} height={7} rx={1.5} fill="#5a6068" />
      <rect x={x} y={y + 2} width={L} height={60} rx={2} fill="#fffdf6" stroke="#d8d1bf" strokeWidth={0.8} />
      <rect x={x} y={y + 2} width={L} height={11} rx={2} fill={couleur} />
      <text x={x + L / 2} y={y + 25} textAnchor="middle" fontSize={11} fontWeight={900} fill="#2b2f36">{f.court.slice(0, 6)}</text>
      <text x={x + L / 2} y={y + 35} textAnchor="middle" fontSize={7.5} fontWeight={700} fill="#5a6068">{f.client.slice(0, 9)}</text>
      {[42, 47, 52].map((ly, k) => <rect key={k} x={x + 6} y={y + ly} width={L - 12 - k * 6} height={1.6} rx={0.8} fill="#cfc8b6" />)}
      {f.etat === "TRAVAIL" && <circle cx={x + L - 6} cy={y + 7.5} r={3} fill="#7ee2a0" stroke="#fff" strokeWidth={1} />}
      {f.etat === "PRET" && <path d={`M${x + L - 10} ${y + 7.5} l2.2 2.2 l4 -4.2`} stroke="#fff" strokeWidth={1.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />}
    </g>
  );
}

function Scene({ fiches, factureAujourdhui, visuel, nomEntreprise, className, max }) {
  const router = useRouter();
  const ciel = cielDe(visuel.moment, visuel.saison);
  const neige = NEIGE[ciel.moment];
  const alea = graine("comptoir");
  const teinte = (c) => melanger(c, ciel.ombre[0], ciel.ombre[1]);
  const montrees = fiches.slice(0, max);
  const reste = fiches.length - montrees.length;
  const largeurRail = Math.max(3, montrees.length) * PAS + 24 + (reste ? 30 : 0);
  const W = Math.max(40 + largeurRail + 170, 480);
  const SOL = 176;
  const H = SOL + 26;
  const haut = 40;
  const yRail = haut + 34;
  const allume = ciel.halo > 0;
  const xCaisse = W - 140;
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax meet" role="group" aria-label="Le comptoir : chaque bon ouvert sur le rail"
      style={{ display: "block", width: "100%", aspectRatio: `${W} / ${H}`, maxHeight: 240, overflow: "visible" }}
    >
      <rect x={-2400} y={SOL - 2} width={W + 4800} height={H} fill={visuel.saison === "hiver" ? neige : teinte("#b9b4aa")} />
      {[-120, -40, W + 40, W + 120].map((x) => <Arbre key={x} x={x} sol={SOL - 2} saison={visuel.saison} alea={alea} neige={neige} />)}
      {/* Le comptoir en coupe : mur du fond, toit, enseigne */}
      <rect x={20} y={haut} width={W - 40} height={SOL - haut} fill={teinte("#ece6da")} />
      <rect x={16} y={haut - 9} width={W - 32} height={10} fill={teinte("#7c838c")} />
      {visuel.saison === "hiver" && <rect x={15} y={haut - 13} width={W - 30} height={5} rx={2.5} fill={neige} />}
      <rect x={W / 2 - 80} y={haut - 30} width={160} height={18} rx={4} style={{ fill: "var(--marque, #e07338)" }} />
      <text x={W / 2} y={haut - 17.5} textAnchor="middle" fontSize={10} fontWeight={900} fill="#fff" letterSpacing="0.1em" style={{ textTransform: "uppercase" }}>{String(nomEntreprise || "Service").slice(0, 22)}</text>
      {allume && <rect x={20} y={haut} width={W - 40} height={SOL - haut} fill="#ffe9b0" opacity={ciel.halo * 0.18} />}
      {/* Le rail à bons */}
      <rect x={34} y={yRail - 3} width={largeurRail} height={5} rx={2.5} fill={teinte("#8d939b")} />
      <rect x={34} y={yRail - 8} width={4} height={14} fill={teinte("#5a6068")} />
      <rect x={30 + largeurRail} y={yRail - 8} width={4} height={14} fill={teinte("#5a6068")} />
      {montrees.length === 0 && <text x={34 + largeurRail / 2} y={yRail + 30} textAnchor="middle" fontSize={11} fontWeight={700} fill={teinte("#7c838c")}>Aucun bon ouvert</text>}
      {montrees.map((f, i) => {
        const x = 46 + i * PAS;
        const ouvrir = () => router.push(`/bons/${f.id}`);
        return (
          <g key={f.id} className="vehicule-atelier" role="link" tabIndex={0} aria-label={f.texte}
            onClick={ouvrir} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ouvrir(); } }}>
            <title>{f.texte}</title>
            <Fiche f={f} x={x} y={yRail} alea={alea} />
          </g>
        );
      })}
      {reste > 0 && <text x={46 + montrees.length * PAS + 4} y={yRail + 34} fontSize={12} fontWeight={800} fill={teinte("#5a6068")}>+{reste}</text>}
      {/* Le comptoir, la caisse et la sonnette */}
      <rect x={20} y={SOL - 30} width={W - 40} height={28} fill={teinte("#8a5a3a")} />
      <rect x={16} y={SOL - 34} width={W - 32} height={6} rx={2} fill={teinte("#b07a4c")} />
      <g>
        <rect x={xCaisse} y={SOL - 76} width={96} height={42} rx={5} fill={teinte("#3a3f47")} />
        <rect x={xCaisse + 8} y={SOL - 70} width={80} height={20} rx={3} fill="#0f2a1c" />
        <text x={xCaisse + 48} y={SOL - 56} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#7ee2a0" fontFamily="ui-monospace, monospace">{argent(factureAujourdhui, 0)}</text>
        <text x={xCaisse + 48} y={SOL - 40} textAnchor="middle" fontSize={6.5} fontWeight={800} fill="#cfd3d8" letterSpacing="0.08em">AUJOURD&apos;HUI</text>
        <rect x={xCaisse + 30} y={SOL - 82} width={36} height={7} rx={2} fill={teinte("#5a6068")} />
      </g>
      <g>
        <ellipse cx={xCaisse - 24} cy={SOL - 35} rx={11} ry={2.5} fill={teinte("#5a6068")} />
        <path d={`M${xCaisse - 33} ${SOL - 35} a9 9 0 0 1 18 0 z`} fill={teinte("#d4b23a")} />
        <circle cx={xCaisse - 24} cy={SOL - 45.5} r={1.8} fill={teinte("#d4b23a")} />
      </g>
    </svg>
  );
}

export default function ComptoirBons({ fiches, factureAujourdhui, visuel, nomEntreprise }) {
  return (
    <div style={{ padding: "0 8px" }}>
      <Scene fiches={fiches} factureAujourdhui={factureAujourdhui} visuel={visuel} nomEntreprise={nomEntreprise} className="scene-large" max={12} />
      <Scene fiches={fiches} factureAujourdhui={factureAujourdhui} visuel={visuel} nomEntreprise={nomEntreprise} className="scene-etroite" max={5} />
    </div>
  );
}
