"use client";

// En-tête mince d'une section : le ciel du moment au Québec, le titre et la
// phrase du jour à gauche, les chiffres à droite (dessous au téléphone) —
// une centaine de pixels, pour que le travail à faire paraisse sans défiler.
// La grande scène illustrée (HeroRue.js) reste à l'accueil, à la connexion
// et sur les portails.

import { CielIllustre, VOILES } from "./RueIllustree";

// visuel : { moment, saison } ; children : les chiffres à droite
export default function BandeauCiel({ visuel, titre, phrase, children }) {
  return (
    <section style={{ position: "relative", overflow: "hidden", borderRadius: 16, border: "1px solid var(--border)" }}>
      <CielIllustre moment={visuel.moment} saison={visuel.saison} avecAstre={false} />
      <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: VOILES[visuel.moment] || VOILES.jour }} />
      <div className="bandeau-ciel">
        <div className="texte">
          <h1>{titre}</h1>
          <p>{phrase}</p>
        </div>
        {children}
      </div>
    </section>
  );
}

// Trois petits chiffres à droite du bandeau : [{ libelle, valeur, note, titre }]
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
