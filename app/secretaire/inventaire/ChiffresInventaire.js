"use client";

// Les quatre cartes de l'Inventaire : la valeur du stock par catégorie, ce
// qu'il faut commander, ce qui est en route et les pièces vendues ce mois-ci à
// côté des cinq mois d'avant.

import { argent, nombre } from "@/lib/format";
import { formaterQte } from "@/lib/quantites";
import { libelleMois } from "@/lib/regroupementDates";
import { ETATS_PIECE, couleurCategorie, nbPieces, piecesEtat, totalEtat, valeurEtat } from "@/lib/inventaireVisuel";
import CarteBarres from "../../components/CarteBarres";

const VIDE = [{ cle: "vide", total: 0 }];
const VERT = ETATS_PIECE.RECUE.couleur;
const NOM_MOIS = new Intl.DateTimeFormat("fr-CA", { month: "long", timeZone: "UTC" });
const nomMois = (cle) => NOM_MOIS.format(new Date(`${cle}-15`));
const barres = (pieces, etat) => (pieces.length ? pieces.map((p) => ({ cle: p.id, total: valeurEtat(p, etat), couleur: ETATS_PIECE[etat].couleur, titre: `${p.nom} : ${argent(valeurEtat(p, etat), 0)}` })).sort((a, b) => b.total - a.total).slice(0, 10) : VIDE);

// pieces : actives ; valeur : celle du stock ; mois : ventes de six mois ;
// choix : TOUT, COMMANDER, ROUTE, VENDUES ou null ; onChoix : filtre la liste
export default function ChiffresInventaire({ pieces, valeur, mois, categories, choix, onChoix }) {
  const commander = piecesEtat(pieces, "COMMANDER");
  const route = piecesEtat(pieces, "ROUTE");
  const epuisees = commander.filter((p) => p.qte <= 0).length;
  const commandes = new Set(route.flatMap((p) => p.attendue.commandes.map((c) => c.id))).size;
  const parCategorie = new Map();
  for (const p of pieces) parCategorie.set(p.categorie, (parCategorie.get(p.categorie) || 0) + Math.max(0, p.qte) * p.coutant);
  const rayons = [...parCategorie].filter(([, total]) => total > 0).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const nomCategorie = (code) => categories.find((c) => c.code === code)?.nom || code;
  const courant = mois[mois.length - 1];
  const carte = (cle) => ({ actif: choix === cle, onClick: () => onChoix(cle) });
  return (
    <div className="factures-cartes">
      <div className="grille">
        <CarteBarres icone="boite" teinte="var(--marque)" titre="Valeur du stock" valeur={argent(valeur, 0)} aide="Au prix coûtant, une barre par catégorie. Voir la liste de toutes les pièces"
          note={nbPieces(pieces.length)} {...carte("TOUT")}
          barres={rayons.length ? rayons.map(([code, total]) => ({ cle: code, total, couleur: couleurCategorie(code, categories), titre: `${nomCategorie(code)} : ${argent(total, 0)}` })) : VIDE} />
        <CarteBarres icone="alerte" teinte={ETATS_PIECE.COMMANDER.couleur} titre="À commander" valeur={argent(totalEtat(commander, "COMMANDER"), 0)} aide="Voir la liste des pièces à commander"
          note={commander.length ? <b style={{ color: "var(--danger)" }}>{nbPieces(commander.length)}{epuisees > 0 && `, ${nombre(epuisees, 0)} épuisée${epuisees > 1 ? "s" : ""}`}</b> : "rien pour l'instant"} barres={barres(commander, "COMMANDER")} {...carte("COMMANDER")} />
        <CarteBarres icone="panier" teinte={ETATS_PIECE.ROUTE.couleur} titre="En commande" valeur={argent(totalEtat(route, "ROUTE"), 0)} aide="Voir la liste des pièces en commande"
          note={route.length ? `${nbPieces(route.length)}, ${commandes} commande${commandes > 1 ? "s" : ""}` : "aucune commande"} barres={barres(route, "ROUTE")} {...carte("ROUTE")} />
        <CarteBarres icone="tendance" teinte={VERT} titre={`Vendu en ${nomMois(courant.cle)}`} valeur={argent(courant.total, 0)} aide="Pièces sorties sur les bons, au prix de vente de leur fiche. Voir lesquelles"
          note={courant.qte > 0 ? `${formaterQte(courant.qte)} pièce${courant.qte > 1 ? "s" : ""} sortie${courant.qte > 1 ? "s" : ""}` : "aucune pièce sortie"} {...carte("VENDUES")}
          barres={mois.map((m) => ({ cle: m.cle, total: m.total, couleur: m.cle === courant.cle ? VERT : `color-mix(in srgb, ${VERT} 38%, var(--surface))`, titre: `${libelleMois(m.cle)} : ${argent(m.total, 0)}` }))} />
      </div>
    </div>
  );
}
