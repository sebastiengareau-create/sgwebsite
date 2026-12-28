"use client";

// Les quatre cartes des Commandes : à commander (une barre par fournisseur), à
// envoyer et en route (une par commande), et ce qui a été reçu, mois par mois.

import { pluriel } from "@/lib/bonsVisuel";
import { COLONNES_COMMANDES as COLONNES, aRelancer, estEnAttente, piecesCommandees, resteARecevoir, totalCommande } from "@/lib/commandesVisuel";
import { argent } from "@/lib/format";
import { nbPieces } from "@/lib/fournisseurVisuel";
import { libelleMois } from "@/lib/regroupementDates";
import CarteBarres from "../../../components/CarteBarres";

const VIDE = [{ cle: "vide", total: 0 }];
const ROUGE = "#d64545", VERT = COLONNES.RECUE.couleur;
const NOM_MOIS = new Intl.DateTimeFormat("fr-CA", { month: "long", timeZone: "UTC" });
const somme = (liste) => liste.reduce((s, x) => s + x.total, 0);

// groupes : groupesACommander ; choix : la colonne filtrée ou null ; onChoix
export default function ChiffresCommandes({ commandes, groupes, noms, receptions, maintenant, choix, onChoix }) {
  const enBarres = (liste, couleur) => liste.map((c) => ({ cle: c.id, total: totalCommande(c), couleur: couleur(c), titre: `${c.numero}, ${c.fournisseur.nom} : ${argent(totalCommande(c), 0)}` })).sort((a, b) => b.total - a.total);
  const montrer = (barres) => (barres.length ? barres.slice(0, 10) : VIDE);
  const carte = (cle) => ({ actif: choix === cle, onClick: () => onChoix(cle) });

  const commander = groupes.map((g) => ({ cle: g.id, total: g.total, couleur: COLONNES.COMMANDER.couleur, titre: `${noms[g.fournisseurId] || "Sans fournisseur"} : ${argent(g.total, 0)}` }));
  const pieces = groupes.reduce((n, g) => n + g.pieces.length, 0), epuisees = groupes.reduce((n, g) => n + g.epuisees, 0);
  const brouillons = commandes.filter((c) => c.statut === "BROUILLON"), route = commandes.filter(estEnAttente);
  const tard = route.filter((c) => aRelancer(c, maintenant)).length;
  const envoyer = enBarres(brouillons, () => COLONNES.BROUILLON.couleur), attendues = enBarres(route, (c) => (aRelancer(c, maintenant) ? ROUGE : COLONNES.ROUTE.couleur));
  const ceMois = receptions[receptions.length - 1];
  return (
    <div className="factures-cartes">
      <div className="grille">
        <CarteBarres icone="panier" teinte={COLONNES.COMMANDER.couleur} titre="À commander" valeur={argent(somme(commander), 0)} aide="Voir les pièces à commander"
          note={!pieces ? "rien pour l'instant" : <>{nbPieces(pieces)}{epuisees > 0 && <>, <b style={{ color: "var(--danger)" }}>{pluriel(epuisees, "épuisée")}</b></>}</>} barres={montrer(commander)} {...carte("COMMANDER")} />
        <CarteBarres icone="document" teinte={COLONNES.BROUILLON.couleur} titre="À envoyer" valeur={argent(somme(envoyer), 0)} aide="Voir les commandes pas encore passées"
          note={brouillons.length ? `${pluriel(brouillons.length, "commande")}, ${nbPieces(brouillons.reduce((n, c) => n + piecesCommandees(c), 0))}` : "aucune en préparation"} barres={montrer(envoyer)} {...carte("BROUILLON")} />
        <CarteBarres icone="camion" teinte={COLONNES.ROUTE.couleur} titre="En route" valeur={argent(somme(attendues), 0)} aide="Voir les livraisons attendues"
          note={tard ? <b style={{ color: "var(--danger)" }}>{`${pluriel(route.length, "commande")}, ${tard} à relancer`}</b> : route.length ? nbPieces(route.reduce((n, c) => n + resteARecevoir(c), 0)) : "aucune livraison"} barres={montrer(attendues)} {...carte("ROUTE")} />
        <CarteBarres icone="boite" teinte={VERT} titre={`Reçu en ${NOM_MOIS.format(new Date(`${ceMois.cle}-15`))}`} valeur={argent(ceMois.total, 0)} aide="Voir les commandes reçues. Taxes comprises, mois par mois" note={ceMois.n ? `${pluriel(ceMois.n, "réception")}, taxes comprises` : "rien reçu encore"}
          barres={receptions.map((m) => ({ cle: m.cle, total: Math.max(0, m.total), couleur: m === ceMois ? VERT : `color-mix(in srgb, ${VERT} 38%, var(--surface))`, titre: `${libelleMois(m.cle)} : ${argent(m.total, 0)}` }))} {...carte("RECUE")} />
      </div>
    </div>
  );
}
