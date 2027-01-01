"use client";

// Le client et son véhicule en tête d'un aperçu (ApercuBon.js,
// ApercuSoumission.js). La photo : celle prise à l'arrivée (ou à une autre
// visite), sinon celle du même modèle, sinon le dessin de son genre. Données :
// lib/apercuVehicule.js ; styles : .bon-apercu, globals.css.

import Link from "next/link";
import { jourBon } from "@/lib/bonsVisuel";
import { GENRES_VEHICULE, imageGenre } from "@/lib/visuelBon";
import { Icone } from "../components/StyleSection";
import { usePhotoModele } from "./usePhotoModele";

/* eslint-disable @next/next/no-img-element */
// La photo du véhicule, et d'où elle vient. modele : usePhotoModele(photo ?
// null : vehicule) ; bouton : posé sur la photo ; legende : sous le dessin
export function ClicheVehicule({ vehicule: v, photo, modele, bouton, legende }) {
  return (
    <span className="cliche">
      {photo ? (
        <a href={photo.src} target="_blank" rel="noopener noreferrer" title="Voir la photo en grand"><img src={photo.src} alt="Véhicule du client" /><small>{photo.ici ? "Photo d'arrivée" : `Photo du ${jourBon(photo.prise)}`}</small></a>
      ) : modele.photo ? (
        <><img src={modele.photo.src} alt="" referrerPolicy="no-referrer" onError={modele.oublier} /><small>Photo du modèle</small></>
      ) : (
        <><img className="genre" src={imageGenre(v.genre)} alt="" title={`Dessin générique : ${GENRES_VEHICULE[v.genre]}`} />{legende && <small>{legende}</small>}</>
      )}
      {bouton}
    </span>
  );
}
/* eslint-enable @next/next/no-img-element */
// pas : de qui n'est pas le véhicule photographié
export function CreditPhoto({ photo, modele, pas = "celui du client" }) {
  if (photo || !modele.photo) return null;
  return <p className="credit">Un véhicule du même modèle, pas {pas}. Photo : <a href={modele.photo.page} target="_blank" rel="noopener noreferrer">{modele.photo.auteur}</a>, {modele.photo.licence}, Wikimedia Commons</p>;
}

// client : { nom, telephone } ; sans : ce qu'on écrit sans véhicule ; bouton :
// fonction (illustre) → bouton posé sur la photo
export default function FicheVehicule({ client, vehicule: v, photo, sans = "Sans véhicule", note, bouton }) {
  const modele = usePhotoModele(photo ? null : v);
  const tel = client.telephone;
  return (
    <>
      <div className={`vehicule${photo || v ? "" : " sans-photo"}`}>
        {(photo || v) && <ClicheVehicule vehicule={v} photo={photo} modele={modele} bouton={bouton?.(!!(photo || modele.photo))} />}
        <div>
          <b>{client.nom}</b>
          {tel && <a href={`tel:${tel.replace(/[^\d+]/g, "")}`}>{tel}</a>}
          <b>{v ? v.libelle || "Véhicule à préciser" : sans}</b>
          {v?.detail && <span>{v.detail}</span>}
          {note && <span>{note}</span>}
        </div>
      </div>
      <CreditPhoto photo={photo} modele={modele} />
    </>
  );
}

// visite : { id, date, travail } ou null
export function DerniereVisite({ visite }) {
  if (!visite) return null;
  return <p className="derniere"><Icone nom="horloge" taille={14} /><span>Dernière visite : <Link href={`/bons/${visite.id}`}>{jourBon(visite.date)} {new Date(visite.date).getFullYear()}</Link>{visite.travail && ` — ${visite.travail}`}</span></p>;
}
