"use client";

// En-tête des Soumissions : le bureau des estimés sous le ciel du moment —
// au mur, deux tableaux de liège, « En attente » et « Acceptées », chaque
// soumission épinglée en fiche (fichesTableaux, lib/soumissionsVisuel.js) :
// bande de la couleur de son état, numéro, prénom du client, montant ; un
// crochet vert si le client l'a approuvée en ligne, un ✕ rouge s'il l'a
// refusée, une enveloppe si elle attend sa réponse (orange : à relancer).
// Un clic sur un tableau le choisit dans la liste ; un clic sur une fiche
// montre sa soumission. Sur le bureau, la calculatrice affiche le taux
// d'acceptation des 90 derniers jours. 8 fiches par tableau au bureau, 4 au
// téléphone, « +N » au-delà.

import { cielDe, melanger, NEIGE, Arbre } from "../../../components/RueIllustree";
import { graine } from "@/lib/immobilierVisuel";
import { ETATS_SOUMISSION, VUES_SOUMISSIONS, FILTRE_RELANCER } from "@/lib/soumissionsVisuel";
import { argent } from "@/lib/format";

const L = 46; // largeur d'une fiche
const PAS = 54;
const RANG = 56;

function Fiche({ f, x, y, alea }) {
  const angle = (alea() - 0.5) * 7;
  const couleur = f.relancer ? FILTRE_RELANCER.couleur : ETATS_SOUMISSION[f.etat].couleur;
  const cx = x + L - 7;
  const cy = y + 9;
  return (
    <g transform={`rotate(${angle} ${x + L / 2} ${y})`}>
      <rect x={x + 1.5} y={y + 2.5} width={L} height={48} rx={2} fill="rgba(0,0,0,0.18)" />
      <rect x={x} y={y + 1} width={L} height={48} rx={2} fill="#fffdf6" stroke="#d8d1bf" strokeWidth={0.8} />
      <rect x={x} y={y + 1} width={L} height={8} rx={2} fill={couleur} />
      <circle cx={x + L / 2} cy={y + 2} r={3} fill="#d64545" stroke="#fff" strokeWidth={0.8} />
      <text x={x + L / 2} y={y + 20} textAnchor="middle" fontSize={9.5} fontWeight={900} fill="#2b2f36">{f.court.slice(0, 6)}</text>
      <text x={x + L / 2} y={y + 29} textAnchor="middle" fontSize={7} fontWeight={700} fill="#5a6068">{f.client.slice(0, 9)}</text>
      <text x={x + L / 2} y={y + 42} textAnchor="middle" fontSize={8} fontWeight={900} fill={ETATS_SOUMISSION[f.etat].vue === "ACCEPTEE" ? "#1d7a49" : "#2b2f36"}>{argent(f.montant, 0)}</text>
      {f.etat === "APPROUVEE" && (
        <g><circle cx={cx} cy={cy + 6} r={5} fill="#2f9e57" stroke="#fff" strokeWidth={1} /><path d={`M${cx - 2.4} ${cy + 6} l1.7 1.8 l3.2 -3.4`} stroke="#fff" strokeWidth={1.4} fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>
      )}
      {f.etat === "REFUSEE" && (
        <g><circle cx={cx} cy={cy + 6} r={5} fill="#d64545" stroke="#fff" strokeWidth={1} /><path d={`M${cx - 2} ${cy + 4} l4 4 M${cx + 2} ${cy + 4} l-4 4`} stroke="#fff" strokeWidth={1.3} strokeLinecap="round" /></g>
      )}
      {f.etat === "ENVOYEE" && (
        <g>
          <rect x={cx - 5} y={cy + 2.5} width={10} height={7} rx={1} fill={f.relancer ? FILTRE_RELANCER.couleur : "#3b74c9"} stroke="#fff" strokeWidth={0.8} />
          <path d={`M${cx - 5} ${cy + 2.5} l5 3.6 l5 -3.6`} stroke="#fff" strokeWidth={0.8} fill="none" />
        </g>
      )}
    </g>
  );
}

function Tableau({ vue, fiches, x, y, colonnes, rangees, choisi, teinte, alea, onVue, onFiche }) {
  const V = VUES_SOUMISSIONS[vue];
  const largeur = colonnes * PAS + 18;
  const hauteur = rangees * RANG + 22;
  const max = colonnes * rangees;
  const montrees = fiches.slice(0, fiches.length > max ? max - 1 : max);
  const reste = fiches.length - montrees.length;
  const choisir = () => onVue(vue);
  return (
    <g className="vehicule-atelier" role="button" tabIndex={0} aria-pressed={choisi} aria-label={`${V.libelle} : ${fiches.length} soumission${fiches.length > 1 ? "s" : ""}`}
      onClick={choisir} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choisir(); } }}
      style={{ opacity: choisi ? 1 : 0.78 }}>
      <title>{`${V.libelle} — ${fiches.length} soumission${fiches.length > 1 ? "s" : ""}`}</title>
      {choisi && <rect x={x - 6} y={y - 6} width={largeur + 12} height={hauteur + 12} rx={8} fill="none" stroke="#fff" strokeWidth={3} opacity={0.95} />}
      <rect x={x} y={y} width={largeur} height={hauteur} rx={4} fill={teinte("#8a5a3a")} />
      <rect x={x + 5} y={y + 5} width={largeur - 10} height={hauteur - 10} rx={2} fill={teinte("#c9a06a")} />
      {Array.from({ length: 26 }, (_, i) => <circle key={i} cx={x + 8 + alea() * (largeur - 16)} cy={y + 8 + alea() * (hauteur - 16)} r={0.9} fill={teinte("#a97f4c")} />)}
      {/* Plaque du tableau */}
      <rect x={x + largeur / 2 - 58} y={y - 11} width={116} height={19} rx={5} fill={V.couleur} stroke="#fff" strokeWidth={choisi ? 1.6 : 0.8} />
      <text x={x + largeur / 2} y={y + 2.5} textAnchor="middle" fontSize={9.5} fontWeight={900} fill="#fff" letterSpacing="0.06em">{V.libelle.toUpperCase()} · {fiches.length}</text>
      {fiches.length === 0 && <text x={x + largeur / 2} y={y + hauteur / 2 + 4} textAnchor="middle" fontSize={10} fontWeight={700} fill={teinte("#6e4f2c")}>{vue === "ATTENTE" ? "Rien en attente" : "Aucune encore"}</text>}
      {montrees.map((f, i) => {
        const fx = x + 10 + (i % colonnes) * PAS;
        const fy = y + 14 + Math.floor(i / colonnes) * RANG;
        const ouvrir = (e) => { e.stopPropagation(); onFiche(f.id, vue); };
        return (
          <g key={f.id} role="link" tabIndex={0} aria-label={f.texte} style={{ cursor: "pointer" }}
            onClick={ouvrir} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ouvrir(e); } }}>
            <title>{f.texte}</title>
            <Fiche f={f} x={fx} y={fy} alea={alea} />
          </g>
        );
      })}
      {reste > 0 && (
        <text x={x + 10 + (montrees.length % colonnes) * PAS + L / 2} y={y + 14 + Math.floor(montrees.length / colonnes) * RANG + 30} textAnchor="middle" fontSize={13} fontWeight={900} fill="#fff" style={{ paintOrder: "stroke", stroke: "rgba(60,35,10,0.6)", strokeWidth: 3 }}>+{reste}</text>
      )}
    </g>
  );
}

function Scene({ fiches, vue, taux, visuel, nomEntreprise, className, colonnes, onVue, onFiche }) {
  const ciel = cielDe(visuel.moment, visuel.saison);
  const neige = NEIGE[ciel.moment];
  const alea = graine("tableau-soumissions");
  const teinte = (c) => melanger(c, ciel.ombre[0], ciel.ombre[1]);
  const rangees = 2;
  const largeurTableau = colonnes * PAS + 18;
  const ecart = colonnes > 2 ? 46 : 22;
  const marge = colonnes > 2 ? 44 : 26;
  const W = marge * 2 + largeurTableau * 2 + ecart;
  const haut = 34;
  const yTableau = haut + 30;
  const SOL = yTableau + rangees * RANG + 22 + 40;
  const H = SOL + 22;
  const allume = ciel.halo > 0;
  const xCalc = W / 2 - 26;
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax meet" role="group" aria-label="Le bureau des soumissions : en attente et acceptées"
      style={{ display: "block", width: "100%", aspectRatio: `${W} / ${H}`, maxHeight: 270, overflow: "visible" }}
    >
      <rect x={-2400} y={SOL - 2} width={W + 4800} height={H} fill={visuel.saison === "hiver" ? neige : teinte("#b9b4aa")} />
      {[-120, -40, W + 40, W + 120].map((x) => <Arbre key={x} x={x} sol={SOL - 2} saison={visuel.saison} alea={alea} neige={neige} />)}
      {/* Le bureau en coupe : mur, toit, enseigne */}
      <rect x={14} y={haut} width={W - 28} height={SOL - haut} fill={teinte("#ece6da")} />
      <rect x={10} y={haut - 9} width={W - 20} height={10} fill={teinte("#7c838c")} />
      {visuel.saison === "hiver" && <rect x={9} y={haut - 13} width={W - 18} height={5} rx={2.5} fill={neige} />}
      <rect x={W / 2 - 74} y={haut - 28} width={148} height={17} rx={4} style={{ fill: "var(--marque, #e07338)" }} />
      <text x={W / 2} y={haut - 16} textAnchor="middle" fontSize={9.5} fontWeight={900} fill="#fff" letterSpacing="0.1em" style={{ textTransform: "uppercase" }}>{String(nomEntreprise || "Soumissions").slice(0, 22)}</text>
      {allume && <rect x={14} y={haut} width={W - 28} height={SOL - haut} fill="#ffe9b0" opacity={ciel.halo * 0.18} />}
      <Tableau vue="ATTENTE" fiches={fiches.ATTENTE} x={marge} y={yTableau} colonnes={colonnes} rangees={rangees} choisi={vue !== "ACCEPTEE"} teinte={teinte} alea={alea} onVue={onVue} onFiche={onFiche} />
      <Tableau vue="ACCEPTEE" fiches={fiches.ACCEPTEE} x={marge + largeurTableau + ecart} y={yTableau} colonnes={colonnes} rangees={rangees} choisi={vue !== "ATTENTE"} teinte={teinte} alea={alea} onVue={onVue} onFiche={onFiche} />
      {/* Le bureau : la calculatrice du taux d'acceptation, la lampe, la tasse */}
      <rect x={14} y={SOL - 26} width={W - 28} height={24} fill={teinte("#8a5a3a")} />
      <rect x={10} y={SOL - 30} width={W - 20} height={6} rx={2} fill={teinte("#b07a4c")} />
      <g>
        <title>{taux ? `${taux.pourcent} % des soumissions des 90 derniers jours sont acceptées` : "Taux d'acceptation"}</title>
        <rect x={xCalc} y={SOL - 66} width={52} height={36} rx={4} fill={teinte("#3a3f47")} />
        <rect x={xCalc + 5} y={SOL - 62} width={42} height={14} rx={2} fill="#0f2a1c" />
        <text x={xCalc + 26} y={SOL - 51.5} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#7ee2a0" fontFamily="ui-monospace, monospace">{taux ? `${taux.pourcent} %` : "—"}</text>
        {[0, 1, 2, 3].map((k) => <rect key={k} x={xCalc + 6 + k * 10.5} y={SOL - 44} width={8} height={4} rx={1} fill={teinte("#8d939b")} />)}
        <text x={xCalc + 26} y={SOL - 33} textAnchor="middle" fontSize={5.5} fontWeight={800} fill="#cfd3d8" letterSpacing="0.06em">ACCEPTÉES</text>
      </g>
      <g>
        <path d={`M${xCalc - 34} ${SOL - 30} l6 -30 l10 0`} stroke={teinte("#5a6068")} strokeWidth={2.2} fill="none" />
        <path d={`M${xCalc - 22} ${SOL - 66} l14 0 l-4 10 l-14 0 z`} fill={teinte("#d4b23a")} />
        {allume && <path d={`M${xCalc - 23} ${SOL - 56} l12 0 l12 24 l-38 0 z`} fill="#ffe9a0" opacity={0.35} />}
      </g>
      <g>
        <rect x={xCalc + 66} y={SOL - 44} width={13} height={14} rx={2} fill="#fffdf6" stroke={teinte("#cfc8b6")} />
        <path d={`M${xCalc + 79} ${SOL - 40} a4 4 0 0 1 0 7`} stroke={teinte("#cfc8b6")} strokeWidth={1.5} fill="none" />
        <rect x={xCalc + 66} y={SOL - 44} width={13} height={3} fill="var(--marque, #e07338)" />
      </g>
    </svg>
  );
}

// fiches : fichesTableaux(…) ; vue : ATTENTE | ACCEPTEE | TOUTES ; taux :
// { pourcent } ou null ; onVue(vue) ; onFiche(id, vue)
export default function TableauSoumissions(props) {
  return (
    <div style={{ padding: "0 8px" }}>
      <Scene {...props} className="scene-large" colonnes={4} />
      <Scene {...props} className="scene-etroite" colonnes={2} />
    </div>
  );
}
