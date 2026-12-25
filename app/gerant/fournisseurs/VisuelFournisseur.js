"use client";

// Image, carte du tableau, rangée de la liste et jauge d'une livraison, dans
// les Fournisseurs. Styles : .carte-piece, .jauge, .inv-rangs et .fourn-*,
// globals.css.

import { argent } from "@/lib/format";
import { ETATS_FOURNISSEUR as ETATS, GENRE_AUTRE, carteFournisseur, etatsDe, facturesEchues, jaugeLivraison, totalFactures, urlLogo } from "@/lib/fournisseurVisuel";
import { imageTravail } from "@/lib/visuelBon";

const PALE = `color-mix(in srgb, ${ETATS.PAYER.couleur} 28%, var(--surface))`;

// Son logo, sinon l'image de ce qu'il vend
export function ImageFournisseur({ f, taille = 96 }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={f.logoLe ? "logo" : undefined} src={f.logoLe ? urlLogo(f) : imageTravail(f.image)} alt="" width={taille} height={taille} loading="lazy" decoding="async" />;
}

// Le temps passé depuis l'envoi ; au trait noir, son délai habituel dépassé
export function JaugeLivraison({ commande, delai }) {
  const jauge = jaugeLivraison(commande, delai);
  if (!jauge) return null;
  return (
    <span className="jauge" style={{ "--c": commande.retard > 0 ? ETATS.RETARD.couleur : ETATS.ROUTE.couleur }} aria-hidden="true">
      <u style={{ width: `${jauge.part}%` }} />
      {jauge.limite !== null && <b style={{ left: `${jauge.limite}%` }} />}
    </span>
  );
}

// Une barre par facture à payer, en rouge plein si elle est en retard
function JaugeFactures({ f, maintenant }) {
  const tard = facturesEchues(f, maintenant);
  const total = totalFactures(f.payer);
  return <span className="jauge parts" aria-hidden="true">{f.payer.slice(0, 12).map((d) => <i key={d.id} style={{ width: `${total > 0 ? (d.montant / total) * 100 : 0}%`, background: tard.includes(d) ? ETATS.RETARD.couleur : PALE }} />)}</span>;
}

// choisie : montrée dans l'aperçu ; pareil : le même fournisseur, choisi dans
// une autre colonne
export function CarteFournisseur({ f, etat, maintenant, choisie, pareil, onClick }) {
  const carte = carteFournisseur(f, etat, maintenant);
  return (
    <button type="button" id={`fournisseur-${f.id}-${etat}`} className={`carte-atelier carte-piece${pareil ? " pareil" : ""}`} aria-current={choisie || undefined} onClick={onClick}>
      <span className="photo"><ImageFournisseur f={f} /></span>
      <span className="qui"><b>{f.nom}</b><span className="ref">{carte.sous}</span></span>
      {etat === "ROUTE" && <JaugeLivraison commande={f.route[0]} delai={f.delai} />}
      {(etat === "PAYER" || etat === "RETARD") && <JaugeFactures f={f} maintenant={maintenant} />}
      <span className="bas"><small className={carte.ton}>{carte.gauche}</small><b className={carte.alerte ? "alerte" : undefined}>{carte.droite}</b></span>
    </button>
  );
}

// Ses pastilles dans la liste : ce qu'il y a à faire, sinon « À jour »
function Pastilles({ f, stock, maintenant }) {
  if (!f.actif) return <i style={{ "--c": "#7c838c" }}>Désactivé</i>;
  const tard = facturesEchues(f, maintenant);
  return etatsDe(f, stock, maintenant).map((e) => {
    if (e === "PAYER" || e === "RETARD") return <i key={e} style={{ "--c": tard.length ? ETATS.RETARD.couleur : GENRE_AUTRE }}>{argent(totalFactures(tard.length ? tard : f.payer), 0)} {tard.length ? "en retard" : "à payer"}</i>;
    const enRetard = e === "ROUTE" && f.route[0].retard > 0;
    return <i key={e} style={{ "--c": enRetard ? ETATS.RETARD.couleur : ETATS[e].couleur }}>{enRetard ? "Livraison en retard" : ETATS[e].nom}</i>;
  });
}

export function RangeesFournisseurs({ fournisseurs, genres, stock, maintenant, choisi, onOuvrir }) {
  const plusGros = Math.max(...fournisseurs.map((f) => f.annee), 1);
  return (
    <div className="inv-rangs fourn-rangs">
      {fournisseurs.map((f) => {
        const genre = genres.get(f.genre);
        return (
          <button key={f.id} type="button" id={`fournisseur-${f.id}`} onClick={() => onOuvrir(f)} className={f.actif ? undefined : "eteinte"} aria-current={f.id === choisi || undefined} style={{ "--c": "transparent" }}>
            <span className="im"><ImageFournisseur f={f} taille={42} /></span>
            <span className="quoi"><b>{f.nom}</b><small>{genre && <i style={{ background: genre.couleur }} />}{genre?.nom || f.genre}</small></span>
            <span className="ou">{f.telephone || "—"}<small>{f.ville}</small></span>
            <span className="etat"><Pastilles f={f} stock={stock} maintenant={maintenant} /></span>
            <span className="nb"><b>{argent(f.annee, 0)}</b><span className="jauge" style={{ "--c": ETATS.ROUTE.couleur }} aria-hidden="true"><u style={{ width: `${Math.max(0, (f.annee / plusGros) * 100)}%` }} /></span></span>
          </button>
        );
      })}
    </div>
  );
}
