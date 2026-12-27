"use client";

// En tête de la fiche d'un bon : le véhicule, où en sont les travaux, et ce
// qu'on fait du bon (imprimer, envoyer, •••). Au téléphone, une petite carte
// avec le client et le bouton pour l'appeler ; ses actions sont alors dans
// « Client et facturation » (PanneauBon.js). Styles : .bon-bandeau, globals.css.

import { useState } from "react";
import Link from "next/link";
import { CLIENT, estVr } from "@/lib/client";
import { heureBon, jourBon } from "@/lib/bonsVisuel";
import { cleJourQuebec } from "@/lib/regroupementDates";
import { PhotosArriveeBon } from "../components/PhotosArrivee";
import { Icone } from "../components/StyleSection";
import { StatutBon } from "../secretaire/ApercuBon";
import { usePhotoModele } from "../secretaire/usePhotoModele";
import MenuBon, { Deroulant } from "./MenuBon";
import { FormulaireCourriel } from "./EnvoisBon";

// La photo à montrer : celle du véhicule (à l'arrivée, ou à une autre visite),
// sinon une photo du même modèle, sinon l'atelier. { src, vraie, cadrage, credit }
function useImageBon(photo, vehicule) {
  const modele = usePhotoModele(photo ? null : vehicule);
  if (photo) return { src: photo.src, vraie: true };
  if (modele.photo) return { src: modele.photo.src, vraie: true, credit: modele.photo, oublier: modele.oublier };
  return estVr ? { src: "/bandeaux/bons-vr-large-0.webp", cadrage: "46% 50%" } : { src: "/bandeaux/bons-large-0.webp", cadrage: "38% 50%" };
}

const quandPhoto = (photo, maintenant) => (!photo.ici ? `Photo du ${jourBon(photo.prise)}`
  : `Photo d'arrivée, ${cleJourQuebec(photo.prise) === cleJourQuebec(maintenant) ? heureBon(photo.prise) : `le ${jourBon(photo.prise)}`}`);

// Imprimer, envoyer et les autres actions : dans le bandeau, ou en haut du
// panneau au téléphone (classe des boutons)
export function ActionsBon({ bon, peutModifier, autres, classe = "" }) {
  const comptoir = !!bon.comptoir;
  const papier = bon.facture || comptoir ? "facture" : "bon de commande";
  const icone = (nom) => <Icone nom={nom} taille={17} />;
  return (
    <>
      {comptoir ? <Link href={`/bons/${bon.id}/imprimer`} target="_blank" className={classe}>{icone("imprimante")}Imprimer</Link> : (
        <MenuBon bouton={<>{icone("imprimante")}Imprimer</>} classe={classe} aGauche choix={[
          { icone: "outils", titre: "Bon de travail", detail: "Pour l'atelier", href: `/bons/${bon.id}/commande`, onglet: true },
          { icone: "document", titre: bon.facture ? "Facture" : "Bon de commande", detail: "Pour le client, avec les prix", href: `/bons/${bon.id}/imprimer`, onglet: true },
        ]} />
      )}
      {peutModifier && (
        <Deroulant bouton={<>{icone("courriel")}Envoyer au client</>} classe={classe} aGauche>
          {() => <FormulaireCourriel url={`/api/bons/${bon.id}/envoyer-facture`} courriel={bon.client.courriel} titre={papier === "facture" ? (bon.facture ? "Envoyer la facture à" : "Envoyer l'aperçu de la facture à") : "Envoyer le bon de commande à"} detail="Le document est joint au courriel, en PDF." />}
        </Deroulant>
      )}
      <MenuBon nom="Autres actions du bon" classe={`${classe} points`.trim()} choix={autres} />
    </>
  );
}

export default function BandeauBon({ bon, etat, titre, sousTitre, phrase, vehicule, photo, maintenant, peutModifier, autres, onRafraichir }) {
  const [photosOuvertes, setPhotosOuvertes] = useState(false);
  const image = useImageBon(photo, bon.comptoir ? null : vehicule);
  const prises = bon.photosArrivee || [];
  const modifiable = !bon.facture && !bon.comptoir;
  // Les photos à l'arrivée se prennent ici (profil photosArrivee), et se
  // consultent toujours quand il y en a
  const offertes = prises.length > 0 || (modifiable && (CLIENT.photosArrivee || !photo));
  const numero = `${bon.comptoir ? "Facture comptoir" : "Bon"} ${bon.numero}`;
  const tel = bon.client.telephone;
  const basculer = () => setPhotosOuvertes((o) => !o);
  const legende = photo ? quandPhoto(photo, maintenant) : "Ajouter une photo";
  /* eslint-disable @next/next/no-img-element */
  const vue = <img src={image.src} alt="" style={{ objectPosition: image.cadrage }} {...(image.credit && { referrerPolicy: "no-referrer", onError: image.oublier })} />;
  /* eslint-enable @next/next/no-img-element */

  return (
    <>
      <header className="bon-bandeau">
        <div className={`photo${image.vraie ? " vraie" : ""}`}>{vue}</div>
        <div className="texte">
          <div className="no">{numero}<StatutBon etat={etat} /></div>
          <h1>{titre}</h1>
          <p>{phrase}</p>
          <div className="boutons"><ActionsBon bon={bon} peutModifier={peutModifier} autres={autres} /></div>
        </div>
        <div className="prise">
          {offertes ? <button type="button" onClick={basculer} aria-expanded={photosOuvertes}><Icone nom="camera" taille={14} />{legende}{prises.length > 1 && ` (${prises.length} photos)`}</button>
            : photo && <a href={photo.src} target="_blank" rel="noopener noreferrer"><Icone nom="camera" taille={14} />{legende}</a>}
          {image.credit && <small>Même modèle, pas celui du client. Photo : <a href={image.credit.page} target="_blank" rel="noopener noreferrer">{image.credit.auteur}</a>, {image.credit.licence}</small>}
        </div>
      </header>

      <div className="bon-tel">
        {offertes ? <button type="button" className="vue" onClick={basculer} aria-expanded={photosOuvertes} aria-label={prises.length ? "Voir les photos du véhicule à l'arrivée" : "Ajouter une photo du véhicule"}>{vue}<i><Icone nom="camera" taille={13} /></i></button> : <span className="vue">{vue}</span>}
        <div><div className="no">{numero}<StatutBon etat={etat} /></div><h1>{titre}</h1>{sousTitre && <small>{sousTitre}</small>}</div>
        {tel && <a className="appeler" href={`tel:${tel.replace(/[^\d+]/g, "")}`} aria-label={`Appeler le client, ${tel}`}><Icone nom="telephone" taille={20} /></a>}
      </div>

      {photosOuvertes && (
        <section className="bon-carte bon-photos">
          <div className="bon-tete"><h2>Photos à l&apos;arrivée</h2><button type="button" className="bon-lien" onClick={basculer}>Fermer</button></div>
          <PhotosArriveeBon bonId={bon.id} photos={prises} modifiable={modifiable} onChange={onRafraichir} />
        </section>
      )}
    </>
  );
}
