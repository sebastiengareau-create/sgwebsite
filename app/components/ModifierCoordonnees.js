"use client";

// Modifier les coordonnées d'un client ou d'un fournisseur, sur sa fiche
// complète : un seul panneau (.emp-nouveau, globals.css). Fermé sans
// enregistrer, rien ne reste.

import { useEffect, useRef } from "react";
import { formaterTelephone } from "@/lib/telephone";
import { Champ, Colonne } from "./CarteDossier";
import { ChampAdresse, ChampCodePostal, ChampVille, remplisseurAdresse } from "./ChampsAdresse";
import SelectProvince from "./SelectProvince";
import { Icone } from "./StyleSection";

// f : useEnvoi du formulaire (valeurs, changer, envoyer, erreur, enCours) ;
// partie : la colonne à montrer d'abord ; onEnCours : le bouton du bandeau
// enregistre aussi ; garantie : une troisième colonne
export default function ModifierCoordonnees({ id, titre, f, partie, garantie, onEnCours, onAnnuler }) {
  const { valeurs: v, changer, erreur, enCours } = f, cadre = useRef(null);
  const mettre = (cle) => (valeur) => changer({ [cle]: valeur });
  const champ = (cle) => ({ id: `coo-${cle}`, className: "champ", value: v[cle], onChange: (e) => changer({ [cle]: e.target.value }) });
  const remplir = remplisseurAdresse({ ville: v.ville, setAdresse: mettre("adresse"), setVille: mettre("ville"), setProvince: mettre("province"), setCodePostal: mettre("codePostal") });
  useEffect(() => { cadre.current.querySelector(`[data-partie="${partie}"] .champ`)?.focus({ preventScroll: window.innerWidth >= 1100 }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onEnCours(enCours); return () => onEnCours(false); }, [enCours]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <form id={id} ref={cadre} onSubmit={f.envoyer} className="bon-carte emp-nouveau">
      <header className="bon-tete"><i><Icone nom="crayon" taille={17} /></i><h2>{titre}</h2><span>* obligatoire</span></header>
      <div className={`colonnes${garantie ? " trois" : ""}`}>
        <Colonne icone="personne" titre="Coordonnées" cle="coordonnees">
          <Champ id="coo-nom" nom="Nom *" large><input required autoComplete="off" {...champ("nom")} /></Champ>
          <Champ id="coo-telephone" nom="Téléphone" large><input type="tel" {...champ("telephone")} onBlur={(e) => changer({ telephone: formaterTelephone(e.target.value) })} /></Champ>
          <Champ id="coo-courriel" nom="Courriel" large><input type="email" {...champ("courriel")} /></Champ>
        </Colonne>
        <Colonne icone="maison" titre="Adresse" cle="adresse">
          <Champ id="coo-adresse" nom="Adresse" large><ChampAdresse id="coo-adresse" className="champ" valeur={v.adresse} onChange={mettre("adresse")} onChoisir={remplir.onChoisir} /></Champ>
          <Champ id="coo-ville" nom="Ville" large><ChampVille id="coo-ville" className="champ" valeur={v.ville} onChange={mettre("ville")} codePostal={v.codePostal} /></Champ>
          <Champ id="coo-province" nom="Province"><SelectProvince id="coo-province" className="champ" valeur={v.province} onChange={mettre("province")} /></Champ>
          <Champ id="coo-cp" nom="Code postal"><ChampCodePostal id="coo-cp" className="champ" valeur={v.codePostal} onChange={mettre("codePostal")} onSecteur={remplir.onSecteur} /></Champ>
        </Colonne>
        {garantie && (
          <Colonne icone="bouclier" titre="Garantie prolongée" cle="garantie">
            <Champ id="coo-garantieProlongee" nom="Numéro de contrat" large><input autoComplete="off" {...champ("garantieProlongee")} placeholder="Facultatif" /></Champ>
          </Colonne>
        )}
      </div>
      <footer>
        {erreur && <p role="alert"><Icone nom="alerte" taille={17} />{erreur}</p>}
        <button type="button" className="bon-bouton" onClick={onAnnuler}>Annuler</button>
        <button type="submit" className="bon-bouton plein" disabled={enCours}>{enCours ? "Un instant…" : "Enregistrer"}</button>
      </footer>
    </form>
  );
}
