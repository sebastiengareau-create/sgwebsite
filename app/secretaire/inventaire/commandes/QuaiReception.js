"use client";

// En-tête des Commandes de pièces : le quai de réception de notre local
// sous le ciel du moment (quaiReception, lib/commandesVisuel.js). Sur la
// route, une commande passée roule vers nous dans le camion à la couleur de
// son fournisseur (la même que sur sa fiche), son numéro sur la caisse, un
// « ! » orange quand elle est à relancer ; au quai, devant une porte, celle
// reçue en partie, ses boîtes déchargées et ce qui est reçu. Au mur, le
// tableau « À PASSER » des brouillons, l'affiche des pièces à
// réapprovisionner et la pile des réceptions du mois. Un clic sur un camion
// ou une fiche ouvre la commande ; sur le tableau, la pile ou l'affiche, il
// choisit ce qu'elle montre dans la liste. 3 camions en route, 2 portes et 3
// fiches au bureau ; 1, 1 et 2 au téléphone, « +N » au-delà.

import { useRouter } from "next/navigation";
import { cielDe, melanger, NEIGE, Arbre } from "../../../components/RueIllustree";
import { graine } from "@/lib/immobilierVisuel";
import { couleurFournisseur } from "@/lib/fournisseurVisuel";
import { ETATS_COMMANDE, COULEUR_RELANCE } from "@/lib/commandesVisuel";
import { Camion } from "../../../gerant/fournisseurs/[id]/LivraisonFournisseur";

const ECHELLE = 0.78; // camion réduit
const PAS_ROUTE = 132;
const PORTE = 134; // largeur d'une place au quai (porte et camion devant)
const FICHE = 50;
const MOIS_COURT = new Intl.DateTimeFormat("fr-CA", { month: "short", timeZone: "America/Toronto" });

const court = (t, n) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);
const touche = (fn) => ({
  role: "button", tabIndex: 0, style: { cursor: "pointer" },
  onClick: (e) => { e.stopPropagation(); fn(); },
  onKeyDown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); fn(); } },
});

function Relance({ x, y }) {
  return (
    <g pointerEvents="none">
      <circle cx={x} cy={y} r={8} fill={COULEUR_RELANCE} stroke="#fff" strokeWidth={1.5} />
      <text x={x} y={y + 3.6} textAnchor="middle" fontSize={10.5} fontWeight={900} fill="#fff">!</text>
    </g>
  );
}

function Boite({ x, y, teinte, t = 14 }) {
  return (
    <g>
      <rect x={x} y={y} width={t} height={t * 0.8} fill={teinte("#c89a63")} stroke={teinte("#8f6a3e")} strokeWidth={0.8} />
      <line x1={x + t / 2} y1={y} x2={x + t / 2} y2={y + t * 0.8} stroke={teinte("#e8d3a8")} strokeWidth={1.4} />
    </g>
  );
}

function Scene({ quai, resume, visuel, nomEntreprise, maintenant, etat, vue, className, max, onEtat, onVue, onReappro }) {
  const router = useRouter();
  const ciel = cielDe(visuel.moment, visuel.saison);
  const neige = NEIGE[ciel.moment];
  const alea = graine("quai-reception");
  const teinte = (c) => melanger(c, ciel.ombre[0], ciel.ombre[1]);
  const hiver = visuel.saison === "hiver";
  const allume = ciel.halo > 0;
  const ouvrir = (id) => router.push(`/secretaire/inventaire/commandes/${id}`);

  const enRoute = quai.enRoute.slice(0, max.route);
  const resteRoute = quai.enRoute.length - enRoute.length;
  const auQuai = quai.auQuai.slice(0, max.portes);
  const resteQuai = quai.auQuai.length - auQuai.length;
  const fiches = quai.brouillons.slice(0, max.fiches);
  const resteFiches = quai.brouillons.length - fiches.length;

  const SOL = 150;
  const ROUTE = SOL + 40; // ligne des roues sur la route
  const H = ROUTE + 16;
  const xRoute = 22;
  const largeurRoute = Math.max(1, max.route) * PAS_ROUTE + (resteRoute ? 26 : 0);
  const xLocal = xRoute + largeurRoute + 16;
  const largeurTableau = max.fiches * (FICHE + 6) + 14;
  const portes = Math.max(1, max.portes);
  const xTableau = xLocal + 14;
  const xPortes = xTableau + largeurTableau + 16;
  const xColonne = xPortes + portes * PORTE + 16; // affiche et pile des réceptions
  const largeurLocal = xColonne - xLocal + 70;
  const W = xLocal + largeurLocal + 20;
  const haut = SOL - 128;
  const yTableau = haut + 40;
  const mois = MOIS_COURT.format(maintenant).replace(".", "").toUpperCase();
  const choisiBrouillons = vue === "encours" && etat === "BROUILLON";

  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax meet" role="group" aria-label="Le quai de réception des commandes de pièces"
      style={{ display: "block", width: "100%", aspectRatio: `${W} / ${H}`, maxHeight: 270, overflow: "visible" }}
    >
      {/* Le sol, la route et ses lignes */}
      <rect x={-2400} y={SOL - 2} width={W + 4800} height={H} fill={teinte(hiver ? "#e9eef4" : "#9aa58a")} />
      <rect x={-2400} y={ROUTE - 26} width={W + 4800} height={34} fill={teinte("#5d5c63")} />
      {Array.from({ length: Math.ceil((W + 4800) / 44) }, (_, i) => -2400 + i * 44).map((x) => <rect key={x} x={x} y={ROUTE - 10} width={22} height={2} fill="#e9e4d4" opacity={0.35} />)}
      {[-120, -40, W + 40, W + 120].map((x) => <Arbre key={x} x={x} sol={SOL - 2} saison={visuel.saison} alea={alea} neige={neige} />)}

      {/* Notre local : mur, toit, enseigne */}
      <rect x={xLocal} y={haut} width={largeurLocal} height={SOL - haut} fill={teinte("#d9dee4")} />
      <rect x={xLocal - 4} y={haut - 8} width={largeurLocal + 8} height={9} fill={teinte("#7c838c")} />
      {hiver && <rect x={xLocal - 5} y={haut - 12} width={largeurLocal + 10} height={5} rx={2.5} fill={neige} />}
      <rect x={xLocal + largeurLocal / 2 - 90} y={haut + 6} width={180} height={17} rx={4} style={{ fill: "var(--marque, #e07338)" }} />
      <text x={xLocal + largeurLocal / 2} y={haut + 18} textAnchor="middle" fontSize={9} fontWeight={900} fill="#fff" letterSpacing="0.08em" style={{ textTransform: "uppercase" }}>
        {court(String(nomEntreprise || "Notre local"), 18)} · RÉCEPTION
      </text>
      {allume && <rect x={xLocal} y={haut} width={largeurLocal} height={SOL - haut} fill="#ffe9b0" opacity={ciel.halo * 0.15} />}
      {/* Le quai : la plateforme devant les portes */}
      <rect x={xPortes - 6} y={SOL - 12} width={portes * PORTE - 8} height={10} fill={teinte("#9aa0a8")} />
      <rect x={xPortes - 6} y={SOL - 13} width={portes * PORTE - 8} height={2.5} fill="#f2c230" />

      {/* Le tableau « À PASSER » : les brouillons épinglés */}
      <g className="vehicule-atelier" {...touche(() => onEtat("BROUILLON"))} aria-pressed={choisiBrouillons}
        aria-label={`${quai.brouillons.length} brouillon${quai.brouillons.length > 1 ? "s" : ""} à passer — les voir`}>
        <title>{`Brouillons à passer : ${quai.brouillons.length}`}</title>
        <rect x={xTableau} y={yTableau} width={largeurTableau} height={78} rx={3} fill={teinte("#b98a5a")} />
        <rect x={xTableau + 3} y={yTableau + 3} width={largeurTableau - 6} height={72} rx={2} fill={teinte("#d8b27e")} />
        {choisiBrouillons && <rect x={xTableau + 1} y={yTableau + 1} width={largeurTableau - 2} height={76} rx={3} fill="none" stroke="#fff" strokeWidth={2.5} />}
        <rect x={xTableau + largeurTableau / 2 - 34} y={yTableau - 6} width={68} height={13} rx={3} fill={ETATS_COMMANDE.BROUILLON.couleur} />
        <text x={xTableau + largeurTableau / 2} y={yTableau + 3.5} textAnchor="middle" fontSize={7.5} fontWeight={900} fill="#fff" letterSpacing="0.08em">À PASSER · {quai.brouillons.length}</text>
        {fiches.map((b, i) => {
          const x = xTableau + 10 + i * (FICHE + 6);
          const y = yTableau + 14;
          const angle = (alea() - 0.5) * 6;
          return (
            <g key={b.id} {...touche(() => ouvrir(b.id))} role="link" aria-label={b.texte} transform={`rotate(${angle} ${x + FICHE / 2} ${y + 25})`}>
              <title>{b.texte}</title>
              <rect x={x + 1} y={y + 1.5} width={FICHE} height={52} fill="rgba(0,0,0,0.25)" />
              <rect x={x} y={y} width={FICHE} height={52} fill="#fffdf6" />
              <circle cx={x + FICHE / 2} cy={y + 4} r={2.6} fill="#d64545" />
              <text x={x + FICHE / 2} y={y + 19} textAnchor="middle" fontSize={11} fontWeight={900} fill="#2b2f36" fontFamily="ui-monospace, monospace">{b.court}</text>
              <rect x={x + 5} y={y + 23} width={FICHE - 10} height={4} rx={1} fill={couleurFournisseur(b.fournisseurId)} />
              <text x={x + FICHE / 2} y={y + 35} textAnchor="middle" fontSize={6.3} fontWeight={800} fill="#3a3f47">{court(b.fournisseur, 11)}</text>
              <text x={x + FICHE / 2} y={y + 45} textAnchor="middle" fontSize={6} fontWeight={700} fill="#7c838c">{b.pieces} pièce{b.pieces > 1 ? "s" : ""}</text>
            </g>
          );
        })}
        {resteFiches > 0 && <text x={xTableau + largeurTableau - 8} y={yTableau + 72} textAnchor="end" fontSize={9} fontWeight={900} fill="#fff">+{resteFiches}</text>}
        {quai.brouillons.length === 0 && <text x={xTableau + largeurTableau / 2} y={yTableau + 44} textAnchor="middle" fontSize={8.5} fontWeight={800} fill={teinte("#6b4f2c")}>Aucun brouillon</text>}
      </g>

      {/* Les portes du quai, et devant, les commandes reçues en partie */}
      {Array.from({ length: portes }, (_, i) => {
        const x = xPortes + i * PORTE + 18;
        const c = auQuai[i];
        return (
          <g key={i}>
            <rect x={x} y={SOL - 72} width={78} height={60} fill={teinte(c ? "#3a3530" : "#e4e6ea")} stroke={teinte("#8d939b")} strokeWidth={1.4} />
            {/* Porte roulante : remontée à moitié quand on décharge */}
            <rect x={x} y={SOL - 72} width={78} height={c ? 26 : 60} fill={teinte("#e4e6ea")} stroke={teinte("#8d939b")} strokeWidth={1.4} />
            {Array.from({ length: c ? 3 : 7 }, (_, k) => <line key={k} x1={x} y1={SOL - 72 + 8 * (k + 1)} x2={x + 78} y2={SOL - 72 + 8 * (k + 1)} stroke={teinte("#9aa0a8")} />)}
            <text x={x + 39} y={SOL - 76} textAnchor="middle" fontSize={7} fontWeight={900} fill={teinte("#5a6068")}>QUAI {i + 1}</text>
            {c && [[0, 0], [15, 0], [7, -11]].slice(0, Math.min(3, Math.max(1, c.pieces - c.reste))).map(([dx, dy], k) => <Boite key={k} x={x + 5 + dx} y={SOL - 24 + dy} teinte={teinte} />)}
          </g>
        );
      })}
      {auQuai.map((c, i) => {
        const x = xPortes + i * PORTE + 18;
        return (
          <g key={c.id} className="vehicule-atelier" {...touche(() => ouvrir(c.id))} role="link" aria-label={c.texte}>
            <title>{c.texte}</title>
            <g transform={`translate(${x + 80} ${SOL + 6}) scale(${ECHELLE})`}>
              <Camion x={0} sol={0} couleur={couleurFournisseur(c.fournisseurId)} teinte={teinte} sens={-1} texte={[c.court, court(c.fournisseur.toUpperCase(), 13)]} />
            </g>
            <rect x={x + 2} y={SOL - 68} width={74} height={15} rx={7.5} fill={ETATS_COMMANDE.RECUE_PARTIELLE.couleur} stroke="#fff" strokeWidth={1.2} />
            <text x={x + 39} y={SOL - 57.5} textAnchor="middle" fontSize={7.5} fontWeight={900} fill="#fff">{c.pieces - c.reste}/{c.pieces} REÇUES</text>
            {c.relancer && <Relance x={x + 84} y={SOL - 60} />}
          </g>
        );
      })}
      {resteQuai > 0 && <text x={xPortes + portes * PORTE - 2} y={SOL - 78} textAnchor="end" fontSize={10} fontWeight={900} fill="#fff">+{resteQuai}</text>}

      {/* L'affiche des pièces à réapprovisionner */}
      {resume.aReappro > 0 && (
        <g className="vehicule-atelier" {...touche(onReappro)} aria-label={`${resume.aReappro} pièce${resume.aReappro > 1 ? "s" : ""} à réapprovisionner — voir les suggestions`}>
          <title>{`${resume.aReappro} pièce${resume.aReappro > 1 ? "s" : ""} à réapprovisionner`}</title>
          <rect x={xColonne} y={haut + 32} width={62} height={30} rx={3} fill="#fff6e0" stroke="#d64545" strokeWidth={1.6} />
          <text x={xColonne + 31} y={haut + 44} textAnchor="middle" fontSize={6.8} fontWeight={900} fill="#d64545">⚠ À RÉAPPRO.</text>
          <text x={xColonne + 31} y={haut + 57} textAnchor="middle" fontSize={11} fontWeight={900} fill="#d64545">{resume.aReappro}</text>
        </g>
      )}
      {/* La pile des réceptions du mois */}
      <g className="vehicule-atelier" {...touche(() => onVue("recues"))} aria-pressed={vue === "recues"} aria-label={`${resume.recuesMois.n} réception${resume.recuesMois.n > 1 ? "s" : ""} ce mois-ci — voir les commandes reçues`}>
        <title>{`Réceptions en ${mois.toLowerCase()} : ${resume.recuesMois.n}`}</title>
        {[[0, 0], [16, 0], [32, 0], [8, -11], [24, -11]].slice(0, Math.max(1, Math.min(5, resume.recuesMois.n))).map(([dx, dy], k) => (
          <Boite key={k} x={xColonne + 8 + dx} y={SOL - 56 + dy} teinte={teinte} />
        ))}
        <rect x={xColonne + 4} y={SOL - 42} width={56} height={24} rx={3} fill={teinte("#2f4f3a")} />
        <text x={xColonne + 32} y={SOL - 32} textAnchor="middle" fontSize={5.8} fontWeight={900} fill="#dff3e4" letterSpacing="0.06em">REÇU EN {mois}</text>
        <text x={xColonne + 32} y={SOL - 22} textAnchor="middle" fontSize={8.5} fontWeight={900} fill="#fff">✓ {resume.recuesMois.n}</text>
      </g>

      {/* La route : les commandes passées qui roulent vers nous */}
      {enRoute.map((c, i) => {
        const x = xRoute + 62 + i * PAS_ROUTE;
        return (
          <g key={c.id} className="vehicule-atelier" {...touche(() => ouvrir(c.id))} role="link" aria-label={c.texte}>
            <title>{c.texte}</title>
            <g transform={`translate(${x} ${ROUTE}) scale(${ECHELLE})`}>
              <Camion x={0} sol={0} couleur={couleurFournisseur(c.fournisseurId)} teinte={teinte} texte={[c.court, court(c.fournisseur.toUpperCase(), 13)]} />
            </g>
            {c.relancer && <Relance x={x + 42} y={ROUTE - 54} />}
          </g>
        );
      })}
      {resteRoute > 0 && <text x={xLocal - 22} y={ROUTE - 18} textAnchor="end" fontSize={12} fontWeight={900} fill="#fff">+{resteRoute}</text>}
      {quai.enRoute.length === 0 && (
        <g pointerEvents="none">
          <rect x={xRoute + largeurRoute / 2 - 78} y={ROUTE - 21} width={156} height={20} rx={6} fill="rgba(255,255,255,0.92)" />
          <text x={xRoute + largeurRoute / 2} y={ROUTE - 7.5} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#3a3f47">Aucune livraison en route</text>
        </g>
      )}
    </svg>
  );
}

// quai : quaiReception(…) ; resume : resumeCommandes(…) ; vue, etat : le
// choix de la liste ; onVue(vue), onEtat(etat), onReappro()
export default function QuaiReception(props) {
  const maintenant = new Date();
  return (
    <div style={{ padding: "0 8px" }}>
      <Scene {...props} maintenant={maintenant} className="scene-large" max={{ route: 3, portes: 2, fiches: 3 }} />
      <Scene {...props} maintenant={maintenant} className="scene-etroite" max={{ route: 1, portes: 1, fiches: 2 }} />
    </div>
  );
}
