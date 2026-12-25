"use client";

// Image et jauge de stock d'une pièce, partagées par le tableau, la liste et
// l'aperçu de l'Inventaire. Styles : .jauge, globals.css.

import { estVr } from "@/lib/client";
import { jaugeStock } from "@/lib/inventaireVisuel";
import { urlPhotoPiece } from "@/lib/photoPiece";
import { imageTravail, vignettePiece } from "@/lib/visuelBon";

// La photo de la pièce, sinon l'image de son genre
export function ImagePiece({ piece: p, nomCategorie, taille = 96 }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={p.photoLe ? "vraie" : undefined} src={p.photoLe ? urlPhotoPiece(p.id, p.photoLe, true) : imageTravail(vignettePiece(p.nom, nomCategorie, estVr))} alt="" width={taille} height={taille} loading="lazy" decoding="async" />;
}

// Le stock en plein, ce qui est en route en hachuré, le minimum au trait noir
export function JaugeStock({ piece }) {
  const { stock, route, min } = jaugeStock(piece);
  return (
    <span className="jauge" aria-hidden="true">
      {stock > 0 && <u style={{ width: `${stock}%`, ...(route > 0 && { borderRadius: "9px 0 0 9px" }) }} />}
      {route > 0 && <s style={{ left: `${stock}%`, width: `${route}%`, ...(stock <= 0 && { borderRadius: 9 }) }} />}
      {min !== null && <b style={{ left: `${min}%` }} />}
    </span>
  );
}
