"use client";

// En-tête des Feuilles de temps : le bureau de la personne qui prépare la paie,
// les feuilles de l'équipe sur le sous-main (un motorisé miniature à côté pour
// la déclinaison VR). L'appli imprime sur chacune ce qui est vrai : le nom, les
// heures à payer, ses jours en petits carrés, et l'étampe de son état ; un clic
// l'ouvre. Au téléphone, pas d'image (elle n'est pas chargée) : le total en une
// ligne et les boutons. Styles : .fdt-bandeau, globals.css ; géométrie des
// images : lib/decorsBandeaux.js.

import { estVr } from "@/lib/client";
import { DECORS, TAILLES_DECOR, imageDecor, matriceVers } from "@/lib/decorsBandeaux";
import { texteHeures } from "@/lib/employesVisuel";
import { ETATS_FEUILLE, carresFeuille, etatFeuille, heuresAPayer, ligneFeuilles, nomCourt } from "@/lib/quartsVisuel";

function Bureau({ variante, feuilles, semaines, etat, options, onFeuille }) {
  const { papier, papiers } = DECORS.feuilles[variante], { l, h } = TAILLES_DECOR[variante], montrees = feuilles.slice(0, papiers.length);
  return (
    <div className={`decor ${variante}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={imageDecor("feuilles", variante, montrees.length, estVr)} alt="" width={l} height={h} loading="lazy" decoding="async" />
      {montrees.map((f, i) => {
        const e = ETATS_FEUILLE[etatFeuille(f, etat)], { colonnes, cases } = carresFeuille(f, semaines, options), plus = f.heuresSupplementaires > 0;
        return (
          <button key={f.employe.id} type="button" className="feuille" title={`${f.employe.nom} : ${e.nom.toLowerCase()}`} onClick={() => onFeuille(f)}
            style={{ width: papier.l, height: papier.h, transform: matriceVers(papiers[i], papier.l, papier.h) }}>
            <span className="nom">{nomCourt(f.employe.nom)}</span><span className="tot">{texteHeures(heuresAPayer(f))}</span>
            <span className={`sous${plus ? " plus" : ""}`}>{plus ? `+ ${texteHeures(f.heuresSupplementaires)} en plus` : "à payer"}</span>
            <span className={`carres${semaines.length > 2 ? " serres" : ""}`} style={{ gridTemplateColumns: `repeat(${colonnes || 1}, 1fr)` }}>{cases.slice(0, colonnes * 6).map((c) => <i key={c.cle} className={c.ton || undefined} />)}</span>
            <span className={`etampe${etat.code === "VERROUILLEE" ? " grosse" : ""}`} style={{ color: e.encre }}>{e.etampe}</span>
          </button>
        );
      })}
    </div>
  );
}

// feuilles : dans l'ordre (ordonnerFeuilles) ; semaines : semainesMontrees ;
// etat : etatPeriode ; signe : où en est la paie ; children : ses boutons
export default function BandeauFeuilles({ titre, phrase, feuilles, semaines, etat, options, signe, onFeuille, children }) {
  const bureau = { feuilles, semaines, etat, options, onFeuille }, [combien, reste] = ligneFeuilles(feuilles, etat, signe);
  return (
    <section className="bandeau-photo fdt-bandeau" aria-label={titre}>
      <Bureau variante="etroit" {...bureau} />
      <Bureau variante="large" {...bureau} />
      <div className="voile" />
      <div className="texte"><h1>{titre}</h1><p>{phrase}</p><p className="ligne"><b>{combien}</b> {reste}</p>{children}</div>
    </section>
  );
}
