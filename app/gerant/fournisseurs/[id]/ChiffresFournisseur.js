"use client";

// Les quatre chiffres d'un fournisseur : ce qu'on lui doit, ce qui est en
// route (sans l'Inventaire : sa dernière facture), les achats mois par mois,
// puis année par année

import { pluriel } from "@/lib/bonsVisuel";
import { dateFacture } from "@/lib/facturesVisuel";
import { argent } from "@/lib/format";
import { ETATS_FOURNISSEUR as ETATS, comparaisonAnnee, facturesEchues, nbPieces, piecesCommande, totalCommande, totalFactures, valeurEtat } from "@/lib/fournisseurVisuel";
import { libelleMois } from "@/lib/regroupementDates";
import CarteBarres from "../../../components/CarteBarres";

const NB_MOIS = 7; // assez pour la tendance, sans serrer le titre
const VIDE = [{ cle: "vide", total: 0 }];
const VERT = ETATS.JOUR.couleur, ROUGE = ETATS.RETARD.couleur, BLEU = ETATS.ROUTE.couleur, MAUVE = "#8a6bbd";
const pale = (couleur) => `color-mix(in srgb, ${couleur} 42%, var(--surface))`;
const enRouge = (texte) => <b style={{ color: "var(--danger)" }}>{texte}</b>;

export default function ChiffresFournisseur({ f, factures, parAnnee, mois, stock, maintenant }) {
  const du = totalFactures(f.payer), echues = facturesEchues(f, maintenant), tard = totalFactures(echues);
  const annee = mois[mois.length - 1].slice(0, 4), compare = comparaisonAnnee(f.annee, f.avant);
  const enRetard = f.route.filter((c) => c.retard > 0).length;
  const ans = [...parAnnee].reverse(), nb = ans.reduce((n, a) => n + a.nb, 0);
  const recentes = factures.slice(0, 8).reverse(), derniere = factures[0];
  return (
    <div className="factures-cartes">
      <div className="grille">
        <CarteBarres icone="banque" teinte={du > 0 ? ROUGE : VERT} titre="À payer" valeur={argent(du)} note={tard > 0 ? enRouge(tard < du - 0.005 ? `${argent(tard)} en retard` : "en retard") : du > 0 ? `${pluriel(f.payer.length, "facture")}, rien en retard` : "rien à payer"} aide="Voir ses factures à payer" href={`/gerant/comptabilite/comptes-a-payer?fournisseur=${f.id}`}
          barres={du > 0 ? f.payer.slice(0, 10).map((d) => ({ cle: d.id, total: d.montant, couleur: echues.includes(d) ? ROUGE : pale(ROUGE), titre: `${d.description || "Facture"} : ${argent(d.montant)}` })) : VIDE} />
        {stock
          ? <CarteBarres icone="camion" teinte={BLEU} titre="En route" valeur={argent(valeurEtat(f, "ROUTE"), 0)} note={enRetard ? enRouge(`${pluriel(f.route.length, "commande")}, ${enRetard} en retard`) : f.route.length ? `${pluriel(f.route.length, "commande")}, ${nbPieces(f.route.reduce((n, c) => n + piecesCommande(c), 0))}` : f.delai ? `livre en ${pluriel(f.delai, "jour")} d'habitude` : "aucune livraison"} aide="Une barre par commande"
            barres={f.route.length ? f.route.map((c) => ({ cle: c.id, total: totalCommande(c), couleur: c.retard > 0 ? ROUGE : BLEU, titre: `${c.numero} : ${argent(totalCommande(c))}` })) : VIDE} />
          : <CarteBarres icone="document" teinte={BLEU} titre="Dernière facture" valeur={derniere ? argent(derniere.montant) : "Aucune"} note={derniere ? dateFacture(derniere.dateFacture, maintenant) : "pas encore de facture"} aide="Ses dernières factures"
            barres={recentes.length ? recentes.map((d, i) => ({ cle: d.id, total: Math.max(0, d.montant), couleur: i === recentes.length - 1 ? BLEU : pale(BLEU), titre: `${dateFacture(d.dateFacture, maintenant)} : ${argent(d.montant)}` })) : VIDE} />}
        <CarteBarres icone="tendance" teinte={VERT} titre={`Achats en ${annee}`} valeur={argent(f.annee, 0)} note={compare ? `${compare.signe} sur ${annee - 1}` : "taxes comprises"} aide="Achats, mois par mois"
          barres={mois.map((cle, i) => ({ cle, total: Math.max(0, f.mois[i]), couleur: i === mois.length - 1 ? VERT : pale(VERT), titre: `${libelleMois(cle)} : ${argent(f.mois[i], 0)}` })).slice(-NB_MOIS)} />
        <CarteBarres icone="calendrier" teinte={MAUVE} titre="Depuis le début" valeur={argent(ans.reduce((s, a) => s + a.total, 0), 0)} note={nb ? `${pluriel(nb, "facture")} depuis ${ans[0].annee}` : "aucun achat encore"} aide="Achats, année par année"
          barres={ans.length ? ans.slice(-8).map((a) => ({ cle: a.annee, total: Math.max(0, a.total), couleur: a.annee === annee ? MAUVE : pale(MAUVE), titre: `${a.annee} : ${argent(a.total, 0)}` })) : VIDE} />
      </div>
    </div>
  );
}
