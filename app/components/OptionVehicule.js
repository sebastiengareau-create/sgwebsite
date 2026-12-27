"use client";

// Choix d'un véhicule du dossier du client (nouveau bon, soumission, nouveau
// rendez-vous). image : le dessin de son genre. Styles : .option-vehicule,
// globals.css
export default function OptionVehicule({ actif, onClick, titre, detail, image }) {
  return (
    <button type="button" className="option-vehicule" aria-pressed={actif} onClick={onClick}>
      <i />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {image && <img src={image} alt="" />}
      <span><b>{titre}</b>{detail && <small>{detail}</small>}</span>
    </button>
  );
}
