// Écrans de la Copropriété : leur contenu prend le bleu de la marque
// Copropriété au lieu de l'ambre du garage — liens, boutons 3D, soulignés
// des tableaux (.module-copro .conteneur-page, app/globals.css). La barre du
// haut, la cloche et l'assistant gardent les couleurs de l'appli.
export default function LayoutCopro({ children }) {
  return <div className="module-copro">{children}</div>;
}
