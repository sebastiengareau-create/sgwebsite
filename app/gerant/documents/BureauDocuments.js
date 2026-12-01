"use client";

// En-tête des Documents : le bureau sous le ciel du moment — un classeur
// par destinataire (employés en bleu, clients en vert ; tiroirsClasseur,
// lib/documentsVisuel.js), son tiroir du haut ouvert avec un dossier par
// modèle de lettre, l'onglet à son nom (les plus utilisés devant) ; un clic
// sur un classeur choisit ses lettres dans la liste, un clic sur un onglet
// montre le modèle. Sur le bureau, l'imprimante sort une lettre ; à droite,
// le bac des envois avec les courriels du mois (un clic : l'historique).
// 4 dossiers par classeur au bureau, 3 au téléphone, « +N » au-delà.

import { cielDe, melanger, NEIGE, Arbre } from "../../components/RueIllustree";
import { graine } from "@/lib/immobilierVisuel";

const LC = 120; // largeur d'un classeur
const ONGLET = 52;

function Classeur({ t, x, sol, haut, max, choisi, teinte, onTiroir, onModele }) {
  const montres = t.onglets.slice(0, t.onglets.length > max ? max - 1 : max);
  const reste = t.onglets.length - montres.length;
  const yTop = haut;
  const hTiroir = (sol - yTop - 10) / 2;
  const clair = melanger(t.couleur, "#ffffff", 0.55);
  const choisir = () => onTiroir(t.destinataire);
  return (
    <g className="vehicule-atelier" role="button" tabIndex={0} aria-pressed={choisi} aria-label={`Lettres aux ${t.libelle} : ${t.n} modèle${t.n > 1 ? "s" : ""}`}
      onClick={choisir} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choisir(); } }}>
      <title>{`Lettres aux ${t.libelle} — ${t.n} modèle${t.n > 1 ? "s" : ""}`}</title>
      {choisi && <rect x={x - 6} y={yTop - 40} width={LC + 12} height={sol - yTop + 44} rx={6} fill="none" stroke="#fff" strokeWidth={2.5} />}
      {/* Les dossiers qui dépassent du tiroir ouvert, un par modèle */}
      {/* Les plus utilisés devant (rangée basse), les suivants derrière ; on
          dessine l'arrière d'abord, sans que les dossiers se cachent */}
      {montres.map((o, i) => ({ o, i })).reverse().map(({ o, i }) => {
        const devant = i < 2;
        const ox = x + (devant ? 6 : 10) + (i % 2) * (ONGLET + 4);
        const oy = yTop - (devant ? 16 : 30);
        const ouvrir = (e) => { e.stopPropagation(); onModele(o.id); };
        return (
          <g key={o.id} role="link" tabIndex={0} aria-label={`Modèle : ${o.nom}`} style={{ cursor: "pointer" }}
            onClick={ouvrir} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ouvrir(e); } }}>
            <title>{o.nom}</title>
            <rect x={ox} y={oy + 10} width={ONGLET + 2} height={devant ? 16 : 6} fill={teinte(devant ? "#e9d9a6" : "#dcc98e")} stroke={teinte("#b9a462")} strokeWidth={0.6} />
            <path d={`M${ox + 3} ${oy + 10} l3 -10 h${ONGLET - 10} l3 10 z`} fill={devant ? t.couleur : clair} stroke="#fff" strokeWidth={0.6} />
            <text x={ox + ONGLET / 2 + 1} y={oy + 7.6} textAnchor="middle" fontSize={6.8} fontWeight={800} fill={devant ? "#fff" : "#1d2430"}>{o.nom.length > 13 ? `${o.nom.slice(0, 12)}…` : o.nom}</text>
          </g>
        );
      })}
      {/* « +N » : un dossier de plus, à la place suivante — un clic montre les lettres du classeur */}
      {reste > 0 && (() => {
        const i = montres.length;
        const devant = i < 2;
        const ox = x + (devant ? 6 : 10) + (i % 2) * (ONGLET + 4);
        const oy = yTop - (devant ? 16 : 30);
        return (
          <g aria-hidden="true">
            <path d={`M${ox + 3} ${oy + 10} l3 -10 h${ONGLET - 10} l3 10 z`} fill={teinte("#c9ced4")} stroke="#fff" strokeWidth={0.6} />
            <text x={ox + ONGLET / 2 + 1} y={oy + 7.8} textAnchor="middle" fontSize={7.5} fontWeight={900} fill="#3a3f47">+{reste} autre{reste > 1 ? "s" : ""}</text>
          </g>
        );
      })()}
      {t.n === 0 && <text x={x + LC / 2} y={yTop - 8} textAnchor="middle" fontSize={8} fontWeight={700} fill="#fff" style={{ paintOrder: "stroke", stroke: "rgba(16,10,44,0.55)", strokeWidth: 3 }}>vide</text>}
      {/* Le meuble : le tiroir du haut ouvert, celui du bas fermé */}
      <rect x={x - 2} y={yTop - 4} width={LC + 4} height={8} rx={2} fill={teinte("#3a3f47")} />
      <rect x={x} y={yTop} width={LC} height={sol - yTop} rx={3} fill={teinte("#9aa3ad")} stroke={teinte("#6b7480")} strokeWidth={1} />
      {[0, 1].map((k) => {
        const ty = yTop + 4 + k * (hTiroir + 2);
        return (
          <g key={k}>
            <rect x={x + 5} y={ty} width={LC - 10} height={hTiroir - 2} rx={2} fill={teinte(k ? "#a9b2bc" : "#b4bcc5")} stroke={teinte("#7d8691")} strokeWidth={0.8} />
            <rect x={x + LC / 2 - 14} y={ty + hTiroir - 14} width={28} height={5} rx={2.5} fill={teinte("#5a6068")} />
          </g>
        );
      })}
      {/* La plaque du classeur */}
      <rect x={x + 12} y={yTop + 10} width={LC - 24} height={22} rx={3} fill={t.couleur} stroke="#fff" strokeWidth={choisi ? 1.4 : 0.8} />
      <text x={x + LC / 2} y={yTop + 19} textAnchor="middle" fontSize={7.5} fontWeight={900} fill="#fff" letterSpacing="0.06em">{t.libelle.toUpperCase()}</text>
      <text x={x + LC / 2} y={yTop + 28.5} textAnchor="middle" fontSize={7.5} fontWeight={800} fill="#fff">{t.n} modèle{t.n > 1 ? "s" : ""}</text>
    </g>
  );
}

function Scene({ tiroirs, envoisMois, choisi, visuel, nomEntreprise, className, max, bureau, onTiroir, onModele, onHistorique }) {
  const ciel = cielDe(visuel.moment, visuel.saison);
  const neige = NEIGE[ciel.moment];
  const alea = graine("bureau-documents");
  const teinte = (c) => melanger(c, ciel.ombre[0], ciel.ombre[1]);
  const haut = 34;
  const SOL = haut + 168;
  const H = SOL + 22;
  const largeurClasseurs = tiroirs.length * LC + (tiroirs.length - 1) * 18;
  const largeurBureau = bureau ? 190 : 0;
  const W = 40 + largeurClasseurs + 24 + largeurBureau + 92 + 30;
  const x0 = 34;
  const xBureau = x0 + largeurClasseurs + 24;
  const xBac = xBureau + largeurBureau + (bureau ? 8 : 0);
  const yClasseur = SOL - 96;
  const allume = ciel.halo > 0;
  const lignes = [0, 1, 2, 3, 4];
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax meet" role="group" aria-label="Le bureau des documents : les modèles de lettres et les envois"
      style={{ display: "block", width: "100%", aspectRatio: `${W} / ${H}`, maxHeight: 270, overflow: "visible" }}
    >
      <rect x={-2400} y={SOL - 2} width={W + 4800} height={H} fill={visuel.saison === "hiver" ? neige : teinte("#b9b4aa")} />
      {[-120, -40, W + 40, W + 120].map((x) => <Arbre key={x} x={x} sol={SOL - 2} saison={visuel.saison} alea={alea} neige={neige} />)}
      {/* Le bureau en coupe : mur, toit, enseigne */}
      <rect x={12} y={haut} width={W - 24} height={SOL - haut} fill={teinte("#ece6da")} />
      <rect x={8} y={haut - 9} width={W - 16} height={10} fill={teinte("#7c838c")} />
      {visuel.saison === "hiver" && <rect x={7} y={haut - 13} width={W - 14} height={5} rx={2.5} fill={neige} />}
      <rect x={W / 2 - 74} y={haut - 28} width={148} height={17} rx={4} style={{ fill: "var(--marque, #e07338)" }} />
      <text x={W / 2} y={haut - 16} textAnchor="middle" fontSize={9.5} fontWeight={900} fill="#fff" letterSpacing="0.1em" style={{ textTransform: "uppercase" }}>{String(nomEntreprise || "Documents").slice(0, 22)}</text>
      {allume && <rect x={12} y={haut} width={W - 24} height={SOL - haut} fill="#ffe9b0" opacity={ciel.halo * 0.18} />}
      {/* Un cadre au mur */}
      {bureau && (
        <g>
          <rect x={xBureau + 60} y={haut + 18} width={70} height={46} rx={2} fill={teinte("#8a5a3a")} />
          <rect x={xBureau + 65} y={haut + 23} width={60} height={36} fill={teinte("#cfe3f2")} />
          <path d={`M${xBureau + 65} ${haut + 59} l18 -16 l12 10 l10 -8 l20 14 z`} fill={teinte("#7fb07a")} />
          <circle cx={xBureau + 112} cy={haut + 31} r={4} fill={teinte("#f2c94c")} />
        </g>
      )}
      {tiroirs.map((t, i) => (
        <Classeur key={t.destinataire} t={t} x={x0 + i * (LC + 18)} sol={SOL - 2} haut={yClasseur} max={max} choisi={choisi === t.destinataire}
          teinte={teinte} onTiroir={onTiroir} onModele={onModele} />
      ))}
      {/* Le bureau et l'imprimante qui sort une lettre */}
      {bureau && (
        <g aria-hidden="true">
          <rect x={xBureau} y={SOL - 52} width={largeurBureau} height={7} rx={2} fill={teinte("#b07a4c")} />
          <rect x={xBureau + 8} y={SOL - 45} width={8} height={43} fill={teinte("#8a5a3a")} />
          <rect x={xBureau + largeurBureau - 16} y={SOL - 45} width={8} height={43} fill={teinte("#8a5a3a")} />
          <rect x={xBureau + 30} y={SOL - 98} width={50} height={34} rx={2} fill="#fffdf6" stroke={teinte("#d8d1bf")} strokeWidth={0.8} />
          <rect x={xBureau + 36} y={SOL - 93} width={22} height={3} rx={1} style={{ fill: "var(--marque, #e07338)" }} />
          {lignes.map((k) => <rect key={k} x={xBureau + 36} y={SOL - 86 + k * 4.4} width={38 - (k % 3) * 7} height={1.6} rx={0.8} fill="#cfc8b6" />)}
          <rect x={xBureau + 20} y={SOL - 72} width={70} height={20} rx={4} fill={teinte("#3a3f47")} />
          <rect x={xBureau + 26} y={SOL - 66} width={58} height={4} rx={2} fill={teinte("#22262b")} />
          <circle cx={xBureau + 82} cy={SOL - 58} r={2} fill="#7ee2a0" />
          {/* La lampe et la tasse */}
          <path d={`M${xBureau + 130} ${SOL - 52} l6 -34 l14 0`} stroke={teinte("#5a6068")} strokeWidth={2.2} fill="none" />
          <path d={`M${xBureau + 144} ${SOL - 92} l16 0 l-4 11 l-16 0 z`} fill={teinte("#d4b23a")} />
          {allume && <path d={`M${xBureau + 143} ${SOL - 81} l14 0 l14 29 l-42 0 z`} fill="#ffe9a0" opacity={0.35} />}
          <rect x={xBureau + 160} y={SOL - 66} width={13} height={14} rx={2} fill="#fffdf6" stroke={teinte("#cfc8b6")} />
          <rect x={xBureau + 160} y={SOL - 66} width={13} height={3} style={{ fill: "var(--marque, #e07338)" }} />
        </g>
      )}
      {/* Le bac des envois : les courriels du mois */}
      <g className="vehicule-atelier" role="link" tabIndex={0} aria-label={`${envoisMois} courriel${envoisMois > 1 ? "s" : ""} envoyé${envoisMois > 1 ? "s" : ""} ce mois-ci — voir l'historique`}
        onClick={onHistorique} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onHistorique(); } }}>
        <title>{`${envoisMois} courriel${envoisMois > 1 ? "s" : ""} envoyé${envoisMois > 1 ? "s" : ""} ce mois-ci — historique`}</title>
        <rect x={xBac + 8} y={SOL - 46} width={8} height={44} fill={teinte("#6b7078")} />
        <rect x={xBac + 60} y={SOL - 46} width={8} height={44} fill={teinte("#6b7078")} />
        <rect x={xBac} y={SOL - 52} width={76} height={8} rx={2} fill={teinte("#7c838c")} />
        {Array.from({ length: Math.min(5, Math.max(envoisMois ? 1 : 0, Math.ceil(envoisMois / 4))) }, (_, k) => (
          <g key={k} transform={`rotate(${(k % 2 ? 4 : -3)} ${xBac + 38} ${SOL - 58 - k * 6})`}>
            <rect x={xBac + 14} y={SOL - 64 - k * 6} width={48} height={12} rx={1.5} fill="#fdf7ea" stroke="#d8cdb4" strokeWidth={0.6} />
            <path d={`M${xBac + 14} ${SOL - 64 - k * 6} l24 7 l24 -7`} fill="none" stroke="#d8cdb4" strokeWidth={0.6} />
          </g>
        ))}
        <rect x={xBac + 4} y={SOL - 96} width={68} height={22} rx={5} fill="#2f6b45" />
        <text x={xBac + 38} y={SOL - 86} textAnchor="middle" fontSize={9} fontWeight={900} fill="#fff">✉ {envoisMois}</text>
        <text x={xBac + 38} y={SOL - 78} textAnchor="middle" fontSize={5.6} fontWeight={800} fill="#d6f0de" letterSpacing="0.06em">CE MOIS-CI</text>
      </g>
    </svg>
  );
}

// tiroirs : tiroirsClasseur(…) ; envoisMois : courriels envoyés ce mois-ci ;
// choisi : destinataire choisi dans la liste ; onTiroir(d), onModele(id), onHistorique()
export default function BureauDocuments(props) {
  return (
    <div style={{ padding: "0 8px" }}>
      <Scene {...props} className="scene-large" max={4} bureau />
      <Scene {...props} className="scene-etroite" max={3} bureau={false} />
    </div>
  );
}
