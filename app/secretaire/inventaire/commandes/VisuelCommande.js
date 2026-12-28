"use client";

// Ce qu'une commande de pièces montre partout : l'image de son fournisseur,
// ses étapes, où en est sa livraison, ses cartes du tableau et ses rangées de
// la liste. Styles : .carte-piece, .etapes, .inv-rangs et .cmd-*, globals.css.

import { jourBon, pluriel } from "@/lib/bonsVisuel";
import {
  COLONNES_COMMANDES as COLONNES, ETATS_COMMANDE as ETATS, FILTRES_EN_COURS, aRelancer, carteCommande, etapesCommande, piecesCommandees, piecesRecues, texteDepuis, totalCommande,
} from "@/lib/commandesVisuel";
import { argent } from "@/lib/format";
import { nbPieces, texteLivraison } from "@/lib/fournisseurVisuel";
import { cleJourQuebec } from "@/lib/regroupementDates";
import { ImageFournisseur, JaugeLivraison } from "../../../gerant/fournisseurs/VisuelFournisseur";
import { Icone } from "../../../components/StyleSection";

const SANS_IMAGE = { image: "colis" };

// Sa pastille : en retard, elle passe au rouge
export function etatAffiche(c, maintenant) {
  const e = ETATS[c.statut] || { court: c.statut, icone: "document", classe: "annulee", couleur: "#7c838c" };
  return aRelancer(c, maintenant) ? { ...e, court: "À relancer", icone: "alerte", classe: "retard" } : e;
}

export function Etapes({ statut }) {
  const etapes = etapesCommande(statut);
  return (
    <ol className="etapes" style={{ gridTemplateColumns: `repeat(${etapes.length}, 1fr)` }} aria-label="Étapes de la commande">
      {etapes.map((e) => <li key={e.cle} className={e.etat === "fait" ? "fait" : e.etat === "actuel" ? (statut === "RECUE" ? "fait" : "ici") : undefined} aria-current={e.etat === "actuel" ? "step" : undefined}><i>{(e.etat === "fait" || statut === "RECUE") && "✓"}</i>{e.libelle}</li>)}
    </ol>
  );
}

// En route : depuis quand, et quand elle devrait arriver d'après ses autres
// livraisons
export function Arrivee({ c, maintenant }) {
  const { texte, alerte } = texteLivraison(c, cleJourQuebec(maintenant));
  return (
    <div className="arrivee">
      <p><span>Passée le {jourBon(c.le)}</span><b className={alerte ? "danger" : undefined}>{texte}</b></p>
      <JaugeLivraison commande={c} delai={c.delai} />
      {c.delai && <p><span>Il livre en {pluriel(c.delai, "jour")} ouvrable{c.delai > 1 ? "s" : ""} d&apos;habitude</span></p>}
    </div>
  );
}

// Les pièces reçues, sur celles commandées
function JaugeRecues({ c }) {
  const n = piecesCommandees(c);
  return <span className="jauge" style={{ "--c": ETATS.RECUE.couleur }} aria-hidden="true"><u style={{ width: `${n ? (piecesRecues(c) / n) * 100 : 0}%` }} /></span>;
}

export function CarteCommande({ c, fournisseur, maintenant, choisie, onClick }) {
  const carte = carteCommande(c, maintenant);
  return (
    <button type="button" id={`commande-${c.id}`} className="carte-atelier carte-piece" aria-current={choisie || undefined} onClick={onClick}>
      <span className="photo"><ImageFournisseur f={fournisseur || SANS_IMAGE} /></span>
      <span className="qui"><b>{c.numero}</b><span className="ref">{c.fournisseur.nom}</span></span>
      {c.statut === "RECUE_PARTIELLE" ? <JaugeRecues c={c} /> : c.statut === "ENVOYEE" && <JaugeLivraison commande={c} delai={c.delai} />}
      <span className="bas"><small className={carte.ton}>{carte.gauche}</small><b className={carte.alerte ? "alerte" : undefined}>{carte.droite}</b></span>
      {c.bons.length > 0 && c.statut !== "RECUE" && <span className="bo">Bon {c.bons.map((b) => b.numero).slice(0, 2).join(", ")}{c.bons.length > 2 && ` + ${c.bons.length - 2}`} en attente</span>}
    </button>
  );
}

// Ce qu'il y a à commander chez un fournisseur (groupesACommander)
export function CarteGroupe({ g, fournisseur, choisie, onClick }) {
  return (
    <button type="button" id={`commande-${g.id}`} className="carte-atelier carte-piece" aria-current={choisie || undefined} onClick={onClick}>
      <span className="photo"><ImageFournisseur f={fournisseur || SANS_IMAGE} /></span>
      <span className="qui"><b>{fournisseur?.nom || "Sans fournisseur"}</b><span className="ref">{nbPieces(g.pieces.length)}</span></span>
      <span className="bas"><small className={g.epuisees ? "danger" : fournisseur ? undefined : "attention"}>{g.epuisees ? pluriel(g.epuisees, "épuisée") : fournisseur ? "au minimum" : "chez qui ?"}</small><b>{argent(g.total, 0)}</b></span>
    </button>
  );
}

export function RangeesCommandes({ commandes, fournisseurs, maintenant, choisie, onOuvrir }) {
  return (
    <div className="inv-rangs fourn-rangs">
      {commandes.map((c) => {
        const e = etatAffiche(c, maintenant), pieces = piecesCommandees(c), recues = piecesRecues(c);
        return (
          <button key={c.id} type="button" id={`commande-${c.id}`} onClick={() => onOuvrir(c)} className={c.statut === "ANNULEE" ? "eteinte" : undefined} aria-current={c.id === choisie || undefined} style={{ "--c": "transparent" }}>
            <span className="im"><ImageFournisseur f={fournisseurs.get(c.fournisseurId) || SANS_IMAGE} taille={42} /></span>
            <span className="quoi"><b>{c.numero}</b><small>{c.fournisseur.nom}</small></span>
            <span className="ou">{pieces ? nbPieces(pieces) : "Aucune pièce"}<small>{recues > 0 && c.statut !== "RECUE" ? pluriel(recues, "reçue") : texteDepuis(c, maintenant)}</small></span>
            <span className="etat"><i style={{ "--c": aRelancer(c, maintenant) ? FILTRES_EN_COURS.RELANCER.couleur : c.statut === "RECUE_PARTIELLE" ? COLONNES.COMMANDER.couleur : e.couleur }}>{e.court}</i></span>
            <span className="nb"><b>{argent(totalCommande(c), 0)}</b><JaugeRecues c={c} /></span>
          </button>
        );
      })}
    </div>
  );
}

// Le choix d'un fournisseur : ceux qui nous vendent des pièces d'abord, puis
// les autres. texte(f) : ce qui suit son nom
export function OptionsFournisseurs({ fournisseurs, texte = () => "" }) {
  const options = (liste) => liste.map((f) => <option key={f.id} value={f.id}>{f.nom}{texte(f)}</option>);
  const vendeurs = fournisseurs.filter((f) => f.vend), autres = fournisseurs.filter((f) => !f.vend);
  return vendeurs.length && autres.length ? <><optgroup label="Déjà pour des pièces">{options(vendeurs)}</optgroup><optgroup label="Autres fournisseurs">{options(autres)}</optgroup></> : options(fournisseurs);
}

export const Pastille = ({ etat: e }) => <span className={`facture-statut ${e.classe}`}><Icone nom={e.icone} taille={13} />{e.court}</span>;
