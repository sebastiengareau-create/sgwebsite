"use client";

// Le dossier d'une pièce, en cartes : sa description, ses ventes sur les bons,
// ses achats, ses mouvements, les changements à sa fiche et ses kits. Les
// longues listes montrent les plus récents ; « Voir tout » ouvre le reste.

import { useState } from "react";
import Link from "next/link";
import { dateFacture } from "@/lib/facturesVisuel";
import { argent } from "@/lib/format";
import { formaterQte } from "@/lib/quantites";
import { Icone } from "../../../components/StyleSection";

const NB = 5; // lignes montrées d'abord
export const TYPES_MOUVEMENT = { RECEPTION: "Réception", VENTE: "Vente", AJUSTEMENT: "Ajustement du stock", RETOUR: "Retour d'un client" };

export function Tete({ icone, titre, children }) {
  return <header className="bon-tete"><i><Icone nom={icone} taille={17} /></i><h2>{titre}</h2>{children}</header>;
}

// lignes : tout ce qu'il y a ; ligne(x) : son <li> ; vide : quand il n'y a rien
function CarteListe({ icone, titre, lignes, ligne, vide }) {
  const [tout, setTout] = useState(false);
  return (
    <section className="bon-carte">
      <Tete icone={icone} titre={titre} />
      {lignes.length ? <ul className={tout ? "tout" : undefined}>{(tout ? lignes : lignes.slice(0, NB)).map(ligne)}</ul> : <p className="rien">{vide}</p>}
      {lignes.length > NB && <button type="button" className="voir-tout" aria-expanded={tout} onClick={() => setTout((v) => !v)}>{tout ? "Voir moins" : `Voir tout (${lignes.length})`}</button>}
    </section>
  );
}

export function CarteDescription({ piece: p, categories, onModifier }) {
  const lignes = [
    ["Numéro", p.numero],
    ["Autres numéros", p.autresNumeros.join(", "), "description"],
    ["Code-barres", p.codeBarre, "description"],
    ["Catégorie", categories.find((c) => c.code === p.categorie)?.nom || p.categorie],
    ["Emplacement", p.emplacement, "stock"],
    ["Minimum et maximum", p.qteMin > 0 || p.qteMax != null ? `${p.qteMin} et ${p.qteMax ?? "aucun"}` : "", "stock"],
    ["Se vend", p.fraction ? "En fraction, au dixième" : "À l'unité"],
  ];
  return (
    <section className="bon-carte">
      <Tete icone="etiquette" titre="Description"><button type="button" className="bon-bouton" onClick={() => onModifier("description")} aria-label="Modifier : description" title="Modifier"><Icone nom="crayon" taille={15} /></button></Tete>
      <dl>
        {lignes.map(([nom, valeur, partie]) => (
          <div key={nom}><dt>{nom}</dt><dd>{valeur || <button type="button" onClick={() => onModifier(partie)}>Ajouter</button>}</dd></div>
        ))}
      </dl>
    </section>
  );
}

export function CarteVentes({ utilisee, maintenant }) {
  return (
    <CarteListe
      icone="outils" titre="Sur les bons" lignes={utilisee} vide="Pas encore mise sur un bon."
      ligne={(u) => {
        const { bon } = u.probleme;
        return <li key={u.id}><Link href={`/bons/${bon.id}`}><span>Bon {bon.numero}<small>{[bon.client?.nom, dateFacture(bon.creeLe, maintenant)].filter(Boolean).join(", ")}</small></span><b>{formaterQte(u.qte)} × {argent(u.prix)}</b></Link></li>;
      }}
    />
  );
}

export function CarteAchats({ lignes, maintenant }) {
  return (
    <CarteListe
      icone="panier" titre="Achats" lignes={lignes} vide="Aucun achat encore : ils s'inscrivent à la réception d'une commande ou d'une facture de fournisseur."
      ligne={(l) => (
        <li key={l.id}><Link href={`/gerant/comptabilite/comptes-a-payer/${l.depense.id}`}>
          <span>{l.depense.fournisseur.nom}<small>{dateFacture(l.depense.dateFacture, maintenant)}, facture {l.depense.statut === "PAYEE" ? "payée" : <em>à payer</em>}</small></span>
          <b>{formaterQte(l.qteRecue)} × {l.qteRecue > 0 ? argent(l.montant / l.qteRecue) : "—"}</b>
        </Link></li>
      )}
    />
  );
}

export function CarteMouvements({ mouvements, maintenant }) {
  return (
    <CarteListe
      icone="echange" titre="Entrées et sorties" lignes={mouvements} vide="Rien n'est encore entré ni sorti."
      ligne={(m) => (
        <li key={m.id}>
          <span>{m.note || TYPES_MOUVEMENT[m.type] || m.type}<small>{dateFacture(m.creeLe, maintenant)}{m.note && TYPES_MOUVEMENT[m.type] ? `, ${TYPES_MOUVEMENT[m.type].toLowerCase()}` : ""}</small></span>
          <b className={m.qte > 0 ? "plus" : undefined}>{m.qte > 0 ? "+ " : "− "}{formaterQte(Math.abs(m.qte))}<small>reste {formaterQte(m.solde)}</small></b>
        </li>
      )}
    />
  );
}

export function CarteHistorique({ historique, maintenant }) {
  const dire = (h, v) => (v == null || v === "" ? "vide" : /^(prix|coût)/i.test(h.champ) && !isNaN(v) ? argent(Number(v)) : v);
  return (
    <CarteListe
      icone="horloge" titre="Changements à la fiche" lignes={historique}
      ligne={(h) => <li key={h.id}><span>{h.champ}<small>{dateFacture(h.modifieLe, maintenant)}{h.modifiePar ? `, ${h.modifiePar}` : ""}</small></span><b className="avant-apres"><s>{dire(h, h.ancienneValeur)}</s> {dire(h, h.nouvelleValeur)}</b></li>}
    />
  );
}

export function CarteKits({ kits }) {
  return (
    <CarteListe
      icone="boite" titre="Dans les kits" lignes={kits}
      ligne={({ kit, qte }) => <li key={kit.id}><Link href={`/secretaire/inventaire/${kit.id}`}><span>{kit.nom}</span><b>{formaterQte(qte)} par kit</b></Link></li>}
    />
  );
}
