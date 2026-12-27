"use client";

// À côté du formulaire : le bon tel qu'il sera (son véhicule en photo, sa
// dernière visite, ses travaux), pour quand, et le bouton qui le crée. Même
// panneau que l'aperçu d'un bon (.bon-apercu) ; au téléphone, il suit le
// formulaire et ne garde que la date et le bouton.

import SelecteurDatePrevue from "../../components/SelecteurDatePrevue";
import { Icone } from "../../components/StyleSection";
import FicheVehicule, { DerniereVisite } from "../FicheVehicule";
import { VignetteTravail } from "./TravauxDuBon";
import { useFicheVehicule } from "./useFicheVehicule";

const DUREES = [[30, "30 min"], [60, "1 heure"], [90, "1 h 30"], [120, "2 heures"], [180, "3 heures"], [240, "4 heures"], [480, "Journée (8 h)"]];

// bon : { client, telephone, travaux, vehicule } ; vehicule : celui du dossier
// (avec son id), celui qu'on écrit, ou null
export default function ApercuNouveauBon({ bon, comptoir, date, onDate, calendrier, erreur, forcer, enCours }) {
  const fiche = useFicheVehicule(comptoir ? null : bon.vehicule);
  const sans = comptoir ? "Au comptoir, sans véhicule" : bon.libelle || "Véhicule à choisir";
  return (
    <aside className="facture-apercu bon-apercu nbon-apercu" aria-label="Le bon à créer">
      <header>
        <div><h2>{comptoir ? "Facture comptoir" : "Nouveau bon"}</h2><span>{comptoir ? "Les pièces s'ajoutent ensuite" : "Son numéro se donne à la création"}</span></div>
      </header>
      <div className="corps">
        <div className="tel-non">
          <FicheVehicule client={{ nom: bon.client || "Client à choisir", telephone: bon.telephone }} vehicule={fiche?.vehicule || null} photo={fiche?.photo || null} sans={sans} />
          <DerniereVisite visite={fiche?.derniere} />
          {!comptoir && (
            <div className="prevus">
              <h3>Travaux{bon.travaux.length > 0 && <small>{bon.travaux.length}</small>}</h3>
              {bon.travaux.length ? <ul>{bon.travaux.map((t, i) => <li key={i}><VignetteTravail texte={t} /><span>{t}</span></li>)}</ul> : <p>Ils s&apos;ajoutent ici à mesure que tu les écris.</p>}
            </div>
          )}
        </div>
        {!comptoir && (
          <div className="quand">
            <h3><Icone nom="calendrier" taille={16} />Prévu pour</h3>
            <SelecteurDatePrevue valeur={date} onChange={onDate} />
            {calendrier && (
              <div className="inscrire">
                <label><input type="checkbox" checked={calendrier.inscrire} onChange={(e) => calendrier.onInscrire(e.target.checked)} />Inscrire au calendrier</label>
                {calendrier.inscrire && <select className="champ" aria-label="Durée prévue" value={calendrier.duree} onChange={(e) => calendrier.onDuree(e.target.value)}>{DUREES.map(([n, nom]) => <option key={n} value={n}>{nom}</option>)}</select>}
              </div>
            )}
          </div>
        )}
      </div>
      <div className="pied">
        {erreur && <p className="refus" role="alert">{erreur}</p>}
        {forcer && <button type="button" className="bon-bouton" onClick={forcer} disabled={enCours}><Icone nom="calendrier" taille={17} />Créer et inscrire quand même</button>}
        <button type="submit" className="principal" disabled={enCours}><Icone nom="crochet" taille={19} />{enCours ? "Création…" : comptoir ? "Créer la facture comptoir" : "Créer le bon de travail"}</button>
      </div>
    </aside>
  );
}
