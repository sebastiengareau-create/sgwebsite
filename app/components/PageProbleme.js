// Page d'erreur ou page introuvable : le logo du client, ce qui se passe et
// quoi faire, aux couleurs de l'installation (--marque, app/layout.js) et
// dans le thème de la personne. Voir app/error.js et app/not-found.js.
import LogoClient from "./LogoClient";
import { Icone } from "./StyleSection";

export default function PageProbleme({ icone, titre, children, actions, note }) {
  return (
    <main className="page-probleme">
      <div className="fiche">
        <div className="logo"><LogoClient alt="" width={150} height={56} priority /></div>
        <span className="tuile"><Icone nom={icone} taille={26} /></span>
        <h1>{titre}</h1>
        <div className="texte">{children}</div>
        {actions && <div className="actions">{actions}</div>}
        {note && <p className="note">{note}</p>}
      </div>
    </main>
  );
}
