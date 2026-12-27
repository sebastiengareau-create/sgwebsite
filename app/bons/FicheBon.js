"use client";

// Pour qui et sur quoi porte le bon, dans son panneau (PanneauBon.js) : le
// client, le véhicule et la date prévue. Le crayon de chaque ligne ouvre de
// quoi la corriger, tant que le bon n'est pas facturé. Styles : .bon-fiche,
// globals.css.

import { useState } from "react";
import Link from "next/link";
import { adresseComplete } from "@/lib/adresse";
import { nomClientBon } from "@/lib/nomClient";
import { correspondRecherche } from "@/lib/recherche";
import { cleJourQuebec, dateCourteQuebec, heureQuebec, libelleJour, valeurDateHeureLocale } from "@/lib/regroupementDates";
import { numeroTexto } from "@/lib/textos";
import { libelleVehicule, texteKilometrage } from "@/lib/vehicules";
import BoutonTexto from "../components/BoutonTexto";
import SelecteurDatePrevue from "../components/SelecteurDatePrevue";
import { Icone } from "../components/StyleSection";
import { appeler } from "./outilsBon";

// clients : ceux qu'on peut choisir à la place (vide : on ne peut pas en
// changer) ; modifiable : le nom, le véhicule et la date se corrigent ;
// onRechercher : cherche des pièces pour ce véhicule (null : pas offert)
export default function FicheBon({ bon, clients, modifiable, onRechercher, onRafraichir }) {
  const [edition, setEdition] = useState(null); // client | vehicule | date
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const { client, vehicule: v } = bon;
  const comptoir = !!bon.comptoir;
  const tel = client.telephone;
  const ouvrir = (quoi) => { setErreur(""); setEdition((e) => (e === quoi ? null : quoi)); };

  async function enregistrer(champs) {
    setErreur("");
    setEnCours(true);
    const res = await appeler(`/api/bons/${bon.id}`, "PATCH", champs);
    setEnCours(false);
    if (!res.ok) return setErreur(res.erreur);
    setEdition(null);
    onRafraichir();
  }
  const crayon = (quoi, nom) => <button type="button" className="bon-outil" onClick={() => ouvrir(quoi)} aria-expanded={edition === quoi} aria-label={nom} title={nom}><Icone nom="crayon" taille={16} /></button>;
  const formulaire = { bon, enCours, enregistrer, onFermer: () => setEdition(null) };

  return (
    <div className="bon-fiche">
      <div className="l">
        <Icone nom="utilisateurs" taille={18} />
        <div>
          <b>{nomClientBon(bon)}</b>
          {bon.clientNomAffiche && <small>Nom sur ce bon seulement ; dossier : {client.nom}</small>}
          {tel && <a href={`tel:${tel.replace(/[^\d+]/g, "")}`}>{tel}</a>}
          {(client.adresse || client.ville) && <span>{adresseComplete(client)}</span>}
          {client.garantieProlongee && <em>Garantie prolongée, n° {client.garantieProlongee}</em>}
        </div>
        {(modifiable || clients.length > 0) && crayon("client", "Corriger le nom ou changer de client")}
      </div>
      {edition === "client" && <ChoixClient {...formulaire} clients={clients} modifiable={modifiable} />}

      {!comptoir && (v || (modifiable && !bon.vehiculeVente)) && (
        <div className="l">
          <Icone nom="vehicule" taille={18} />
          <div>
            <b>{v ? libelleVehicule(v) || "Véhicule" : "Véhicule non précisé"}</b>
            {v && <span>{[v.plaque && `Plaque ${v.plaque}`, bon.kilometrage != null && texteKilometrage(bon.kilometrage)].filter(Boolean).join(" · ")}</span>}
            {v?.niv && <span className="niv">NIV {v.niv}</span>}
            {onRechercher && <button type="button" className="bon-lien" onClick={onRechercher}>Chercher des pièces pour ce véhicule</button>}
          </div>
          {modifiable && !bon.vehiculeVente && crayon("vehicule", "Changer de véhicule ou de kilométrage")}
        </div>
      )}
      {edition === "vehicule" && <ChoixVehicule {...formulaire} />}

      {!comptoir && (
        <div className="l">
          <Icone nom="calendrier" taille={18} />
          <div>
            {(bon.datePrevue || modifiable) && <b>{bon.datePrevue ? `${libelleJour(cleJourQuebec(bon.datePrevue))}, ${heureQuebec(bon.datePrevue)}` : "Pas de date prévue"}</b>}
            <span>Créé le {dateCourteQuebec(bon.creeLe)} à {heureQuebec(bon.creeLe)}</span>
          </div>
          {modifiable && crayon("date", "Changer la date prévue")}
        </div>
      )}
      {edition === "date" && <ChoixDate {...formulaire} />}
      {erreur && <p role="alert" className="bon-erreur">{erreur}</p>}

      {(tel || client.courriel) && (
        <div className="joindre">
          {tel && <a className="bon-bouton" href={`tel:${tel.replace(/[^\d+]/g, "")}`}><Icone nom="telephone" taille={16} />Appeler</a>}
          {numeroTexto(tel) ? <BoutonTexto telephone={tel} message="Bonjour, " type="MESSAGE" clientId={bon.clientId} bonId={bon.id} className="bon-bouton" libelle={<><Icone nom="bulle" taille={16} />Écrire</>} />
            : client.courriel && <a className="bon-bouton" href={`mailto:${client.courriel}`}><Icone nom="courriel" taille={16} />Écrire</a>}
        </div>
      )}
    </div>
  );
}

// Le nom, corrigé pour ce bon et sa facture seulement ; ou un autre client
function ChoixClient({ bon, clients, modifiable, enCours, enregistrer, onFermer }) {
  const [nom, setNom] = useState(nomClientBon(bon));
  const [recherche, setRecherche] = useState("");
  const q = recherche.trim().toLowerCase();
  const chiffres = q.replace(/\D/g, "");
  const suggestions = q ? clients.filter((c) => c.id !== bon.clientId
    && (correspondRecherche(q, c.nom, c.numero) || (chiffres.length >= 3 && c.telephone?.replace(/\D/g, "").includes(chiffres)))).slice(0, 8) : [];

  function corriger(e) {
    e.preventDefault();
    const nouveau = nom.trim();
    if (nouveau === nomClientBon(bon)) return onFermer();
    const message = nouveau && nouveau !== bon.client.nom
      ? `Êtes-vous certain de changer le nom du client pour « ${nouveau} » ?\n\nSeulement sur ce bon et sa facture : le dossier du client (${bon.client.nom}), le véhicule et le reste ne changent pas.`
      : `Êtes-vous certain de remettre le nom du dossier (« ${bon.client.nom} ») sur ce bon ?`;
    if (window.confirm(message)) enregistrer({ clientNomAffiche: nouveau });
  }
  const choisir = (c) => { if (window.confirm(`Changer le client du bon ${bon.numero} pour ${c.nom} ?`)) enregistrer({ clientId: c.id }); };

  return (
    <div className="edition">
      {modifiable && (
        <form className="bon-formulaire" onSubmit={corriger}>
          <label>Nom sur ce bon et sa facture<input className="champ" value={nom} onChange={(e) => setNom(e.target.value)} placeholder={bon.client.nom} disabled={enCours} /></label>
          <div className="bon-boutons"><button type="submit" className="bon-bouton plein" disabled={enCours}>Enregistrer le nom</button><button type="button" className="bon-bouton" onClick={onFermer}>Annuler</button></div>
        </form>
      )}
      {clients.length > 0 && (
        <div className="bon-formulaire">
          <label>Changer de client<input className="champ" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Nom, numéro ou téléphone…" disabled={enCours} /></label>
          {suggestions.length > 0 && <div className="suggestions">{suggestions.map((c) => <button key={c.id} type="button" onClick={() => choisir(c)} disabled={enCours}>{c.nom}<small>{[c.numero, c.telephone].filter(Boolean).join(" · ")}</small></button>)}</div>}
          {q && !suggestions.length && <small>Aucun client trouvé. <Link href="/secretaire/clients">Crée d&apos;abord le dossier</Link>.</small>}
          <small>Le véhicule du bon devient celui du nouveau client s&apos;il n&apos;en a qu&apos;un ; sinon, à choisir.</small>
        </div>
      )}
    </div>
  );
}

// Le véhicule, choisi parmi ceux du client, et le kilométrage à l'arrivée
function ChoixVehicule({ bon, enCours, enregistrer, onFermer }) {
  const [vehiculeId, setVehiculeId] = useState(bon.vehiculeId || "");
  const [km, setKm] = useState(bon.kilometrage != null ? String(bon.kilometrage) : "");
  const change = vehiculeId !== (bon.vehiculeId || "");
  function soumettre(e) {
    e.preventDefault();
    const champs = { ...(change && { vehiculeId: vehiculeId || null }), ...(km !== (bon.kilometrage != null ? String(bon.kilometrage) : "") && { kilometrage: km }) };
    if (Object.keys(champs).length) enregistrer(champs); else onFermer();
  }
  return (
    <form className="edition bon-formulaire" onSubmit={soumettre}>
      <label>Véhicule<select className="champ" value={vehiculeId} onChange={(e) => setVehiculeId(e.target.value)} disabled={enCours}>
        <option value="">Véhicule non précisé</option>
        {(bon.client.vehicules || []).map((x) => <option key={x.id} value={x.id}>{[libelleVehicule(x) || "Véhicule", x.plaque].filter(Boolean).join(" — ")}</option>)}
      </select></label>
      {vehiculeId && <label>Kilométrage à l&apos;arrivée<input className="champ" inputMode="numeric" value={km} onChange={(e) => setKm(e.target.value.replace(/[^\d ]/g, ""))} disabled={enCours} /></label>}
      <Link href={`/secretaire/clients/${bon.clientId}`} className="bon-lien">+ Ajouter un véhicule au dossier</Link>
      <div className="bon-boutons"><button type="submit" className="bon-bouton plein" disabled={enCours}>Enregistrer</button><button type="button" className="bon-bouton" onClick={onFermer}>Annuler</button></div>
    </form>
  );
}

function ChoixDate({ bon, enCours, enregistrer, onFermer }) {
  const [valeur, setValeur] = useState(() => valeurDateHeureLocale(bon.datePrevue || bon.creeLe));
  return (
    <div className="edition bon-formulaire">
      <SelecteurDatePrevue valeur={valeur} onChange={setValeur} />
      <div className="bon-boutons"><button type="button" className="bon-bouton plein" onClick={() => enregistrer({ datePrevue: valeur })} disabled={enCours}>Enregistrer</button><button type="button" className="bon-bouton" onClick={onFermer}>Annuler</button></div>
    </div>
  );
}
