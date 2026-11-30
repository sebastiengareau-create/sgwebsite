"use client";

// En-tête de l'onglet Factures : le bureau de la facturation sous le ciel du
// moment — au mur, l'échéancier, un tableau blanc en quatre colonnes selon
// l'âge des factures impayées (0 à 30 jours, 31 à 60, 61 à 90, plus de 90 —
// fichesEcheancier, lib/facturesVisuel.js), chaque facture aimantée en fiche
// : bande de la couleur de sa tranche, numéro, prénom du client, solde, âge
// en jours, « ½ » bleu si une partie est déjà payée. Un clic sur une colonne
// choisit sa tranche dans la liste ; un clic sur une fiche montre sa
// facture. Sur le bureau, la caisse affiche ce qui a été encaissé ce mois-ci
// et la pique, les factures de ce mois-ci déjà payées (un clic : les
// Payées).
// 6 fiches par colonne au bureau, 2 au téléphone, « +N » au-delà.

import { cielDe, melanger, NEIGE, Arbre } from "../../components/RueIllustree";
import { graine } from "@/lib/immobilierVisuel";
import { TRANCHES_AGE, ORDRE_TRANCHES } from "@/lib/facturesVisuel";
import { argent } from "@/lib/format";

const L = 46; // largeur d'une fiche
const HF = 50; // hauteur d'une fiche
const PAS = 52;
const RANG = 57;
const ECART = 10;
const MOIS_COURT = new Intl.DateTimeFormat("fr-CA", { month: "short", timeZone: "America/Toronto" });

function Fiche({ f, x, y, couleur, alea }) {
  const angle = (alea() - 0.5) * 5;
  return (
    <g transform={`rotate(${angle} ${x + L / 2} ${y})`}>
      <rect x={x + 1.5} y={y + 2.5} width={L} height={HF} rx={2} fill="rgba(0,0,0,0.16)" />
      <rect x={x} y={y + 1} width={L} height={HF} rx={2} fill="#fffdf6" stroke="#d8d1bf" strokeWidth={0.8} />
      <rect x={x} y={y + 1} width={L} height={8} rx={2} fill={couleur} />
      <circle cx={x + L / 2} cy={y + 2} r={3.4} fill="#3a3f47" stroke="#fff" strokeWidth={0.8} />
      <text x={x + L / 2} y={y + 20} textAnchor="middle" fontSize={9.5} fontWeight={900} fill="#2b2f36">{f.court.slice(0, 6)}</text>
      <text x={x + L / 2} y={y + 29} textAnchor="middle" fontSize={7} fontWeight={700} fill="#5a6068">{f.client.slice(0, 9)}</text>
      <text x={x + L / 2} y={y + 40} textAnchor="middle" fontSize={8} fontWeight={900} fill="#2b2f36">{argent(f.solde, 0)}</text>
      <text x={x + L / 2} y={y + 48} textAnchor="middle" fontSize={6.5} fontWeight={800} fill={couleur}>{f.jours} j</text>
      {f.partiel && (
        <g>
          <circle cx={x + L - 6} cy={y + 15} r={5} fill="#3b74c9" stroke="#fff" strokeWidth={1} />
          <text x={x + L - 6} y={y + 17.6} textAnchor="middle" fontSize={7} fontWeight={900} fill="#fff">½</text>
        </g>
      )}
    </g>
  );
}

function Colonne({ cle, fiches, total, x, y, colonnes, rangees, choisie, teinte, alea, onTranche, onFiche }) {
  const T = TRANCHES_AGE[cle];
  const largeur = colonnes * PAS + ECART - 4;
  const max = colonnes * rangees;
  const montrees = fiches.slice(0, fiches.length > max ? max - 1 : max);
  const reste = fiches.length - montrees.length;
  const hauteur = 40 + rangees * RANG;
  const choisir = () => onTranche(cle);
  const texte = `${T.libelle} : ${fiches.length} facture${fiches.length > 1 ? "s" : ""}, ${argent(total)}`;
  return (
    <g className="vehicule-atelier" role="button" tabIndex={0} aria-pressed={choisie} aria-label={texte}
      onClick={choisir} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choisir(); } }}>
      <title>{texte}</title>
      <rect x={x} y={y} width={largeur} height={hauteur} rx={3} fill={choisie ? `${T.couleur}1f` : "transparent"} stroke={choisie ? T.couleur : "none"} strokeWidth={2} />
      {/* En-tête de la colonne : la tranche et son total */}
      <rect x={x + 2} y={y + 3} width={largeur - 4} height={17} rx={4} fill={T.couleur} />
      <text x={x + largeur / 2} y={y + 15} textAnchor="middle" fontSize={9} fontWeight={900} fill="#fff" letterSpacing="0.04em">{T.court.toUpperCase()} · {fiches.length}</text>
      <text x={x + largeur / 2} y={y + 32} textAnchor="middle" fontSize={9.5} fontWeight={900} fill={fiches.length ? T.couleur : teinte("#9aa0a8")} style={{ paintOrder: "stroke", stroke: "#fff", strokeWidth: 3 }}>{fiches.length ? argent(total, 0) : "—"}</text>
      {montrees.map((f, i) => {
        const fx = x + (largeur - colonnes * PAS + (PAS - L)) / 2 + (i % colonnes) * PAS;
        const fy = y + 40 + Math.floor(i / colonnes) * RANG;
        const ouvrir = (e) => { e.stopPropagation(); onFiche(f.id); };
        return (
          <g key={f.id} role="link" tabIndex={0} aria-label={f.texte} style={{ cursor: "pointer" }}
            onClick={ouvrir} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ouvrir(e); } }}>
            <title>{f.texte}</title>
            <Fiche f={f} x={fx} y={fy} couleur={T.couleur} alea={alea} />
          </g>
        );
      })}
      {reste > 0 && (() => {
        const i = montrees.length;
        const fx = x + (largeur - colonnes * PAS + (PAS - L)) / 2 + (i % colonnes) * PAS;
        const fy = y + 40 + Math.floor(i / colonnes) * RANG;
        return <text x={fx + L / 2} y={fy + 30} textAnchor="middle" fontSize={13} fontWeight={900} fill={T.couleur}>+{reste}</text>;
      })()}
    </g>
  );
}

function Scene({ fiches, resume, tranche, visuel, nomEntreprise, maintenant, className, colonnes, onTranche, onFiche, onPayees }) {
  const ciel = cielDe(visuel.moment, visuel.saison);
  const neige = NEIGE[ciel.moment];
  const alea = graine("echeancier-factures");
  const teinte = (c) => melanger(c, ciel.ombre[0], ciel.ombre[1]);
  // Deux rangées de fiches au plus ; une seule quand elle suffit
  const rangees = Math.min(2, Math.max(1, ...ORDRE_TRANCHES.map((t) => Math.ceil(fiches[t].length / colonnes))));
  const largeurColonne = colonnes * PAS + ECART - 4;
  const largeurTableau = 4 * largeurColonne + 3 * ECART + 20;
  const marge = colonnes > 1 ? 44 : 22;
  const W = marge * 2 + largeurTableau;
  const haut = 34;
  const yTableau = haut + 26;
  const hauteurTableau = 40 + rangees * RANG + 14;
  const SOL = yTableau + hauteurTableau + 86; // la caisse et la pique sous le tableau
  const H = SOL + 22;
  const allume = ciel.halo > 0;
  const aucune = ORDRE_TRANCHES.every((t) => fiches[t].length === 0);
  const xCaisse = W / 2 + (colonnes > 1 ? 40 : 10);
  const xPique = xCaisse - (colonnes > 1 ? 70 : 52);
  const payees = resume.moisPayees ? Math.min(6, Math.max(1, Math.round(resume.moisPayees / 2))) : 0;
  const mois = MOIS_COURT.format(maintenant).replace(".", "").toUpperCase();
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax meet" role="group" aria-label="Le bureau de la facturation : l'échéancier des factures impayées"
      style={{ display: "block", width: "100%", aspectRatio: `${W} / ${H}`, maxHeight: 300, overflow: "visible" }}
    >
      <rect x={-2400} y={SOL - 2} width={W + 4800} height={H} fill={visuel.saison === "hiver" ? neige : teinte("#b9b4aa")} />
      {[-120, -40, W + 40, W + 120].map((x) => <Arbre key={x} x={x} sol={SOL - 2} saison={visuel.saison} alea={alea} neige={neige} />)}
      {/* Le bureau en coupe : mur, toit, enseigne */}
      <rect x={14} y={haut} width={W - 28} height={SOL - haut} fill={teinte("#ece6da")} />
      <rect x={10} y={haut - 9} width={W - 20} height={10} fill={teinte("#7c838c")} />
      {visuel.saison === "hiver" && <rect x={9} y={haut - 13} width={W - 18} height={5} rx={2.5} fill={neige} />}
      <rect x={W / 2 - 74} y={haut - 28} width={148} height={17} rx={4} style={{ fill: "var(--marque, #e07338)" }} />
      <text x={W / 2} y={haut - 16} textAnchor="middle" fontSize={9.5} fontWeight={900} fill="#fff" letterSpacing="0.1em" style={{ textTransform: "uppercase" }}>{String(nomEntreprise || "Facturation").slice(0, 22)}</text>
      {allume && <rect x={14} y={haut} width={W - 28} height={SOL - haut} fill="#ffe9b0" opacity={ciel.halo * 0.18} />}
      {/* L'échéancier : un tableau blanc au cadre d'aluminium */}
      <rect x={marge} y={yTableau} width={largeurTableau} height={hauteurTableau} rx={4} fill={teinte("#a9b0b8")} />
      <rect x={marge + 4} y={yTableau + 4} width={largeurTableau - 8} height={hauteurTableau - 8} rx={2} fill={teinte("#f7f8f8")} />
      <rect x={W / 2 - 52} y={yTableau - 9} width={104} height={16} rx={4} fill={teinte("#3a3f47")} />
      <text x={W / 2} y={yTableau + 2.5} textAnchor="middle" fontSize={8.5} fontWeight={900} fill="#fff" letterSpacing="0.12em">ÉCHÉANCIER</text>
      {ORDRE_TRANCHES.map((cle, i) => (
        <Colonne key={cle} cle={cle} fiches={fiches[cle]} total={resume.tranches[cle].total}
          x={marge + 10 + i * (largeurColonne + ECART)} y={yTableau + 10} colonnes={colonnes} rangees={rangees}
          choisie={tranche === cle} teinte={teinte} alea={alea} onTranche={onTranche} onFiche={onFiche} />
      ))}
      {aucune && (
        <g pointerEvents="none">
          <rect x={W / 2 - 70} y={yTableau + hauteurTableau / 2 + 2} width={140} height={22} rx={6} fill="#fff" stroke="#2f9e57" strokeWidth={1.2} />
          <text x={W / 2} y={yTableau + hauteurTableau / 2 + 17} textAnchor="middle" fontSize={10.5} fontWeight={900} fill="#2f9e57">✓ Tout est payé</text>
        </g>
      )}
      {/* Le rebord du tableau et ses crayons */}
      <rect x={marge + 6} y={yTableau + hauteurTableau - 2} width={largeurTableau - 12} height={5} rx={1.5} fill={teinte("#8d939b")} />
      <rect x={marge + 24} y={yTableau + hauteurTableau - 4} width={16} height={3} rx={1.5} fill="#d64545" />
      <rect x={marge + 44} y={yTableau + hauteurTableau - 4} width={16} height={3} rx={1.5} fill="#2f9e57" />
      {/* Le bureau : la pique des factures payées, la caisse, la tasse */}
      <rect x={14} y={SOL - 26} width={W - 28} height={24} fill={teinte("#8a5a3a")} />
      <rect x={10} y={SOL - 30} width={W - 20} height={6} rx={2} fill={teinte("#b07a4c")} />
      <g className="vehicule-atelier" role="button" tabIndex={0} aria-label={`${resume.moisPayees} facture${resume.moisPayees > 1 ? "s" : ""} de ce mois-ci payée${resume.moisPayees > 1 ? "s" : ""} — voir les payées`}
        onClick={onPayees} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPayees(); } }}>
        <title>{`${resume.moisPayees} facture${resume.moisPayees > 1 ? "s" : ""} de ce mois-ci payée${resume.moisPayees > 1 ? "s" : ""}`}</title>
        <rect x={xPique - 20} y={SOL - 72} width={40} height={44} fill="transparent" />
        <ellipse cx={xPique} cy={SOL - 31} rx={13} ry={3} fill={teinte("#5a6068")} />
        {Array.from({ length: payees }, (_, k) => (
          <rect key={k} x={xPique - 12} y={SOL - 37 - k * 3.4} width={24} height={2.6} rx={0.6} fill={k % 2 ? "#f4f1e8" : "#fffdf6"} stroke="#d8d1bf" strokeWidth={0.5}
            transform={`rotate(${(k % 3 - 1) * 6} ${xPique} ${SOL - 36 - k * 3.4})`} />
        ))}
        <line x1={xPique} y1={SOL - 32} x2={xPique} y2={SOL - 66} stroke={teinte("#5a6068")} strokeWidth={1.6} strokeLinecap="round" />
        <rect x={xPique - 15} y={SOL - 81} width={30} height={12} rx={3} fill="#2f9e57" />
        <text x={xPique} y={SOL - 72.3} textAnchor="middle" fontSize={7.5} fontWeight={900} fill="#fff">✓ {resume.moisPayees}</text>
      </g>
      <g>
        <title>{`${argent(resume.encaisse)} encaissés ce mois-ci`}</title>
        <rect x={xCaisse} y={SOL - 74} width={92} height={44} rx={5} fill={teinte("#3a3f47")} />
        <rect x={xCaisse + 7} y={SOL - 68} width={78} height={19} rx={3} fill="#0f2a1c" />
        <text x={xCaisse + 46} y={SOL - 54.5} textAnchor="middle" fontSize={10} fontWeight={800} fill="#7ee2a0" fontFamily="ui-monospace, monospace">{argent(resume.encaisse, 0)}</text>
        <text x={xCaisse + 46} y={SOL - 38} textAnchor="middle" fontSize={6} fontWeight={800} fill="#cfd3d8" letterSpacing="0.06em">ENCAISSÉ EN {mois}</text>
        <rect x={xCaisse + 28} y={SOL - 80} width={36} height={7} rx={2} fill={teinte("#5a6068")} />
      </g>
      {colonnes > 1 && (
        <g>
          <rect x={xCaisse + 112} y={SOL - 44} width={13} height={14} rx={2} fill="#fffdf6" stroke={teinte("#cfc8b6")} />
          <path d={`M${xCaisse + 125} ${SOL - 40} a4 4 0 0 1 0 7`} stroke={teinte("#cfc8b6")} strokeWidth={1.5} fill="none" />
          <rect x={xCaisse + 112} y={SOL - 44} width={13} height={3} fill="var(--marque, #e07338)" />
        </g>
      )}
    </svg>
  );
}

// fiches : fichesEcheancier(…) ; resume : resumeFactures(…) avec moisPayees ;
// tranche : la tranche choisie dans la liste, s'il y en a une ;
// onTranche(cle), onFiche(id), onPayees()
export default function EcheancierFactures(props) {
  const maintenant = new Date();
  return (
    <div style={{ padding: "0 8px" }}>
      <Scene {...props} maintenant={maintenant} className="scene-large" colonnes={3} />
      <Scene {...props} maintenant={maintenant} className="scene-etroite" colonnes={1} />
    </div>
  );
}
