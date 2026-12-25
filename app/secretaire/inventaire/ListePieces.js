"use client";

// Rangées de l'Inventaire : les pièces (un clic ouvre l'aperçu ; en mode
// étiquettes, il choisit la pièce) et les kits. Styles : .inv-rangs,
// globals.css.

import Link from "next/link";
import { argent } from "@/lib/format";
import { formaterQte } from "@/lib/quantites";
import { coutantKit, kitsDisponibles } from "@/lib/kits";
import { ETATS_PIECE, couleurCategorie, couleurJauge, margePiece, nbPieces } from "@/lib/inventaireVisuel";
import { Icone } from "../../components/StyleSection";
import { ImagePiece, JaugeStock } from "./VisuelPiece";

// À côté du stock : la jauge s'il y a un minimum ou une commande, sinon l'état
function Etat({ p, vendues }) {
  if (vendues) return <small>{formaterQte(p.vendues)} vendue{p.vendues > 1 ? "s" : ""} ce mois-ci</small>;
  if (!p.actif) return <small>désactivée</small>;
  if (p.qteMin > 0 || p.qteMax > 0 || p.attendue) return <JaugeStock piece={p} />;
  return <small>{p.sansVente ? (p.sansVente.jamais ? "jamais vendue" : `${p.sansVente.mois} mois sans vente`) : "sans minimum"}</small>;
}

const Marge = ({ marge, prix }) => (
  marge === null ? <small>{prix > 0 ? "sans coûtant" : "sans prix"}</small> : marge < 0 ? <small className="danger">sous le coûtant</small> : <small>{marge} % de marge</small>
);

// etiquettes : ids choisis (Set) en mode étiquettes, sinon null ; vendues : la
// liste montre les pièces vendues ce mois-ci
export function RangeesPieces({ pieces, categories, nomCategorie, choisie, etiquettes, vendues, onOuvrir }) {
  return (
    <div className="inv-rangs">
      {pieces.map((p) => {
        const marge = margePiece(p.prix, p.coutant);
        return (
          <button
            key={p.id} type="button" id={`piece-${p.id}`} onClick={() => onOuvrir(p)} className={p.actif ? undefined : "eteinte"}
            aria-current={(!etiquettes && p.id === choisie) || undefined} aria-pressed={etiquettes ? etiquettes.has(p.id) : undefined}
            style={{ "--c": p.etat === "COMMANDER" ? ETATS_PIECE.COMMANDER.couleur : "transparent" }}
          >
            <span className="im">{etiquettes ? <i className="coche" aria-hidden="true">{etiquettes.has(p.id) ? "✓" : ""}</i> : <ImagePiece piece={p} nomCategorie={nomCategorie(p.categorie)} taille={42} />}</span>
            <span className="quoi"><b>{p.nom}</b><small><i style={{ background: couleurCategorie(p.categorie, categories) }} title={nomCategorie(p.categorie)} />{p.numero}{p.emplacement && <em> · {p.emplacement}</em>}</small></span>
            <span className="ou">{p.emplacement || "—"}<small>{p.fournisseur?.nom || "sans fournisseur"}</small></span>
            <span className="etat" style={{ "--c": couleurJauge(p) }}><b className={p.etat === "COMMANDER" ? "danger" : undefined}>{p.qte === 0 ? "Épuisée" : `${formaterQte(p.qte)} en stock`}</b><Etat p={p} vendues={vendues} /></span>
            <span className="nb"><b>{argent(p.prix)}</b><Marge marge={marge} prix={p.prix} /></span>
          </button>
        );
      })}
    </div>
  );
}

// Un kit n'a pas de stock à lui : combien le stock de ses pièces permet d'en
// faire. Sa fiche s'ouvre d'un clic.
export function RangeesKits({ kits, nomCategorie }) {
  return (
    <div className="inv-rangs">
      {kits.map((k) => {
        const cout = coutantKit(k.composantsKit).total;
        const possibles = kitsDisponibles(k.composantsKit);
        const marge = margePiece(k.prix, cout);
        const manque = possibles === 0 && k.actif;
        return (
          <Link key={k.id} href={`/secretaire/inventaire/${k.id}`} className={k.actif ? undefined : "eteinte"} style={{ "--c": manque ? ETATS_PIECE.COMMANDER.couleur : "transparent" }}>
            <span className="im"><Icone nom="outils" taille={24} couleur="#5b6675" /></span>
            <span className="quoi"><b>{k.nom}</b><small>{k.numero}{!k.actif && " · désactivé"}</small></span>
            <span className="ou">{nomCategorie(k.categorie)}<small>{nbPieces(k.composantsKit.filter((c) => c.pieceId).length)}{k.composantsKit.some((c) => !c.pieceId) && " et main-d'œuvre"}</small></span>
            <span className="etat"><b className={manque ? "danger" : undefined}>{possibles === null ? "Sans pièce" : possibles === 0 ? "Aucun possible" : `${possibles} possible${possibles > 1 ? "s" : ""}`}</b><small>avec ce stock</small></span>
            <span className="nb"><b>{argent(k.prix)}</b><Marge marge={marge} prix={k.prix} /></span>
          </Link>
        );
      })}
    </div>
  );
}
