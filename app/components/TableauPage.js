// Les chiffres d'une page : un tableau avec son total, des lignes à barres (un
// compte, une tâche, sa part du total). Sans état : pour les pages du serveur
// comme pour celles du navigateur. Styles : .tab-page et .parts-page,
// globals.css.

import Link from "next/link";

// colonnes : [nom, "texte"] ; sans « texte », des chiffres, à droite. lignes :
// [{ cle, cases, href, doux }] ; total : les cases de la dernière ligne. Au
// téléphone, le tableau glisse de côté et sa première colonne reste en vue
export function Tableau({ nom, colonnes, lignes, total, vide = "Rien pour cette période." }) {
  const classe = (i) => (colonnes[i][1] === "texte" ? "mots" : undefined);
  if (!lignes.length) return <p className="tab-vide">{vide}</p>;
  return (
    <div className="tab-page" role="region" aria-label={nom} tabIndex={0}>
      <table>
        <thead><tr>{colonnes.map(([c], i) => <th key={c || i} scope="col" className={classe(i)}>{c}</th>)}</tr></thead>
        <tbody>{lignes.map((l) => <tr key={l.cle} className={l.doux ? "doux" : undefined}>{l.cases.map((c, i) => <td key={i} className={classe(i)}>{i === 0 && l.href ? <Link href={l.href}>{c}</Link> : c}</td>)}</tr>)}</tbody>
        {total && <tfoot><tr>{total.map((c, i) => <td key={i} className={classe(i)}>{c}</td>)}</tr></tfoot>}
      </table>
    </div>
  );
}

// lignes : [{ cle, nom, avant (un numéro), valeur, note, part: 0 à 1, href }]
export function Parts({ lignes, couleur, vide = "Rien encore." }) {
  if (!lignes.length) return <p className="tab-vide">{vide}</p>;
  return (
    <ul className="parts-page" style={couleur ? { "--c": couleur } : undefined}>
      {lignes.map((l) => {
        const contenu = <><span>{l.avant && <em>{l.avant}</em>}{l.nom}</span><b>{l.valeur}</b><i style={{ "--part": `${Math.round(Math.min(1, Math.max(0, l.part)) * 100)}%` }} /><small>{l.note}</small></>;
        return <li key={l.cle}>{l.href ? <Link href={l.href}>{contenu}</Link> : <div>{contenu}</div>}</li>;
      })}
    </ul>
  );
}
