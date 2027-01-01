"use client";

// La clé de Google (lib/googlePlaces.js) : les adresses proposées pendant qu'on
// écrit, la vue de la rue des immeubles, le numéro de série lu sur une photo.

import { useState } from "react";
import CarteBarres from "../../../components/CarteBarres";
import { Page, Tuiles } from "../../../components/CadrePage";
import { Champ, Section, envoyer, useAgir } from "../../../components/PiecesPage";

const VERT = "#2f8f4f", AMBRE = "#b7791f", GRIS = "#7a828e", URL_CLE = "/api/parametres/google-places";

export default function GooglePlacesSection({ depart, liens, atelier }) {
  const [config, setConfig] = useState(depart);
  const [cle, setCle] = useState("");
  const { agir, occupe, message } = useAgir();
  const actif = config.cleEnregistree || config.variable;
  async function geste(nom, methode, corps, suite, adresse = URL_CLE) {
    const d = await agir(nom, () => envoyer(adresse, methode, corps), suite);
    if (d?.cleEnregistree !== undefined) { setConfig(d); setCle(""); }
  }
  const tablette = (id, nom, detail, sans) => ({ id, genre: "tablette", href: "#cle", nom, detail, tampon: actif ? "Oui" : sans, couleur: actif ? "#1f7a3d" : "#a05f00", texte: `${nom} : ${detail}` });
  const papiers = [tablette("adresses", "Adresses", "proposées en écrivant", "Villes seulement"), tablette("rue", "Vue de la rue", "immeubles sans photo", "Sans clé"), atelier && tablette("niv", "Numéro de série", "lu sur une photo", "Par le téléphone")].filter(Boolean);
  const carte = (icone, titre, note, sans) => <CarteBarres icone={icone} teinte={actif ? VERT : GRIS} titre={titre} valeur={actif ? "Oui" : sans} note={note} barres={[]} />;
  return (
    <Page message={message} menu={<Tuiles nom="Configuration" actif="/gerant/administrateur/google-places" liens={liens} />}
      bandeau={{ decor: "reglages", titre: "Google", phrase: actif ? "La clé est en place : l'adresse complète se remplit d'un clic dans les fiches." : "Sans clé, seules les villes sont proposées. Avec une clé, l'adresse complète se remplit d'un clic.", papiers }}
      cartes={<>
        <CarteBarres icone="cle" teinte={actif ? VERT : AMBRE} titre="Clé de Google" valeur={actif ? "En place" : "Aucune"} note={config.cleEnregistree ? "enregistrée ici" : config.variable ? "fournie par l'installation" : "à inscrire plus bas"} barres={[]} />
        {carte("epingle", "Adresses complètes", "clients, fournisseurs, employés", "Villes")}
        {carte("maison", "Vue de la rue", "immeubles sans photo", "Non")}
        {atelier && carte("camera", "Numéro de série", "sur la photo du pare-brise", "Téléphone")}
      </>}>
      <div className="abo-colonnes">
        <div>
          <Section id="cle" icone="cle" titre="La clé" sous={config.variable && !config.cleEnregistree ? "L'installation en fournit déjà une. Une clé inscrite ici la remplace." : "Gardée dans l'appli, jamais réaffichée."}>
            <Champ label={config.cleEnregistree ? "Remplacer la clé" : "Clé API"}><input className="champ" type="password" autoComplete="new-password" value={cle} onChange={(e) => setCle(e.target.value)} placeholder="AIza…" /></Champ>
            <div className="bon-boutons">
              <button type="button" className="bon-bouton plein" disabled={!!occupe || !cle.trim()} onClick={() => geste("cle", "PUT", { cle }, "Clé enregistrée.")}>{occupe === "cle" ? "Un instant…" : "Enregistrer la clé"}</button>
              {actif && <button type="button" className="bon-bouton" disabled={!!occupe} onClick={() => geste("essai", "POST", undefined, (d) => `Google répond${d.exemple ? `, par exemple : ${d.exemple}` : "."}`, `${URL_CLE}/tester`)}>{occupe === "essai" ? "Un instant…" : "Essayer"}</button>}
              {config.cleEnregistree && <button type="button" className="bon-bouton" disabled={!!occupe} onClick={() => window.confirm("Retirer la clé de Google ?") && geste("retrait", "PUT", { effacer: true }, "Clé retirée.")}>Retirer</button>}
            </div>
          </Section>
        </div>
        <div>
          <Section icone="liste" titre="Obtenir une clé">
            <ol className="adm-etapes">
              <li>Dans Google Cloud Console, ouvre un projet avec la facturation.</li>
              <li>Active « Places API (New) » pour les adresses.</li>
              <li>Active « Street View Static API » pour la vue de la rue.</li>
              {atelier && <li>Active « Cloud Vision API » pour lire le numéro de série.</li>}
              <li>Crée une clé API et colle-la ici.</li>
            </ol>
            <p className="doux apres">Google offre un nombre de recherches gratuites chaque mois, puis facture.</p>
          </Section>
        </div>
      </div>
    </Page>
  );
}
