"use client";

// En-tête d'une liste (Bons, Factures, Soumissions, Comptes à payer) : une
// image réaliste de la situation — les planchettes devant l'atelier (une auto,
// ou un motorisé pour la déclinaison VR), les factures à côté du terminal, les
// soumissions à signer, les enveloppes à payer — où les vraies données sont imprimées sur les papiers. Un clic sur
// un papier ouvre sa fiche. À gauche (dessous au téléphone), le titre, la
// phrase du jour et les chiffres. Autour de 220 px : la liste paraît sans
// défiler. Styles : .bandeau-photo, globals.css ; géométrie des images :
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
// montant, puis l'état — au tampon encreur, de sa couleur
function Papier({ entete, numero, nom, detail, note, montant, tampon, couleur }) {
  return (
    <>
      {(entete || numero) && <span className="haut"><span>{entete}</span><b>{numero}</b></span>}
      <strong>{nom}</strong>
      {detail && <span className="detail">{detail}</span>}
      {note && <span className="note">{note}</span>}
      {montant && <span className="montant">{montant}</span>}
      {tampon && <span className="tampon" style={{ color: couleur }}>{tampon}</span>}
    </>
  );
}

// decor : bons | factures | soumissions | payer ; papiers : [{ id, href,
// texte (au survol et pour les lecteurs d'écran), genre (planchette,
// lettre, enveloppe), entete, numero, nom, detail, note, montant, tampon,
// couleur, onClick }], les plus pressants d'abord ; papiersEtroit : ceux de l'image
// étroite s'ils diffèrent ; ecrans : { ecran, calendrier, lcd } ; children :
// les chiffres (ChiffresBandeau)
export default function BandeauPhoto({ decor, titre, phrase, papiers = [], papiersEtroit = papiers, ecrans = {}, children }) {
  return (
    <section className="bandeau-photo">
      <Decor decor={decor} variante="etroit" papiers={papiersEtroit} ecrans={ecrans} />
      <Decor decor={decor} variante="large" papiers={papiers} ecrans={ecrans} />
      <div className="voile" aria-hidden="true" />
      <div className="texte">
        <h1>{titre}</h1>
        <p title={phrase}>{phrase}</p>
        {children}
      </div>
    </section>
  );
}

// Trois petits chiffres sous la phrase : [{ libelle, valeur, note, titre }]
export function ChiffresBandeau({ label, chiffres }) {
  return (
    <dl className="chiffres" aria-label={label}>
      {chiffres.map((c) => (
        <div key={c.libelle} title={c.titre}>
          <dt>{c.libelle}</dt>
          <dd>{c.valeur}</dd>
          <dd className="note">{c.note}</dd>
        </div>
      ))}
    </dl>
  );
}
