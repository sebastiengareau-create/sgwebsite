// Le camion d'un fournisseur, dessiné : au quai de l'accueil des Commandes de
// pièces et en tête d'une commande
export default function Camion({ x, sol, couleur, teinte, texte, sens = 1 }) {
  return (
    <g transform={`translate(${x} ${sol}) scale(${sens} 1)`}>
      <ellipse cx={0} cy={1} rx={66} ry={3.5} fill="#000" opacity={0.2} />
      <rect x={-64} y={-62} width={92} height={50} rx={3} fill={teinte("#f4f1ea")} stroke={teinte("#b9b2a4")} strokeWidth={1} />
      <rect x={-64} y={-30} width={92} height={5} fill={couleur} />
      <path d="M30 -12 V-44 H50 L62 -28 V-12 Z" fill={couleur} />
      <path d="M36 -40 H49 L57 -29 H36 Z" fill={teinte("#bfe0f5")} />
      <rect x={-66} y={-14} width={130} height={4} fill={teinte("#3a3f47")} />
      {[-46, 10, 46].map((rx) => (
        <g key={rx}>
          <circle cx={rx} cy={-6} r={7} fill="#24272c" />
          <circle cx={rx} cy={-6} r={3} fill="#9aa0a8" />
        </g>
      ))}
      {texte && (
        <g transform={`scale(${sens} 1)`}>
          <text x={-18 * sens} y={-40} textAnchor="middle" fontSize={11} fontWeight={900} fill="#2b2f36">{texte[0]}</text>
          <text x={-18 * sens} y={-32} textAnchor="middle" fontSize={6.5} fontWeight={800} fill="#2b2f36" letterSpacing="0.05em">{texte[1]}</text>
        </g>
      )}
    </g>
  );
}
