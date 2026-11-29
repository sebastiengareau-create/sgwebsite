"use client";

// En-tête des Fournisseurs : le parc industriel sous le ciel du moment — un
// entrepôt par fournisseur actif, les plus actifs d'abord
// (parcFournisseurs, lib/fournisseurVisuel.js), son enseigne à son nom dans
// sa couleur (la même que sur sa fiche et dans la liste), une pastille
// rouge s'il a une facture en retard, ambre s'il reste à le payer ; devant,
// son camion sur la route quand des commandes sont en chemin vers notre
// local, au bout de la route. Un clic ouvre sa fiche. 5 entrepôts au bureau,
// 3 au téléphone, « +N » au-delà.

import { useRouter } from "next/navigation";
import { cielDe, melanger, NEIGE, Arbre } from "../../components/RueIllustree";
import { graine } from "@/lib/immobilierVisuel";
import { couleurFournisseur } from "@/lib/fournisseurVisuel";
import { Camion } from "./[id]/LivraisonFournisseur";

const ESPACE = 132;
const L = 112;

function Entrepot({ f, x, sol, teinte, allume, hiver, neige }) {
  const couleur = couleurFournisseur(f.id);
  const haut = sol - 62;
  const nom = f.nom.length > 15 ? `${f.nom.slice(0, 14)}…` : f.nom;
  const pastille = f.enRetard > 0.005 ? "#e5484d" : f.aPayer > 0.005 ? "#e0a526" : null;
  return (
    <g>
      <rect x={x} y={haut} width={L} height={60} fill={teinte("#cfd3d8")} />
      {Array.from({ length: 4 }, (_, i) => {
        const l = L / 4;
        return <path key={i} d={`M${x + i * l} ${haut} L${x + i * l + l * 0.7} ${haut - 12} L${x + (i + 1) * l} ${haut - 12} L${x + (i + 1) * l} ${haut} Z`} fill={teinte("#8a9099")} />;
      })}
      {hiver && <rect x={x - 1} y={haut - 15} width={L + 2} height={4} rx={2} fill={neige} />}
      <rect x={x + 6} y={haut + 6} width={L - 12} height={15} rx={3} fill={couleur} />
      <text x={x + L / 2} y={haut + 16.5} textAnchor="middle" fontSize={8.5} fontWeight={900} fill="#fff" letterSpacing="0.03em" style={{ textTransform: "uppercase" }}>{nom}</text>
      <rect x={x + 10} y={sol - 32} width={40} height={30} fill={teinte("#e4e6ea")} stroke={teinte("#8d939b")} strokeWidth={1.2} />
      {[1, 2, 3].map((k) => <line key={k} x1={x + 10} y1={sol - 32 + 7.5 * k} x2={x + 50} y2={sol - 32 + 7.5 * k} stroke={teinte("#9aa0a8")} />)}
      <rect x={x + L - 30} y={sol - 28} width={16} height={26} fill={allume ? "#ffe3a0" : teinte("#a9d4ef")} stroke={teinte("#5a6068")} strokeWidth={1.2} />
      {pastille && (
        <g>
          <circle cx={x + L - 6} cy={haut - 6} r={8} fill={pastille} stroke="#fff" strokeWidth={1.5} />
          <text x={x + L - 6} y={haut - 2.6} textAnchor="middle" fontSize={9} fontWeight={900} fill="#fff">$</text>
        </g>
      )}
    </g>
  );
}

function Scene({ fournisseurs, visuel, nomEntreprise, className, max }) {
  const router = useRouter();
  const ciel = cielDe(visuel.moment, visuel.saison);
  const neige = NEIGE[ciel.moment];
  const alea = graine("parc-fournisseurs");
  const teinte = (c) => melanger(c, ciel.ombre[0], ciel.ombre[1]);
  const hiver = visuel.saison === "hiver";
  const allume = ciel.halo > 0;
  const montres = fournisseurs.slice(0, max);
  const reste = fournisseurs.length - montres.length;
  const SOL = 130;
  const H = SOL + 58;
  const xLocal = 24 + Math.max(montres.length, 2) * ESPACE + (reste ? 34 : 8);
  const W = xLocal + 130;
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax meet" role="group" aria-label="Le parc des fournisseurs"
      style={{ display: "block", width: "100%", aspectRatio: `${W} / ${H}`, maxHeight: 230, overflow: "visible" }}
    >
      <rect x={-2400} y={SOL - 2} width={W + 4800} height={H} fill={teinte(hiver ? "#e9eef4" : "#9aa58a")} />
      <rect x={-2400} y={SOL + 8} width={W + 4800} height={34} fill={teinte("#5d5c63")} />
      {Array.from({ length: Math.ceil((W + 4800) / 44) }, (_, i) => -2400 + i * 44).map((x) => <rect key={x} x={x} y={SOL + 24} width={22} height={2} fill="#e9e4d4" opacity={0.35} />)}
      {[-120, -40, W + 40, W + 120].map((x) => <Arbre key={x} x={x} sol={SOL - 2} saison={visuel.saison} alea={alea} neige={neige} />)}

      {montres.map((f, i) => {
        const x = 24 + i * ESPACE;
        const ouvrir = () => router.push(`/gerant/fournisseurs/${f.id}`);
        const texte = [f.nom, f.aPayer > 0.005 && `à payer ${Math.round(f.aPayer)} $`, f.enRetard > 0.005 && "en retard", f.enRoute > 0 && `${f.enRoute} commande${f.enRoute > 1 ? "s" : ""} en route`].filter(Boolean).join(" · ");
        return (
          <g key={f.id} className="vehicule-atelier" role="link" tabIndex={0} aria-label={texte}
            onClick={ouvrir} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ouvrir(); } }}>
            <title>{texte}</title>
            <rect x={x - 4} y={SOL - 84} width={L + 8} height={130} fill="transparent" />
            <Entrepot f={f} x={x} sol={SOL - 2} teinte={teinte} allume={allume} hiver={hiver} neige={neige} />
            {f.enRoute > 0 && (
              <g transform={`translate(${x + L / 2 + 10} ${SOL + 34}) scale(0.55)`}>
                <Camion x={0} sol={0} couleur={couleurFournisseur(f.id)} teinte={teinte} texte={[String(f.enRoute), f.enRoute > 1 ? "COMMANDES" : "COMMANDE"]} />
              </g>
            )}
          </g>
        );
      })}
      {reste > 0 && <text x={xLocal - 14} y={SOL - 30} textAnchor="end" fontSize={11} fontWeight={800} fill="#fff">+{reste}</text>}

      {/* Notre local, au bout de la route */}
      <g>
        <rect x={xLocal} y={SOL - 66} width={112} height={64} fill={teinte("#d9dee4")} />
        <rect x={xLocal - 3} y={SOL - 73} width={118} height={8} fill={teinte("#7c838c")} />
        {hiver && <rect x={xLocal - 4} y={SOL - 77} width={120} height={4} rx={2} fill={neige} />}
        <rect x={xLocal + 6} y={SOL - 60} width={100} height={14} rx={3} style={{ fill: "var(--marque, #e07338)" }} />
        <text x={xLocal + 56} y={SOL - 50} textAnchor="middle" fontSize={8} fontWeight={800} fill="#fff" letterSpacing="0.05em" style={{ textTransform: "uppercase" }}>{String(nomEntreprise || "Notre local").slice(0, 18)}</text>
        <rect x={xLocal + 8} y={SOL - 40} width={50} height={38} fill={teinte("#e4e6ea")} stroke={teinte("#8d939b")} strokeWidth={1.4} />
        <rect x={xLocal + 78} y={SOL - 38} width={20} height={36} fill={allume ? "#ffe3a0" : teinte("#a9d4ef")} stroke={teinte("#5a6068")} strokeWidth={1.4} />
      </g>
    </svg>
  );
}

export default function ParcFournisseurs({ fournisseurs, visuel, nomEntreprise }) {
  return (
    <div style={{ padding: "0 8px" }}>
      <Scene fournisseurs={fournisseurs} visuel={visuel} nomEntreprise={nomEntreprise} className="scene-large" max={5} />
      <Scene fournisseurs={fournisseurs} visuel={visuel} nomEntreprise={nomEntreprise} className="scene-etroite" max={3} />
    </div>
  );
}

// Un entrepôt en vignette, à l'enseigne de la couleur du fournisseur (liste)
export function TuileEntrepot({ id, taille = 40, alerte = null }) {
  const couleur = couleurFournisseur(id);
  return (
    <span aria-hidden="true" style={{ position: "relative", flexShrink: 0, width: taille, height: taille, borderRadius: 12, display: "inline-flex", alignItems: "flex-end", justifyContent: "center", overflow: "hidden", background: "linear-gradient(180deg, #bfe0f7 0%, #e9f4fb 72%, #8f939b 72%)", boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.06)" }}>
      <svg viewBox="0 0 40 30" style={{ width: "86%", height: "auto", marginBottom: taille * 0.1 }}>
        <rect x={3} y={12} width={34} height={18} fill="#cfd3d8" />
        {[0, 1, 2].map((i) => <path key={i} d={`M${3 + i * 11.3} 12 L${3 + i * 11.3 + 8} 6 L${3 + (i + 1) * 11.3} 6 L${3 + (i + 1) * 11.3} 12 Z`} fill="#8a9099" />)}
        <rect x={5} y={14} width={30} height={5} rx={1} fill={couleur} />
        <rect x={7} y={21} width={12} height={9} fill="#e4e6ea" stroke="#8d939b" strokeWidth={0.6} />
        <rect x={26} y={22} width={5} height={8} fill="#a9d4ef" />
      </svg>
      {alerte && <span style={{ position: "absolute", right: 2, top: 2, width: 10, height: 10, borderRadius: "50%", background: alerte, border: "2px solid #fff" }} />}
    </span>
  );
}
