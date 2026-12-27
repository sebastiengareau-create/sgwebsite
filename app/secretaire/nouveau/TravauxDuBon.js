"use client";

// Les travaux du nouveau bon : une ligne, une tâche. L'image suit ce qui est
// écrit (lib/visuelBon.js) ; Entrée passe à la ligne suivante.

import { useEffect, useRef } from "react";
import { estVr } from "@/lib/client";
import { imageTravail, vignetteTravail } from "@/lib/visuelBon";
import { useChoixPhoto } from "../../components/ChoixPhoto";
import { Icone } from "../../components/StyleSection";

/* eslint-disable @next/next/no-img-element */
export const VignetteTravail = ({ texte }) => <img className="vignette" src={imageTravail(vignetteTravail([texte], estVr))} alt="" />;

function BoutonPhoto({ onFichiers }) {
  const photo = useChoixPhoto(onFichiers, { multiple: true });
  return <><button type="button" className="outil" title="Photo du problème" aria-label="Photo du problème" onClick={photo.ouvrir}><Icone nom="camera" taille={18} /></button>{photo.element}</>;
}

// lignes : [{ cle, texte, photos }] ; onAjouter(après l'indice) ; avecPhotos :
// une photo par ligne (profil photosTachesCreation)
export default function TravauxDuBon({ lignes, avecPhotos, onTexte, onAjouter, onRetirer, onPhotos, onRetirerPhoto }) {
  const boite = useRef(null), viser = useRef(null);
  useEffect(() => {
    if (viser.current === null) return;
    boite.current.querySelectorAll("input.champ")[viser.current]?.focus();
    viser.current = null;
  }, [lignes.length]);
  const ajouter = (i) => { viser.current = i + 1; onAjouter(i); };
  const entree = (e, i) => {
    if (e.key !== "Enter") return;
    e.preventDefault(); // jamais créer le bon à moitié écrit
    if (!lignes[i].texte.trim()) return;
    if (i + 1 < lignes.length && !lignes[i + 1].texte.trim()) boite.current.querySelectorAll("input.champ")[i + 1]?.focus();
    else ajouter(i);
  };
  return (
    <div className="travaux" ref={boite}>
      {lignes.map(({ cle, texte, photos }, i) => (
        <div key={cle}>
          <div className="ligne">
            {texte.trim() ? <VignetteTravail texte={texte} /> : <span className="vignette vide">{i + 1}</span>}
            <input className="champ" required={i === 0} value={texte} onChange={(e) => onTexte(i, e.target.value)} onKeyDown={(e) => entree(e, i)} aria-label={`Travail ${i + 1}`}
              placeholder={i > 0 ? "Un autre problème" : estVr ? "Ex. : L'auvent ne rentre plus" : "Ex. : Bruit de freinage à l'avant"} />
            {avecPhotos && <BoutonPhoto onFichiers={(f) => onPhotos(i, f)} />}
            {lignes.length > 1 && <button type="button" className="outil" onClick={() => onRetirer(i)} title="Retirer la ligne" aria-label="Retirer la ligne"><Icone nom="poubelle" taille={17} /></button>}
          </div>
          {photos.length > 0 && (
            <div className="photos">
              {photos.map((src, k) => <span key={k}><img src={src} alt={`Photo ${k + 1}`} /><button type="button" onClick={() => onRetirerPhoto(i, k)} aria-label="Retirer la photo">✕</button></span>)}
            </div>
          )}
        </div>
      ))}
      <button type="button" className="bon-plus" onClick={() => ajouter(lignes.length - 1)}>Ajouter une ligne</button>
    </div>
  );
}
/* eslint-enable @next/next/no-img-element */
