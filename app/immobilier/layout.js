// Écrans de l'Immobilier : leur contenu prend le violet de la marque
// Immobilier au lieu de l'ambre du garage — liens, boutons 3D, soulignés des
// tableaux, onglets et filtres (.module-immo .conteneur-page,
// app/globals.css). La barre du haut, la cloche et l'assistant gardent les
// couleurs de l'appli.
export default function LayoutImmo({ children }) {
  return <div className="module-immo">{children}</div>;
}
