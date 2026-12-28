"use client";

// Les quatre chiffres d'une commande : ce qu'elle vaut, ce qui est arrivé, ce
// qui a été facturé, et quand elle devrait arriver (sinon le délai habituel du
// fournisseur, une barre par livraison passée)

import { jourBon, pluriel } from "@/lib/bonsVisuel";
import { COLONNES_COMMANDES as COLONNES, estEnAttente, piecesCommandees, piecesRecues, totalCommande } from "@/lib/commandesVisuel";
import { argent } from "@/lib/format";
import { nbPieces, quandAttendue } from "@/lib/fournisseurVisuel";
import { joursOuvrablesEntre } from "@/lib/joursFeries";
import { cleJourQuebec } from "@/lib/regroupementDates";
import CarteBarres from "../../../../components/CarteBarres";

const VIDE = [{ cle: "vide", total: 0 }];
const NB = 8;
const AMBRE = COLONNES.COMMANDER.couleur, BLEU = COLONNES.ROUTE.couleur, VERT = COLONNES.RECUE.couleur, MAUVE = COLONNES.BROUILLON.couleur, ROUGE = "#d64545";
const pale = (couleur) => `color-mix(in srgb, ${couleur} 38%, var(--surface))`;
const barres = (liste) => (liste.length ? liste.slice(0, NB) : VIDE);

// lignes, total : ceux à l'écran ; livraisons : [{ envoyee, recue }] du
// fournisseur, la plus récente d'abord
export default function ChiffresCommande({ commande: c, lignes, total, livraisons, maintenant }) {
  const unites = lignes.reduce((n, l) => n + l.qte, 0);
  const attendues = piecesCommandees(c), recues = piecesRecues(c), facture = c.depenses.reduce((s, d) => s + d.montant, 0);
  const impayees = c.depenses.filter((d) => d.statut === "IMPAYEE").length;
  const tard = c.retard > 0 || c.relance;
  const delais = livraisons.slice(0, NB).reverse().map((l) => ({ ...l, jours: Math.max(1, joursOuvrablesEntre(l.envoyee, l.recue)) }));
  const arrivee = !estEnAttente(c) ? (c.delai ? pluriel(c.delai, "jour") : "Inconnu") : c.retard > 0 ? pluriel(c.retard, "jour") : c.relance ? "À relancer" : c.attendue ? quandAttendue(c.attendue, cleJourQuebec(maintenant)) : `Depuis le ${jourBon(c.le)}`;
  const noteArrivee = c.retard > 0 ? "de plus que d'habitude" : c.relance ? `passée le ${jourBon(c.le)}` : estEnAttente(c) ? (c.delai ? `livre en ${pluriel(c.delai, "jour")} d'habitude` : "pas encore de délai connu") : c.delai ? "ouvrables pour livrer" : "pas encore assez de livraisons";
  return (
    <div className="factures-cartes">
      <div className="grille">
        <CarteBarres icone="panier" teinte={AMBRE} titre="Commandé" valeur={argent(total)} note={`${nbPieces(unites)}, avant taxes`} aide="Une barre par pièce"
          barres={barres(lignes.map((l) => ({ cle: l.cle, total: l.total, couleur: AMBRE, titre: `${l.nom} : ${argent(l.total)}` })))} />
        <CarteBarres icone="boite" teinte={VERT} titre="Reçu" valeur={`${recues} sur ${attendues}`} note={!attendues ? "aucune pièce encore" : recues >= attendues ? "tout est arrivé" : c.statut === "RECUE" ? "close sans le reste" : recues ? `${attendues - recues} encore attendue${attendues - recues > 1 ? "s" : ""}` : "rien d'arrivé encore"} aide="Une barre par pièce"
          barres={barres(c.lignes.map((l) => ({ cle: l.id, total: l.qteRecue, couleur: VERT, titre: `${l.piece.nom} : ${l.qteRecue} sur ${l.qteCommandee}` })))} />
        <CarteBarres icone="banque" teinte={impayees ? ROUGE : MAUVE} titre="Facturé" valeur={argent(facture)} note={!c.depenses.length ? `prévu ${argent(totalCommande(c), 0)} avant taxes` : impayees ? <b style={{ color: "var(--danger)" }}>{pluriel(impayees, "facture")} à payer</b> : "payé, taxes comprises"} aide="Une barre par réception, taxes comprises"
          barres={barres(c.depenses.map((d) => ({ cle: d.id, total: d.montant, couleur: d.statut === "IMPAYEE" ? ROUGE : MAUVE, titre: `${d.description} : ${argent(d.montant)}` })))} />
        <CarteBarres icone="camion" teinte={tard ? ROUGE : BLEU} titre={c.retard > 0 ? "En retard" : estEnAttente(c) ? "Attendue" : "Délai habituel"} valeur={arrivee} note={tard ? <b style={{ color: "var(--danger)" }}>{noteArrivee}</b> : noteArrivee} aide="Ses dernières livraisons, en jours ouvrables"
          barres={delais.length ? delais.map((l, i) => ({ cle: `${l.envoyee}-${i}`, total: l.jours, couleur: i === delais.length - 1 ? BLEU : pale(BLEU), titre: `Passée le ${jourBon(`${l.envoyee}T12:00:00Z`)} : ${pluriel(l.jours, "jour")}` })) : VIDE} />
      </div>
    </div>
  );
}
