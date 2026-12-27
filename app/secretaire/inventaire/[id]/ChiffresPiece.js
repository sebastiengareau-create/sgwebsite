"use client";

// Les quatre chiffres d'une pièce : ce que vaut son stock, ses ventes de six
// mois, ce qu'elle rapporte et son coûtant d'un achat à l'autre.

import { dateFacture } from "@/lib/facturesVisuel";
import { argent } from "@/lib/format";
import { ETATS_PIECE, margePiece } from "@/lib/inventaireVisuel";
import { arrondirQte, formaterQte } from "@/lib/quantites";
import { libelleMois } from "@/lib/regroupementDates";
import CarteBarres from "../../../components/CarteBarres";

const VIDE = [{ cle: "vide", total: 0 }];
const VERT = "#2f8f4f", BLEU = "#3b74c9", MAUVE = "#8a6bbd";
const pale = (couleur) => `color-mix(in srgb, ${couleur} 42%, var(--surface))`;

export default function ChiffresPiece({ piece: p, detail: d, maintenant }) {
  const couleur = d.etat ? ETATS_PIECE[d.etat].couleur : VERT;
  const vendues = arrondirQte(d.mois.reduce((t, m) => t + m.qte, 0)), marge = margePiece(p.prix, p.coutant);
  const soldes = p.mouvements.slice(0, 8).reverse();
  const achats = p.lignesDepense.filter((l) => l.qteRecue > 0).slice(0, 6).map((l) => ({ cle: l.id, total: l.montant / l.qteRecue, le: l.depense.dateFacture, chez: l.depense.fournisseur.nom })).reverse();
  const dernier = achats[achats.length - 1], avant = achats[achats.length - 2], ecart = dernier && avant ? Math.round((dernier.total / avant.total - 1) * 100) : 0;
  return (
    <div className="factures-cartes">
      <div className="grille">
        <CarteBarres icone="boite" teinte={couleur} titre="En stock" valeur={formaterQte(p.qte)} note={p.qte > 0 ? `${argent(p.qte * p.coutant)} au coûtant` : p.qteMin > 0 ? `minimum ${p.qteMin}` : "rien sur la tablette"} aide="Ce qui restait après chaque entrée ou sortie"
          barres={soldes.length ? soldes.map((m, i) => ({ cle: m.id, total: Math.max(0, m.solde), couleur: i === soldes.length - 1 ? couleur : pale(couleur), titre: `${dateFacture(m.creeLe, maintenant)} : ${formaterQte(m.solde)}` })) : VIDE} />
        <CarteBarres icone="tendance" teinte={BLEU} titre="Vendues" valeur={formaterQte(vendues)} note={vendues ? `en six mois, ${argent(d.mois.reduce((t, m) => t + m.total, 0))}` : "aucune vente en six mois"}
          barres={d.mois.map((m, i) => ({ cle: m.cle, total: m.qte, couleur: i === d.mois.length - 1 ? BLEU : pale(BLEU), titre: `${libelleMois(m.cle)} : ${formaterQte(m.qte)}` }))} />
        <CarteBarres icone="etiquette" teinte="var(--marque)" titre="Profit par pièce" valeur={p.coutant > 0 ? argent(p.prix - p.coutant) : "—"} note={marge === null ? (p.prix > 0 ? "coûtant à inscrire" : "prix à inscrire") : marge < 0 ? <b style={{ color: "var(--danger)" }}>vendue à perte</b> : `${marge} % du prix de vente`} aide="Le coûtant à côté du prix de vente"
          barres={[{ cle: "coutant", total: p.coutant || 0, couleur: "color-mix(in srgb, var(--marque) 42%, var(--surface))", titre: `Coûtant : ${argent(p.coutant || 0)}` }, { cle: "prix", total: p.prix, couleur: "var(--marque)", titre: `Prix de vente : ${argent(p.prix)}` }]} />
        <CarteBarres icone="panier" teinte={MAUVE} titre="Dernier achat" valeur={dernier ? argent(dernier.total) : "Aucun"} note={!dernier ? "pas encore achetée" : ecart ? `${Math.abs(ecart)} % ${ecart > 0 ? "plus" : "moins"} cher que l'avant-dernier` : `${dernier.chez}, ${dateFacture(dernier.le, maintenant)}`}
          barres={achats.length ? achats.map((a, i) => ({ cle: a.cle, total: a.total, couleur: i === achats.length - 1 ? MAUVE : pale(MAUVE), titre: `${dateFacture(a.le, maintenant)}, ${a.chez} : ${argent(a.total)}` })) : VIDE} />
      </div>
    </div>
  );
}
