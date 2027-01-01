"use client";

// En-tête d'une liste (Bons, Factures, Soumissions, Comptes à payer,
// Inventaire, Fournisseurs, Clients, Calendrier, Employés, Pneus, Notifications,
// Rappels d'entretien, Textos, Jobs en déplacement, Véhicules à vendre,
// Abonnements, Documents, Barème, Paramètres, pages de la Comptabilité et de
// la Paie) : une image réaliste
// de la situation — les planchettes devant l'atelier (une auto, ou un motorisé pour
// la déclinaison VR), les factures à côté du terminal, les soumissions à
// signer, les enveloppes à payer, les tablettes de pièces, les camions des
// livraisons, le tableau des clés, les places réservées du stationnement, les
// casiers du vestiaire, les étiquettes des jeux de pneus, le babillard des
// avis, les cartes de rappel, les téléphones des textos, les panneaux de route,
// les pancartes des véhicules à vendre, les chemises, les ententes et les tablettes
// des Abonnements, les lettres, les rapports, les écrans de réglage — où les vraies données sont imprimées sur les papiers.
// Un clic sur un papier ouvre sa fiche. À gauche (dessous au téléphone), le
// titre, la phrase du jour et les boutons. Autour de 220 px : la liste paraît
// sans défiler. Styles : .bandeau-photo, globals.css ; géométrie des images :
// lib/decorsBandeaux.js.

import Link from "next/link";
import { estVr } from "@/lib/client";
import { DECORS, TAILLES_DECOR, imageDecor, matriceVers } from "@/lib/decorsBandeaux";

const surLImage = ({ l, h, texte }, coins) => ({ width: l, height: h, fontSize: texte, transform: matriceVers(coins, l, h) });

function Decor({ decor, variante, papiers, ecrans }) {
  const d = DECORS[decor][variante];
  const montres = papiers.slice(0, d.papiers.length);
  const { l, h } = TAILLES_DECOR[variante];
  return (
    <div className={`decor ${variante}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={imageDecor(decor, variante, montres.length, estVr)} alt="" width={l} height={h} loading="lazy" decoding="async" />
      {montres.map((p, i) => (
        <Link key={p.id} href={p.href} onClick={p.onClick} className={`papier ${p.genre || "lettre"}`} title={p.texte} aria-label={p.texte} style={surLImage(d.papier, d.papiers[i])}>
          <Papier {...p} />
        </Link>
      ))}
      {Object.entries(ecrans).map(([nom, contenu]) => d[nom] && (
        <div key={nom} className={`ecran ${nom}`} aria-hidden="true" style={surLImage(d[nom], d[nom].coins)}>{contenu}</div>
      ))}
    </div>
  );
}

// Ce qui est imprimé sur un papier : en-tête et numéro, à qui, le détail, le
// montant, puis l'état — au tampon encreur, de sa couleur — ou le pied d'une
// étiquette de tablette (ce qui reste, et le minimum), de la porte d'un camion
// (le jour où il est attendu), de la fiche d'une clé (depuis quand), d'un
// panneau « Réservé » (dans combien de temps, ou le retard) ou d'un casier (ses
// heures, sa place)
function Papier({ entete, numero, nom, detail, note, montant, tampon, couleur, pied }) {
  return (
    <>
      {(entete || numero) && <span className="haut"><span>{entete}</span><b>{numero}</b></span>}
      <strong>{nom}</strong>
      {detail && <span className="detail">{detail}</span>}
      {note && <span className="note">{note}</span>}
      {montant && <span className="montant">{montant}</span>}
      {pied && <span className="pied-etiquette"><b>{pied[0]}</b><span>{pied[1]}</span></span>}
      {tampon && <span className="tampon" style={{ color: couleur }}>{tampon}</span>}
    </>
  );
}

// decor : bons | factures | soumissions | payer | inventaire | fournisseurs |
// fournisseurs-boites | clients | calendrier | employes | pneus | notifications |
// rappels | textos | deplacements | vente | dossiers | ententes | parc ; papiers : [{ id, href, texte (au
// survol et pour les lecteurs d'écran), genre (planchette, lettre, enveloppe,
// etiquette, camion, fiche, place, casier ; « camion tard », « place tard »,
// « casier voir » en rouge ; « casier pause », « casier pas », « casier fini » ; « casier jeu » : un jeu de pneus ;
// « avis argent », « avis urgent » : un avis au babillard,
// postale (un rappel), telephone, route, pancarte, dossier (une chemise), tablette),
// entete, numero, nom, detail, note, montant, tampon, couleur, pied : [gauche,
// droite], onClick }], les plus pressants d'abord ; papiersEtroit : ceux de l'image étroite s'ils diffèrent ; ecrans :
// { ecran, calendrier, lcd } ; children : les boutons
export default function BandeauPhoto({ decor, titre, phrase, papiers = [], papiersEtroit = papiers, ecrans = {}, children }) {
  return (
    <section className="bandeau-photo">
      <Decor decor={decor} variante="etroit" papiers={papiersEtroit} ecrans={ecrans} />
      <Decor decor={decor} variante="large" papiers={papiers} ecrans={ecrans} />
      <div className="voile" aria-hidden="true" />
      <div className="texte">
        <h1>{titre}</h1>
        <p title={typeof phrase === "string" ? phrase : undefined}>{phrase}</p>
        {children}
      </div>
    </section>
  );
}
