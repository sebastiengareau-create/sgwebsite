"use client";

// Les quatre cartes des Fournisseurs : ce qui est à commander, en route et à
// payer, une barre par fournisseur, et les achats de l'année, une par mois.
// Sans l'Inventaire : en retard, à payer, achats du mois et de l'année.

import { argent } from "@/lib/format";
import { ETATS_FOURNISSEUR as ETATS, comparaisonAnnee, facturesEchues, fournisseursEtat, livraisons, piecesCommande, nbPieces, totalFactures, valeurEtat } from "@/lib/fournisseurVisuel";
import { pluriel } from "@/lib/bonsVisuel";
import { libelleMois } from "@/lib/regroupementDates";
import CarteBarres from "../../components/CarteBarres";

const VIDE = [{ cle: "vide", total: 0 }];
const VERT = ETATS.JOUR.couleur, ROUGE = ETATS.RETARD.couleur;
const PALE = `color-mix(in srgb, ${ROUGE} 42%, var(--surface))`;
const NOM_MOIS = new Intl.DateTimeFormat("fr-CA", { month: "long", timeZone: "UTC" });
const enRouge = (texte) => <b style={{ color: "var(--danger)" }}>{texte}</b>;
const total = (liste) => liste.reduce((s, x) => s + x.total, 0);

// fournisseurs : ceux de la page ; mois : ses douze clés ; choix : l'état
// filtré, « TOUT » ou null ; onChoix : filtre la liste
export default function ChiffresFournisseurs({ fournisseurs, mois, stock, maintenant, choix, onChoix }) {
  const annee = mois[mois.length - 1].slice(0, 4);
  const enBarres = (liste, valeur, couleur) => liste.map((f) => ({ cle: f.id, total: valeur(f), couleur: couleur(f), titre: `${f.nom} : ${argent(valeur(f), 0)}` })).sort((a, b) => b.total - a.total);
  const barres = (etat) => enBarres(fournisseursEtat(fournisseurs, etat, true, maintenant), (f) => valeurEtat(f, etat), () => ETATS[etat].couleur);
  const montrer = (liste) => (liste.length ? liste.slice(0, 10) : VIDE);
  const carte = (cle) => ({ actif: choix === cle, onClick: () => onChoix(cle) });

  const parMois = mois.map((cle, i) => ({
    cle, total: Math.max(0, fournisseurs.reduce((s, f) => s + f.mois[i], 0)), couleur: cle === mois[mois.length - 1] ? VERT : `color-mix(in srgb, ${VERT} 38%, var(--surface))`,
  })).map((m) => ({ ...m, titre: `${libelleMois(m.cle)} : ${argent(m.total, 0)}` }));
  const achats = fournisseurs.reduce((s, f) => s + f.annee, 0);
  const compare = comparaisonAnnee(achats, fournisseurs.reduce((s, f) => s + f.avant, 0));
  const noteAnnee = compare ? `${compare.signe} sur ${annee - 1}` : pluriel(fournisseurs.filter((f) => f.annee > 0).length, "fournisseur");

  const echues = fournisseurs.flatMap((f) => facturesEchues(f, maintenant));
  const payer = enBarres(fournisseurs.filter((f) => f.payer.length), (f) => valeurEtat(f, "PAYER"), (f) => (facturesEchues(f, maintenant).length ? ROUGE : PALE));
  const nbFactures = pluriel(fournisseurs.reduce((n, f) => n + f.payer.length, 0), "facture");

  if (!stock) {
    const retard = enBarres(fournisseurs.filter((f) => facturesEchues(f, maintenant).length), (f) => totalFactures(facturesEchues(f, maintenant)), () => ROUGE);
    const ceMois = parMois[parMois.length - 1];
    const plusGros = enBarres(fournisseurs.filter((f) => f.annee > 0), (f) => f.annee, () => VERT);
    return (
      <div className="factures-cartes">
        <div className="grille">
          <CarteBarres icone="alerte" teinte={ROUGE} titre="En retard" valeur={argent(totalFactures(echues), 0)} aide="Voir à qui payer sans tarder" note={echues.length ? enRouge(pluriel(echues.length, "facture")) : "rien en retard"} barres={montrer(retard)} {...carte("RETARD")} />
          <CarteBarres icone="banque" teinte={ETATS.COMMANDER.couleur} titre="À payer" valeur={argent(total(payer), 0)} aide="Voir qui payer" note={payer.length ? nbFactures : "rien à payer"} barres={montrer(payer)} {...carte("DUS")} />
          <CarteBarres icone="calendrier" teinte={ETATS.ROUTE.couleur} titre={`Achats de ${NOM_MOIS.format(new Date(`${ceMois.cle}-15`))}`} valeur={argent(ceMois.total, 0)} note="mois par mois" barres={parMois.map((m) => ({ ...m, couleur: m === ceMois ? ETATS.ROUTE.couleur : `color-mix(in srgb, ${ETATS.ROUTE.couleur} 38%, var(--surface))` }))} />
          <CarteBarres icone="tendance" teinte={VERT} titre={`Achats en ${annee}`} valeur={argent(achats, 0)} aide="Voir tous les fournisseurs, le plus gros d'abord" note={noteAnnee} barres={montrer(plusGros)} {...carte("TOUT")} />
        </div>
      </div>
    );
  }

  const commander = barres("COMMANDER"), route = barres("ROUTE");
  const enRoute = livraisons(fournisseurs), enRetard = enRoute.filter((c) => c.retard > 0).length;
  const pieces = fournisseurs.reduce((n, f) => n + f.commander.length, 0);
  return (
    <div className="factures-cartes">
      <div className="grille">
        <CarteBarres icone="panier" teinte={ETATS.COMMANDER.couleur} titre="À commander" valeur={argent(total(commander), 0)} aide="Voir chez qui commander"
          note={commander.length ? `${pieces ? `${nbPieces(pieces)}, ` : ""}${pluriel(commander.length, "fournisseur")}` : "rien pour l'instant"} barres={montrer(commander)} {...carte("COMMANDER")} />
        <CarteBarres icone="camion" teinte={ETATS.ROUTE.couleur} titre="En route" valeur={argent(total(route), 0)} aide="Voir les livraisons attendues"
          note={enRetard ? enRouge(`${pluriel(enRoute.length, "commande")}, ${enRetard} en retard`) : enRoute.length ? nbPieces(enRoute.reduce((n, c) => n + piecesCommande(c), 0)) : "aucune livraison"} barres={montrer(route)} {...carte("ROUTE")} />
        <CarteBarres icone="banque" teinte={ROUGE} titre="À payer" valeur={argent(total(payer), 0)} aide="Voir qui payer"
          note={echues.length ? enRouge(`${argent(totalFactures(echues), 0)} en retard`) : payer.length ? nbFactures : "rien à payer"} barres={montrer(payer)} {...carte("PAYER")} />
        <CarteBarres icone="tendance" teinte={VERT} titre={`Achats en ${annee}`} valeur={argent(achats, 0)} aide="Voir tous les fournisseurs, le plus gros d'abord" note={noteAnnee} barres={parMois} {...carte("TOUT")} />
      </div>
    </div>
  );
}
