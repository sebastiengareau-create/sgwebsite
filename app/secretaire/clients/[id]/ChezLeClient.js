"use client";

// En-tête de la fiche d'un client : sa maison sous le ciel du moment, et ses
// véhicules dans l'entrée — même dessin et même couleur que dans l'atelier
// illustré (la clé est l'identifiant du véhicule). Un véhicule à l'atelier
// laisse sa place vide — sa silhouette pâle, « À L'ATELIER » et la pastille
// de son bon, qu'il ouvre d'un clic ; les autres mènent à son dossier de
// véhicules. Au téléphone, les deux premiers.
// vehicules : vehiculesDuClient() (lib/garageVisuel.js)

import { useRouter } from "next/navigation";
import { Vehicule, Pastille } from "../../../components/AtelierIllustre";
import { cielDe, melanger, NEIGE, Arbre } from "../../../components/RueIllustree";
import { graine } from "@/lib/immobilierVisuel";

const MURS = ["#b9553f", "#d8cdb8", "#9fb3c4", "#c9b48f", "#e6e0d2", "#8e9a7c"];
const TOITS = ["#3d3f45", "#5a4a3f", "#2f3a4a", "#4a3b36"];
const PELOUSES = { printemps: "#86b85a", ete: "#5f9e4a", automne: "#8a9a4a", hiver: "#eef3f8" };

function Maison({ x, sol, ciel, saison, neige, alea }) {
  const mur = melanger(MURS[Math.floor(alea() * MURS.length)], ciel.ombre[0], ciel.ombre[1]);
  const toit = melanger(TOITS[Math.floor(alea() * TOITS.length)], ciel.ombre[0], ciel.ombre[1]);
  const L = 150;
  const H = 58;
  const haut = sol - H;
  const allume = ciel.halo > 0;
  const vitre = allume ? "#ffe3a0" : melanger("#bfe0f5", ciel.ombre[0], ciel.ombre[1] * 0.7);
  return (
    <g>
      {/* Cheminée, toit à deux versants, façade */}
      <rect x={x + 104} y={haut - 34} width={12} height={26} fill={melanger("#8a4a3a", ciel.ombre[0], ciel.ombre[1])} />
      <path d={`M${x - 10} ${haut + 2} L${x + L / 2} ${haut - 40} L${x + L + 10} ${haut + 2} Z`} fill={toit} />
      {saison === "hiver" && <path d={`M${x - 8} ${haut - 1} L${x + L / 2} ${haut - 40} L${x + L + 8} ${haut - 1} L${x + L / 2} ${haut - 34} Z`} fill={neige} />}
      <rect x={x} y={haut} width={L} height={H} fill={mur} />
      {Array.from({ length: Math.floor(H / 7) }, (_, k) => <line key={k} x1={x} y1={haut + 7 * (k + 1)} x2={x + L} y2={haut + 7 * (k + 1)} stroke="#000" strokeOpacity={0.05} />)}
      {/* Fenêtres avec volets, porte et marche */}
      {[x + 14, x + 98].map((fx) => (
        <g key={fx}>
          {allume && <rect x={fx - 4} y={haut + 10} width={46} height={32} fill="#ffd97a" opacity={ciel.halo * 0.35} />}
          <rect x={fx} y={haut + 14} width={38} height={24} fill={vitre} stroke="#fff" strokeWidth={2} />
          <line x1={fx + 19} y1={haut + 14} x2={fx + 19} y2={haut + 38} stroke="#fff" strokeWidth={1.5} />
        </g>
      ))}
      <rect x={x + 63} y={sol - 40} width={24} height={40} rx={2} fill={melanger("#2f5d8a", ciel.ombre[0], ciel.ombre[1])} />
      <circle cx={x + 82} cy={sol - 20} r={1.6} fill="#e6c46a" />
      {allume && <circle cx={x + 75} cy={sol - 46} r={6} fill="#ffe08a" opacity={0.6} />}
      <rect x={x + 58} y={sol - 3} width={34} height={4} fill={melanger("#9a948a", ciel.ombre[0], ciel.ombre[1])} />
    </g>
  );
}

function Scene({ vehicules, vr, visuel, nom, cle, className, max }) {
  const router = useRouter();
  const ciel = cielDe(visuel.moment, visuel.saison);
  const neige = NEIGE[ciel.moment];
  const alea = graine(`chez-${cle}`);
  const montres = vehicules.slice(0, max);
  const reste = vehicules.length - montres.length;
  const P = vr ? 128 : 96; // place d'un véhicule dans l'entrée
  const SOL = vr ? 128 : 112;
  const H = SOL + 40;
  const xEntree = 210;
  const W = Math.max(xEntree + Math.max(1, montres.length) * P + (reste ? 54 : 24), 420);
  const teinte = (c) => melanger(c, ciel.ombre[0], ciel.ombre[1]);
  const pelouse = teinte(PELOUSES[visuel.saison] || PELOUSES.ete);
  const hauteurV = vr ? 48 : 30;
  const ouvrir = (v) => router.push(v.bonId ? `/bons/${v.bonId}` : "#vehicules");
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax meet" role="group" aria-label={`Chez ${nom} : ses véhicules`}
      style={{ display: "block", width: "100%", aspectRatio: `${W} / ${H}`, maxHeight: 210, overflow: "visible" }}
    >
      {/* Pelouse, entrée asphaltée, trottoir et rue */}
      <rect x={-2400} y={SOL - 6} width={W + 4800} height={H} fill={pelouse} />
      <rect x={xEntree - 8} y={SOL - 6} width={W - xEntree + 2400} height={26} fill={teinte("#5d5c63")} />
      <rect x={-2400} y={SOL + 20} width={W + 4800} height={6} fill={visuel.saison === "hiver" ? neige : teinte("#b9b4aa")} />
      <rect x={-2400} y={SOL + 26} width={W + 4800} height={H} fill={teinte("#4d4c53")} />
      {Array.from({ length: Math.ceil((W + 4800) / 44) }, (_, i) => -2400 + i * 44).map((x) => <rect key={x} x={x} y={SOL + 32} width={22} height={2} fill="#e9e4d4" opacity={0.35} />)}
      {[-150, -60, W + 50, W + 150].map((x) => <Arbre key={x} x={x} sol={SOL - 4} saison={visuel.saison} alea={alea} neige={neige} />)}
      <Maison x={34} sol={SOL - 4} ciel={ciel} saison={visuel.saison} neige={neige} alea={alea} />
      {/* Boîte aux lettres au nom du client */}
      <line x1={196} y1={SOL - 4} x2={196} y2={SOL - 26} stroke={teinte("#5a5048")} strokeWidth={2.4} />
      <rect x={188} y={SOL - 34} width={18} height={10} rx={4} fill={teinte("#3a3f47")} />
      <rect x={203} y={SOL - 36} width={2} height={6} fill="#d64534" />

      {montres.map((v, i) => {
        const cx = xEntree + i * P + P / 2;
        return (
          <g
            key={v.id} className="vehicule-atelier" role="link" tabIndex={0} aria-label={v.texte}
            onClick={() => ouvrir(v)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ouvrir(v); } }}
          >
            <title>{v.texte}</title>
            <rect x={cx - P / 2 + 4} y={SOL - 4} width={P - 8} height={22} fill="transparent" />
            {v.etat ? (
              <>
                {/* Parti à l'atelier : sa place vide, sa silhouette en pointillé */}
                <g opacity={0.38} style={{ filter: "grayscale(1) brightness(1.5)" }}>
                  <Vehicule v={v} x={cx} y={SOL + 8} sens={i % 2 ? -1 : 1} vr={vr} ciel={ciel} saison="ete" />
                </g>
                <text x={cx} y={SOL + 18.5} textAnchor="middle" fontSize={9} fontWeight={800} letterSpacing="0.06em" fill="#fff">À L&apos;ATELIER</text>
                <Pastille x={cx} y={SOL + 8 - hauteurV - 10} etat={v.etat} />
              </>
            ) : (
              <>
                <ellipse cx={cx} cy={SOL + 9} rx={P * 0.42} ry={3} fill="#000" opacity={0.2} />
                <Vehicule v={v} x={cx} y={SOL + 8} sens={i % 2 ? -1 : 1} vr={vr} ciel={ciel} saison={visuel.saison} dehors neige={neige} />
              </>
            )}
          </g>
        );
      })}
      {reste > 0 && (
        <text x={xEntree + montres.length * P + 8} y={SOL + 2} fontSize={12} fontWeight={800} fill="#fff" style={{ paintOrder: "stroke", stroke: "rgba(16,10,44,0.55)", strokeWidth: 3 }}>+{reste}</text>
      )}
    </svg>
  );
}

// Un véhicule en vignette (dossier des véhicules, historique des bons) : le
// même dessin et la même couleur que dans l'atelier, sur une tuile de ciel
export function TuileVehicule({ cle, vr, taille = 44 }) {
  const ciel = cielDe("jour", "ete");
  const vb = vr ? [-58, -52, 116, 56] : [-38, -34, 76, 37];
  return (
    <span aria-hidden="true" style={{ flexShrink: 0, width: taille, height: taille, borderRadius: 12, display: "inline-flex", alignItems: "flex-end", justifyContent: "center", overflow: "hidden", background: "linear-gradient(180deg, #bfe0f7 0%, #e9f4fb 68%, #8f939b 68%, #7a7e86 100%)", boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.06)" }}>
      <svg viewBox={vb.join(" ")} style={{ width: "88%", height: "auto", marginBottom: taille * 0.12, overflow: "visible" }}>
        <Vehicule v={{ cle }} x={0} y={0} vr={vr} ciel={ciel} saison="ete" />
      </svg>
    </span>
  );
}

export default function ChezLeClient({ vehicules, vr, visuel, nom, cle }) {
  return (
    <>
      <Scene vehicules={vehicules} vr={vr} visuel={visuel} nom={nom} cle={cle} className="scene-large" max={vr ? 3 : 4} />
      <Scene vehicules={vehicules} vr={vr} visuel={visuel} nom={nom} cle={cle} className="scene-etroite" max={2} />
    </>
  );
}
