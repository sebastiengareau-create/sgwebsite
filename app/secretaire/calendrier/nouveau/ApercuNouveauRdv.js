"use client";

// À côté du formulaire : le rendez-vous tel qu'il s'inscrira au calendrier, et
// le bouton qui le crée. Même panneau que le nouveau bon (.nbon-apercu) ; au
// téléphone, il suit le formulaire et ne garde que le moment et le bouton.

import { enHeures, libelleHeure } from "@/lib/calendrierVisuel";
import { Icone } from "../../../components/StyleSection";
import FicheVehicule, { DerniereVisite } from "../../FicheVehicule";
import { VignetteTravail } from "../../nouveau/TravauxDuBon";
import { useFicheVehicule } from "../../nouveau/useFicheVehicule";

export default function ApercuNouveauRdv({ client, telephone, vehicule, libelle, jour, heure, minutes, employe, motif, note, erreur, forcer, enCours }) {
  const fiche = useFicheVehicule(vehicule), debut = heure ? enHeures(heure) : null;
  return (
    <aside className="facture-apercu bon-apercu nbon-apercu" aria-label="Le rendez-vous à créer">
      <header><div><h2>Nouveau rendez-vous</h2><span>S&apos;inscrit au calendrier</span></div></header>
      <div className="corps">
        <div className="tel-non">
          <FicheVehicule client={{ nom: client || "Client à choisir", telephone }} vehicule={fiche?.vehicule || null} photo={fiche?.photo || null} sans={libelle} />
          <DerniereVisite visite={fiche?.derniere} />
          <div className="prevus">
            <h3>Motif</h3>
            {motif ? <ul><li><VignetteTravail texte={motif} /><span>{motif}</span></li></ul> : <p>Il s&apos;ajoute ici à mesure que tu l&apos;écris.</p>}
            {note && <p className="note">{note}</p>}
          </div>
        </div>
        <div className="quand">
          <h3><Icone nom="calendrier" taille={16} />{jour || "Date à choisir"}</h3>
          <p className="moment">{debut === null ? "Heure à choisir" : `${libelleHeure(debut)} à ${libelleHeure(debut + minutes / 60)}`}</p>
          <p>{employe ? `Avec ${employe}` : "Mécanicien non assigné"}</p>
        </div>
      </div>
      <div className="pied">
        {erreur && <p className="refus" role="alert">{erreur}</p>}
        {forcer && <button type="button" className="bon-bouton" onClick={forcer} disabled={enCours}><Icone nom="calendrier" taille={17} />Créer quand même</button>}
        <button type="submit" className="principal" disabled={enCours}><Icone nom="crochet" taille={19} />{enCours ? "Création…" : "Créer le rendez-vous"}</button>
      </div>
    </aside>
  );
}
