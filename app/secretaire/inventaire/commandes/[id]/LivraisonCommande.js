"use client";

// En-tête de la fiche d'une commande de pièces : sous le ciel du moment,
// l'entrepôt du fournisseur à gauche (enseigne à sa couleur, la même que sur
// sa fiche), notre local à droite, et le camion du fournisseur, son numéro
// et ses pièces sur la caisse, là où en est la commande :
//   brouillon      — garé au quai du fournisseur, « À PASSER » ;
//   passée         — sur la route vers nous, « ! » orange à relancer ;
//   reçue en partie — à notre porte, les boîtes reçues déchargées ;
//   reçue          — reparti vers son entrepôt, les boîtes chez nous ✓ ;
//   annulée        — au quai du fournisseur, tampon « ANNULÉE ».
// Un clic sur le camion (brouillon, passée, reçue en partie) appelle
// onCamion (passer la commande ou recevoir la marchandise).

import { cielDe, melanger, NEIGE, Arbre } from "../../../../components/RueIllustree";
import { graine } from "@/lib/immobilierVisuel";
import { couleurFournisseur } from "@/lib/fournisseurVisuel";
import { ETATS_COMMANDE, COULEUR_RELANCE, numeroCourt, piecesCommandees, piecesRecues, aRelancer } from "@/lib/commandesVisuel";
import { Camion } from "../../../../gerant/fournisseurs/[id]/LivraisonFournisseur";

function Boite({ x, y, teinte, t = 15 }) {
  return (
    <g>
      <rect x={x} y={y} width={t} height={t * 0.8} fill={teinte("#c89a63")} stroke={teinte("#8f6a3e")} strokeWidth={0.8} />
      <line x1={x + t / 2} y1={y} x2={x + t / 2} y2={y + t * 0.8} stroke={teinte("#e8d3a8")} strokeWidth={1.4} />
    </g>
  );
}

// Pile de n boîtes (au plus 6), de gauche à droite puis par-dessus
function Pile({ n, x, sol, teinte }) {
  const places = [[0, 0], [17, 0], [34, 0], [8, -13], [25, -13], [16, -26]];
  return <g>{places.slice(0, Math.min(6, n)).map(([dx, dy], k) => <Boite key={k} x={x + dx} y={sol - 12 + dy} teinte={teinte} />)}</g>;
}

function Etiquette({ x, y, texte, couleur }) {
  const l = Math.max(60, texte.length * 5.6 + 18);
  return (
    <g pointerEvents="none">
      <rect x={x - l / 2} y={y - 9} width={l} height={17} rx={8.5} fill={couleur} stroke="#fff" strokeWidth={1.3} />
      <text x={x} y={y + 3.2} textAnchor="middle" fontSize={8.5} fontWeight={900} fill="#fff" letterSpacing="0.04em">{texte}</text>
    </g>
  );
}

function Scene({ commande, visuel, nomEntreprise, maintenant, className, compact, onCamion }) {
  const ciel = cielDe(visuel.moment, visuel.saison);
  const neige = NEIGE[ciel.moment];
  const alea = graine(`commande-${commande.id}`);
  const teinte = (c) => melanger(c, ciel.ombre[0], ciel.ombre[1]);
  const couleur = couleurFournisseur(commande.fournisseurId);
  const hiver = visuel.saison === "hiver";
  const allume = ciel.halo > 0;
  const vitre = allume ? "#ffe3a0" : teinte("#a9d4ef");
  const W = compact ? 470 : 680;
  const SOL = 150;
  const H = SOL + 40;
  const largeurEntrepot = compact ? 150 : 200;
  const largeurLocal = compact ? 120 : 160;
  const xLocal = W - largeurLocal - 18;
  const statut = commande.statut;
  const pieces = piecesCommandees(commande);
  const recues = piecesRecues(commande);
  const relancer = aRelancer(commande, maintenant);
  const texteCaisse = [numeroCourt(commande.numero), `${pieces} PIÈCE${pieces > 1 ? "S" : ""}`];

  // Où est le camion
  const auFournisseur = statut === "BROUILLON" || statut === "ANNULEE";
  const position = auFournisseur
    ? { x: 24 + largeurEntrepot - 40, sol: SOL + 8, sens: 1 }
    : statut === "ENVOYEE"
      ? { x: (24 + largeurEntrepot + xLocal) / 2 + 10, sol: SOL + 22, sens: 1 }
      : statut === "RECUE_PARTIELLE"
        ? { x: xLocal - 72, sol: SOL + 8, sens: 1 }
        : { x: 24 + largeurEntrepot + 70, sol: SOL + 22, sens: -1 }; // reçue : il repart
  const cliquable = ["BROUILLON", "ENVOYEE", "RECUE_PARTIELLE"].includes(statut) && onCamion;
  const libelleCamion = statut === "BROUILLON" ? "Brouillon au quai du fournisseur" : statut === "ENVOYEE" ? `En route${relancer ? ", à relancer" : ""}` : statut === "RECUE_PARTIELLE" ? `${recues} sur ${pieces} pièces reçues` : statut === "RECUE" ? "Tout est reçu" : "Commande annulée";

  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax meet" role="group" aria-label={`${commande.numero} chez ${commande.fournisseur?.nom} : ${libelleCamion}`}
      style={{ display: "block", width: "100%", aspectRatio: `${W} / ${H}`, maxHeight: 230, overflow: "visible" }}
    >
      {/* La route et le sol */}
      <rect x={-2400} y={SOL - 2} width={W + 4800} height={H} fill={teinte("#5d5c63")} />
      <rect x={-2400} y={SOL + 26} width={W + 4800} height={H} fill={hiver ? neige : teinte("#b9b4aa")} />
      {Array.from({ length: Math.ceil((W + 4800) / 44) }, (_, i) => -2400 + i * 44).map((x) => <rect key={x} x={x} y={SOL + 11} width={22} height={2} fill="#e9e4d4" opacity={0.35} />)}
      {[-130, -50, W + 50, W + 130].map((x) => <Arbre key={x} x={x} sol={SOL - 2} saison={visuel.saison} alea={alea} neige={neige} />)}

      {/* L'entrepôt du fournisseur */}
      <g>
        <rect x={24} y={SOL - 92} width={largeurEntrepot} height={90} fill={teinte("#cfd3d8")} />
        {Array.from({ length: 5 }, (_, i) => {
          const l = largeurEntrepot / 5;
          return <path key={i} d={`M${24 + i * l} ${SOL - 92} L${24 + i * l + l * 0.7} ${SOL - 108} L${24 + (i + 1) * l} ${SOL - 108} L${24 + (i + 1) * l} ${SOL - 92} Z`} fill={teinte("#8a9099")} />;
        })}
        {hiver && <rect x={22} y={SOL - 111} width={largeurEntrepot + 4} height={4} rx={2} fill={neige} />}
        <rect x={34} y={SOL - 84} width={largeurEntrepot - 20} height={18} rx={3} fill={couleur} />
        <text x={24 + largeurEntrepot / 2} y={SOL - 71} textAnchor="middle" fontSize={compact ? 9 : 10} fontWeight={900} fill="#fff" letterSpacing="0.04em" style={{ textTransform: "uppercase" }}>{String(commande.fournisseur?.nom || "").slice(0, compact ? 18 : 24)}</text>
        <rect x={40} y={SOL - 52} width={50} height={50} fill={teinte("#e4e6ea")} stroke={teinte("#8d939b")} strokeWidth={1.5} />
        {[1, 2, 3, 4].map((j) => <line key={j} x1={40} y1={SOL - 52 + 10 * j} x2={90} y2={SOL - 52 + 10 * j} stroke={teinte("#9aa0a8")} />)}
        <rect x={24 + largeurEntrepot - 30} y={SOL - 40} width={20} height={38} fill={vitre} stroke={teinte("#5a6068")} strokeWidth={1.5} />
      </g>

      {/* Notre local, sa porte de réception et ce qui est reçu */}
      <g>
        <rect x={xLocal} y={SOL - 80} width={largeurLocal} height={78} fill={teinte("#d9dee4")} />
        <rect x={xLocal - 3} y={SOL - 87} width={largeurLocal + 6} height={8} fill={teinte("#7c838c")} />
        {hiver && <rect x={xLocal - 4} y={SOL - 91} width={largeurLocal + 8} height={4} rx={2} fill={neige} />}
        <rect x={xLocal + 8} y={SOL - 74} width={largeurLocal - 16} height={14} rx={3} style={{ fill: "var(--marque, #e07338)" }} />
        <text x={xLocal + largeurLocal / 2} y={SOL - 64} textAnchor="middle" fontSize={8.5} fontWeight={800} fill="#fff" letterSpacing="0.05em" style={{ textTransform: "uppercase" }}>{String(nomEntreprise || "Notre local").slice(0, compact ? 16 : 22)}</text>
        {/* Porte roulante : ouverte quand on reçoit */}
        <rect x={xLocal + 10} y={SOL - 52} width={60} height={50} fill={teinte(recues > 0 ? "#3a3530" : "#e4e6ea")} stroke={teinte("#8d939b")} strokeWidth={1.5} />
        <rect x={xLocal + 10} y={SOL - 52} width={60} height={recues > 0 ? 18 : 50} fill={teinte("#e4e6ea")} stroke={teinte("#8d939b")} strokeWidth={1.5} />
        {Array.from({ length: recues > 0 ? 2 : 6 }, (_, k) => <line key={k} x1={xLocal + 10} y1={SOL - 52 + 8 * (k + 1)} x2={xLocal + 70} y2={SOL - 52 + 8 * (k + 1)} stroke={teinte("#9aa0a8")} />)}
        {recues > 0 && <Pile n={Math.min(3, recues)} x={xLocal + 14} sol={SOL - 2} teinte={teinte} />}
        <rect x={xLocal + largeurLocal - 32} y={SOL - 40} width={20} height={38} fill={vitre} stroke={teinte("#5a6068")} strokeWidth={1.5} />
        {statut === "RECUE" && (
          <g pointerEvents="none">
            <Pile n={Math.max(1, Math.min(6, recues))} x={xLocal + largeurLocal - 92} sol={SOL - 2} teinte={teinte} />
            <circle cx={xLocal + largeurLocal - 70} cy={SOL - 44} r={11} fill={ETATS_COMMANDE.RECUE.couleur} stroke="#fff" strokeWidth={2} />
            <text x={xLocal + largeurLocal - 70} y={SOL - 39.5} textAnchor="middle" fontSize={13} fontWeight={900} fill="#fff">✓</text>
          </g>
        )}
      </g>

      {/* Le camion du fournisseur */}
      <g
        className={cliquable ? "vehicule-atelier" : undefined}
        {...(cliquable ? {
          role: "button", tabIndex: 0, style: { cursor: "pointer" },
          onClick: onCamion, onKeyDown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onCamion(); } },
        } : {})}
        aria-label={libelleCamion}
      >
        <title>{libelleCamion}</title>
        <Camion x={position.x} sol={position.sol} couleur={couleur} teinte={teinte} sens={position.sens} texte={statut === "RECUE" ? null : texteCaisse} />
      </g>
      {statut === "BROUILLON" && <Etiquette x={position.x + 110} y={SOL - 22} texte="À PASSER" couleur={ETATS_COMMANDE.BROUILLON.couleur} />}
      {statut === "ENVOYEE" && <Etiquette x={position.x - 18} y={position.sol - 76} texte={relancer ? "EN ROUTE · À RELANCER" : "EN ROUTE"} couleur={relancer ? COULEUR_RELANCE : ETATS_COMMANDE.ENVOYEE.couleur} />}
      {statut === "RECUE_PARTIELLE" && <Etiquette x={position.x - 18} y={position.sol - 76} texte={`${recues}/${pieces} REÇUES`} couleur={relancer ? COULEUR_RELANCE : ETATS_COMMANDE.RECUE_PARTIELLE.couleur} />}
      {statut === "RECUE" && <Etiquette x={xLocal + largeurLocal / 2} y={SOL - 100} texte="TOUT EST REÇU" couleur={ETATS_COMMANDE.RECUE.couleur} />}
      {statut === "ANNULEE" && (
        <g pointerEvents="none" transform={`rotate(-8 ${W / 2} ${SOL - 50})`}>
          <rect x={W / 2 - 74} y={SOL - 68} width={148} height={34} rx={5} fill="rgba(255,255,255,0.85)" stroke={ETATS_COMMANDE.ANNULEE.couleur} strokeWidth={3} />
          <text x={W / 2} y={SOL - 44} textAnchor="middle" fontSize={19} fontWeight={900} fill={ETATS_COMMANDE.ANNULEE.couleur} letterSpacing="0.12em">ANNULÉE</text>
        </g>
      )}
    </svg>
  );
}

// commande : avec fournisseur et lignes ; onCamion : action du camion
// (passer la commande, recevoir) ou null
export default function LivraisonCommande(props) {
  const maintenant = new Date();
  return (
    <div style={{ padding: "0 8px" }}>
      <Scene {...props} maintenant={maintenant} className="scene-large" />
      <Scene {...props} maintenant={maintenant} className="scene-etroite" compact />
    </div>
  );
}
