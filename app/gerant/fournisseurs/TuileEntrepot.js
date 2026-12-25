// Vignette d'un fournisseur : son entrepôt, l'enseigne à sa couleur
// (couleurFournisseur, lib/fournisseurVisuel.js). Dans les Commandes de pièces.
// alerte : couleur de la pastille, au besoin.

import { couleurFournisseur } from "@/lib/fournisseurVisuel";

export default function TuileEntrepot({ id, taille = 40, alerte = null }) {
  const couleur = couleurFournisseur(id);
  return (
    <span aria-hidden="true" style={{ position: "relative", flexShrink: 0, width: taille, height: taille, borderRadius: 12, display: "inline-flex", alignItems: "flex-end", justifyContent: "center", overflow: "hidden", background: "linear-gradient(180deg, #bfe0f7 0%, #e9f4fb 72%, #8f939b 72%)", boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.06)" }}>
      <svg viewBox="0 0 40 30" style={{ width: "86%", height: "auto", marginBottom: taille * 0.1 }}>
        <rect x={3} y={12} width={34} height={18} fill="#cfd3d8" />
        {[0, 1, 2].map((i) => <path key={i} d={`M${3 + i * 11.3} 12 L${3 + i * 11.3 + 8} 6 L${3 + (i + 1) * 11.3} 6 L${3 + (i + 1) * 11.3} 12 Z`} fill="#8a9099" />)}
        <rect x={5} y={14} width={30} height={5} rx={1} fill={couleur} />
        <rect x={7} y={21} width={12} height={9} fill="#e4e6ea" stroke="#8d939b" strokeWidth={0.6} />
        <rect x={26} y={22} width={5} height={8} fill="#a9d4ef" />
      </svg>
      {alerte && <span style={{ position: "absolute", right: 2, top: 2, width: 10, height: 10, borderRadius: "50%", background: alerte, border: "2px solid #fff" }} />}
    </span>
  );
}
