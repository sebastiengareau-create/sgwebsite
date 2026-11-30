"use client";

// En-tête des Comptes à payer : le bureau sous le ciel du moment — au mur,
// le casier à courrier « À payer », un compartiment par tranche d'échéance
// (en retard, d'ici 7 jours, d'ici 30 jours, plus tard ou sans échéance —
// enveloppesCasier, lib/comptesAPayerVisuel.js), avec son nombre et son
// total ; dedans, chaque facture impayée en enveloppe : nom du fournisseur,
// montant, timbre à sa couleur (la même que sur sa fiche), liseré de la
// couleur de la tranche. Un clic sur un compartiment choisit sa tranche
// dans la liste ; un clic sur une enveloppe montre sa facture. Sur le
// bureau, le chéquier affiche ce qui a été payé ce mois-ci (un clic : les
// Payées). 4 enveloppes par compartiment au bureau, 2 au téléphone, « +N »
// au-delà.

import { cielDe, melanger, NEIGE, Arbre } from "../../../components/RueIllustree";
import { graine } from "@/lib/immobilierVisuel";
import { couleurFournisseur } from "@/lib/fournisseurVisuel";
import { TRANCHES_ECHEANCE, ORDRE_ECHEANCES } from "@/lib/comptesAPayerVisuel";
import { argent } from "@/lib/format";

const L = 64; // largeur d'une enveloppe
const HE = 42; // hauteur d'une enveloppe
const PAS_X = 72;
const PAS_Y = 50;
const ENTETE = 32; // plaque du compartiment
const CLOISON = 8;
const MOIS_COURT = new Intl.DateTimeFormat("fr-CA", { month: "short", timeZone: "America/Toronto" });

function Enveloppe({ e, x, y, couleur, alea }) {
  const angle = (alea() - 0.5) * 4;
  const nom = e.fournisseur.length > 12 ? `${e.fournisseur.slice(0, 11)}…` : e.fournisseur;
  const quand = e.jours === null ? "sans échéance" : e.jours < 0 ? `${-e.jours} j de retard` : e.jours === 0 ? "aujourd'hui" : `dans ${e.jours} j`;
  return (
    <g transform={`rotate(${angle} ${x + L / 2} ${y + HE / 2})`}>
      <rect x={x + 1.2} y={y + 2} width={L} height={HE} rx={1.5} fill="rgba(0,0,0,0.28)" />
      <rect x={x} y={y} width={L} height={HE} rx={1.5} fill="#fdf7ea" stroke="#d8cdb4" strokeWidth={0.7} />
      <path d={`M${x} ${y} L${x + L / 2} ${y + 13} L${x + L} ${y}`} fill="#f3ead4" stroke="#d8cdb4" strokeWidth={0.7} />
      <rect x={x} y={y} width={3.5} height={HE} rx={1} fill={couleur} />
      <rect x={x + L - 13} y={y + 3} width={10} height={11} rx={0.8} fill={couleurFournisseur(e.fournisseurId)} stroke="#fff" strokeWidth={0.9} strokeDasharray="1.4 0.9" />
      <text x={x + L / 2 + 1} y={y + 24} textAnchor="middle" fontSize={7.5} fontWeight={800} fill="#3a3f47">{nom}</text>
      <text x={x + L / 2 + 1} y={y + 34} textAnchor="middle" fontSize={10} fontWeight={900} fill="#2b2f36">{argent(e.montant, 0)}</text>
      <text x={x + L / 2 + 1} y={y + 40.5} textAnchor="middle" fontSize={5.8} fontWeight={800} fill={couleur}>{quand}</text>
    </g>
  );
}

function Compartiment({ cle, enveloppes, total, x, y, largeur, hauteur, colonnes, rangees, choisi, teinte, alea, onTranche, onEnveloppe }) {
  const T = TRANCHES_ECHEANCE[cle];
  const max = colonnes * rangees;
  const montrees = enveloppes.slice(0, enveloppes.length > max ? max - 1 : max);
  const reste = enveloppes.length - montrees.length;
  const decalage = (largeur - colonnes * PAS_X + (PAS_X - L)) / 2;
  const position = (i) => ({ ex: x + decalage + (i % colonnes) * PAS_X, ey: y + ENTETE + 4 + Math.floor(i / colonnes) * PAS_Y });
  const choisir = () => onTranche(cle);
  const texte = `${T.court} : ${enveloppes.length} facture${enveloppes.length > 1 ? "s" : ""}, ${argent(total)}`;
  return (
    <g className="vehicule-atelier" role="button" tabIndex={0} aria-pressed={choisi} aria-label={texte}
      onClick={choisir} onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); choisir(); } }}>
      <title>{`${T.libelle} — ${enveloppes.length} facture${enveloppes.length > 1 ? "s" : ""}, ${argent(total)}`}</title>
      {/* L'intérieur du compartiment */}
      <rect x={x} y={y} width={largeur} height={hauteur} fill={teinte("#4a3020")} />
      <rect x={x} y={y} width={largeur} height={5} fill="rgba(0,0,0,0.25)" />
      {choisi && <rect x={x + 1.5} y={y + 1.5} width={largeur - 3} height={hauteur - 3} fill="none" stroke="#fff" strokeWidth={2.5} />}
      {/* La plaque : la tranche, son nombre et son total */}
      <rect x={x + 4} y={y + 4} width={largeur - 8} height={ENTETE - 8} rx={3} fill={T.couleur} />
      <text x={x + largeur / 2} y={y + 14} textAnchor="middle" fontSize={7.5} fontWeight={900} fill="#fff" letterSpacing="0.05em">{T.court.toUpperCase()} · {enveloppes.length}</text>
      <text x={x + largeur / 2} y={y + 24} textAnchor="middle" fontSize={8.5} fontWeight={900} fill="#fff">{enveloppes.length ? argent(total, 0) : "—"}</text>
      {montrees.map((e, i) => {
        const { ex, ey } = position(i);
        const ouvrir = (ev) => { ev.stopPropagation(); onEnveloppe(e.id); };
        return (
          <g key={e.id} role="link" tabIndex={0} aria-label={e.texte} style={{ cursor: "pointer" }}
            onClick={ouvrir} onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); ouvrir(ev); } }}>
            <title>{e.texte}</title>
            <Enveloppe e={e} x={ex} y={ey} couleur={T.couleur} alea={alea} />
          </g>
        );
      })}
      {reste > 0 && (() => {
        const { ex, ey } = position(montrees.length);
        return <text x={ex + L / 2} y={ey + HE / 2 + 5} textAnchor="middle" fontSize={13} fontWeight={900} fill="#fff">+{reste}</text>;
      })()}
    </g>
  );
}

function Scene({ enveloppes, resume, tranche, visuel, nomEntreprise, maintenant, className, colonnes, onTranche, onEnveloppe, onPayees }) {
  const ciel = cielDe(visuel.moment, visuel.saison);
  const neige = NEIGE[ciel.moment];
  const alea = graine("casier-a-payer");
  const teinte = (c) => melanger(c, ciel.ombre[0], ciel.ombre[1]);
  // Deux rangées d'enveloppes au plus ; une seule quand elle suffit
  const rangees = Math.min(2, Math.max(1, ...ORDRE_ECHEANCES.map((t) => Math.ceil(enveloppes[t].length / colonnes))));
  const largeurCompartiment = colonnes * PAS_X + 8;
  const hauteurCompartiment = ENTETE + rangees * PAS_Y + 6;
  const largeurCasier = 4 * largeurCompartiment + 5 * CLOISON;
  const hauteurCasier = hauteurCompartiment + 2 * CLOISON;
  const marge = colonnes > 1 ? 44 : 20;
  const W = marge * 2 + largeurCasier;
  const haut = 34;
  const yCasier = haut + 28;
  const SOL = yCasier + hauteurCasier + 80; // le chéquier sous le casier
  const H = SOL + 22;
  const allume = ciel.halo > 0;
  const aucune = ORDRE_ECHEANCES.every((t) => enveloppes[t].length === 0);
  const xCheque = W / 2 - 52;
  const mois = MOIS_COURT.format(maintenant).replace(".", "").toUpperCase();
  const payer = resume.payeMois;
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax meet" role="group" aria-label="Le casier des factures à payer, par échéance"
      style={{ display: "block", width: "100%", aspectRatio: `${W} / ${H}`, maxHeight: 300, overflow: "visible" }}
    >
      <rect x={-2400} y={SOL - 2} width={W + 4800} height={H} fill={visuel.saison === "hiver" ? neige : teinte("#b9b4aa")} />
      {[-120, -40, W + 40, W + 120].map((x) => <Arbre key={x} x={x} sol={SOL - 2} saison={visuel.saison} alea={alea} neige={neige} />)}
      {/* Le bureau en coupe : mur, toit, enseigne */}
      <rect x={12} y={haut} width={W - 24} height={SOL - haut} fill={teinte("#e9e3d6")} />
      <rect x={8} y={haut - 9} width={W - 16} height={10} fill={teinte("#7c838c")} />
      {visuel.saison === "hiver" && <rect x={7} y={haut - 13} width={W - 14} height={5} rx={2.5} fill={neige} />}
      <rect x={W / 2 - 74} y={haut - 28} width={148} height={17} rx={4} style={{ fill: "var(--marque, #e07338)" }} />
      <text x={W / 2} y={haut - 16} textAnchor="middle" fontSize={9.5} fontWeight={900} fill="#fff" letterSpacing="0.1em" style={{ textTransform: "uppercase" }}>{String(nomEntreprise || "Comptes à payer").slice(0, 22)}</text>
      {allume && <rect x={12} y={haut} width={W - 24} height={SOL - haut} fill="#ffe9b0" opacity={ciel.halo * 0.18} />}
      {/* Le casier à courrier en bois */}
      <rect x={marge + 3} y={yCasier + 4} width={largeurCasier} height={hauteurCasier} rx={3} fill="rgba(0,0,0,0.18)" />
      <rect x={marge} y={yCasier} width={largeurCasier} height={hauteurCasier} rx={3} fill={teinte("#a8743f")} />
      <rect x={W / 2 - 46} y={yCasier - 11} width={92} height={17} rx={4} fill={teinte("#3a3f47")} />
      <text x={W / 2} y={yCasier + 1.5} textAnchor="middle" fontSize={8.5} fontWeight={900} fill="#fff" letterSpacing="0.12em">À PAYER</text>
      {ORDRE_ECHEANCES.map((cle, i) => (
        <Compartiment key={cle} cle={cle} enveloppes={enveloppes[cle]} total={resume.tranches[cle].total}
          x={marge + CLOISON + i * (largeurCompartiment + CLOISON)} y={yCasier + CLOISON}
          largeur={largeurCompartiment} hauteur={hauteurCompartiment} colonnes={colonnes} rangees={rangees}
          choisi={tranche === cle} teinte={teinte} alea={alea} onTranche={onTranche} onEnveloppe={onEnveloppe} />
      ))}
      {aucune && (
        <g pointerEvents="none">
          <rect x={W / 2 - 74} y={yCasier + hauteurCasier / 2 + 2} width={148} height={22} rx={6} fill="#fff" stroke="#2f9e57" strokeWidth={1.2} />
          <text x={W / 2} y={yCasier + hauteurCasier / 2 + 17} textAnchor="middle" fontSize={10.5} fontWeight={900} fill="#2f9e57">✓ Rien à payer</text>
        </g>
      )}
      {/* Le bureau : le tampon, le chéquier, la tasse */}
      <rect x={12} y={SOL - 26} width={W - 24} height={24} fill={teinte("#8a5a3a")} />
      <rect x={8} y={SOL - 30} width={W - 16} height={6} rx={2} fill={teinte("#b07a4c")} />
      <g>
        <rect x={xCheque - 34} y={SOL - 36} width={22} height={6} rx={1.5} fill="#c03b3b" />
        <rect x={xCheque - 27} y={SOL - 46} width={8} height={10} fill={teinte("#3a3f47")} />
        <ellipse cx={xCheque - 23} cy={SOL - 48} rx={7} ry={4} fill={teinte("#3a3f47")} />
      </g>
      <g className="vehicule-atelier" role="button" tabIndex={0} aria-label={`${argent(payer.total)} payés ce mois-ci (${payer.n} facture${payer.n > 1 ? "s" : ""}) — voir les payées`}
        onClick={onPayees} onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); onPayees(); } }}>
        <title>{`${argent(payer.total)} payés ce mois-ci, ${payer.n} facture${payer.n > 1 ? "s" : ""}`}</title>
        <rect x={xCheque - 2} y={SOL - 70} width={108} height={42} rx={3} fill={teinte("#2f4f3a")} />
        <rect x={xCheque + 2} y={SOL - 68} width={100} height={38} rx={2} fill="#eaf5ec" stroke="#b7d6be" strokeWidth={0.8} />
        <text x={xCheque + 8} y={SOL - 58} fontSize={6} fontWeight={900} fill="#2f6b45" letterSpacing="0.08em">PAYÉ EN {mois}</text>
        <text x={xCheque + 96} y={SOL - 58} textAnchor="end" fontSize={6} fontWeight={800} fill="#2f6b45">✓ {payer.n}</text>
        <rect x={xCheque + 8} y={SOL - 53} width={88} height={13} rx={2} fill="#fff" stroke="#b7d6be" strokeWidth={0.8} />
        <text x={xCheque + 52} y={SOL - 43.5} textAnchor="middle" fontSize={9.5} fontWeight={900} fill="#1d7a49" fontFamily="ui-monospace, monospace">{argent(payer.total, 0)}</text>
        <line x1={xCheque + 50} y1={SOL - 34} x2={xCheque + 96} y2={SOL - 34} stroke="#9cc3a6" strokeWidth={0.8} />
      </g>
      {colonnes > 1 && (
        <g>
          <rect x={xCheque + 128} y={SOL - 44} width={13} height={14} rx={2} fill="#fffdf6" stroke={teinte("#cfc8b6")} />
          <path d={`M${xCheque + 141} ${SOL - 40} a4 4 0 0 1 0 7`} stroke={teinte("#cfc8b6")} strokeWidth={1.5} fill="none" />
          <rect x={xCheque + 128} y={SOL - 44} width={13} height={3} fill="var(--marque, #e07338)" />
        </g>
      )}
    </svg>
  );
}

// enveloppes : enveloppesCasier(…) ; resume : resumeComptesAPayer(…) ;
// tranche : la tranche choisie dans la liste, s'il y en a une ;
// onTranche(cle), onEnveloppe(id), onPayees()
export default function CasierAPayer(props) {
  const maintenant = new Date();
  return (
    <div style={{ padding: "0 8px" }}>
      <Scene {...props} maintenant={maintenant} className="scene-large" colonnes={2} />
      <Scene {...props} maintenant={maintenant} className="scene-etroite" colonnes={1} />
    </div>
  );
}
