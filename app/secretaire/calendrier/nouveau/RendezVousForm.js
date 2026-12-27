"use client";

// Nouveau rendez-vous, sur le modèle du nouveau bon : le client, son véhicule,
// le motif et le moment ; à côté, le rendez-vous tel qu'il s'inscrira et le
// bouton (ApercuNouveauRdv.js). En tête, le stationnement du Calendrier, où la
// première place se réserve à mesure.

import { useMemo, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { dateAujourdhuiQuebec } from "@/lib/temps";
import { enHeures, jourTitre, libelleHeure, libelleRoleCourt, panneaux, phraseNouveauRdv, situer } from "@/lib/calendrierVisuel";
import { libelleVehicule } from "@/lib/vehicules";
import { VEHICULE_VIDE } from "../../../components/ChampsVehicule";
import ChoixVehiculeClient from "../../../components/ChoixVehiculeClient";
import BandeauPhoto from "../../../components/BandeauPhoto";
import { Icone } from "../../../components/StyleSection";
import ClientDuBon, { CLIENT_VIDE } from "../../nouveau/ClientDuBon";
import Etape from "../../nouveau/Etape";
import { VignetteTravail } from "../../nouveau/TravauxDuBon";
import { panneauReserve } from "../panneauReserve";
import ApercuNouveauRdv from "./ApercuNouveauRdv";

const FORMULAIRE = "nouveau-rdv-formulaire";
const DUREES = [["30", "30 minutes"], ["60", "1 heure"], ["90", "1 h 30"], ["120", "2 heures"], ["180", "3 heures"]];
const SANS = ["province", "garantieProlongee"]; // la province vient du code postal

// Un seul véhicule au dossier : celui-là ; plusieurs : à préciser
const vehiculeParDefaut = (c) => (c?.vehicules.length === 1 ? c.vehicules[0].id : c?.vehicules.length ? "" : "nouveau");

// clientInitial : le client déjà choisi, ou null ; vehiculeInitial : l'id de son
// véhicule ; motifInitial : le travail déjà écrit ; place : celle choisie au
// calendrier, { date, heure, employeId }, chacun peut manquer ; rdvs :
// chargerCalendrier, pour les autres panneaux
export default function RendezVousForm({ clientsExistants, employes = [], rdvs = [], heureServeur, clientInitial: c0 = null, vehiculeInitial = null, motifInitial = "", place = {} }) {
  const router = useRouter();
  const [clientSelectionne, setClientSelectionne] = useState(c0);
  // Nouveau client : coordonnées gardées avec le rendez-vous, copiées dans son
  // dossier à la conversion en bon
  const [nouveau, setNouveau] = useState({ ...CLIENT_VIDE, telephone: c0?.telephone || "" });
  // Véhicule : un véhicule du dossier du client (son id), "nouveau"
  // (formulaire ci-dessous) ou "" (non précisé)
  const [choixVehicule, setChoixVehicule] = useState(c0?.vehicules.some((v) => v.id === vehiculeInitial) ? vehiculeInitial : vehiculeParDefaut(c0));
  const [vehicule, setVehicule] = useState(VEHICULE_VIDE);
  const [note, setNote] = useState("");
  const [date, setDate] = useState(place.date || dateAujourdhuiQuebec());
  const [heure, setHeure] = useState(place.heure || "09:00");
  const [dureeMinutes, setDureeMinutes] = useState("60");
  const [motif, setMotif] = useState(motifInitial);
  const [employeId, setEmployeId] = useState(place.employeId || ""); // mécanicien assigné, facultatif
  const [erreur, setErreur] = useState("");
  const [horsDisponibilite, setHorsDisponibilite] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [creneaux, setCreneaux] = useState(null); // null = chargement ; { ferme, creneaux } sinon

  // Cases libres pour la date et la durée choisies (heures d'ouverture,
  // périodes indisponibles et autres rendez-vous déjà retirés).
  useEffect(() => {
    let annule = false;
    setCreneaux(null);
    fetch(`/api/rendezvous/disponibilites?debut=${date}&fin=${date}&duree=${dureeMinutes}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => { if (!annule) setCreneaux(data?.jours?.[0] || { ferme: false, creneaux: [] }); });
    return () => { annule = true; };
  }, [date, dureeMinutes]);

  function prendreClient(c) {
    setClientSelectionne(c);
    setNouveau({ ...CLIENT_VIDE, telephone: c?.telephone || "" });
    setChoixVehicule(vehiculeParDefaut(c));
    setVehicule(VEHICULE_VIDE);
  }

  async function creer(e, forcer = false) {
    e?.preventDefault();
    setErreur("");
    setHorsDisponibilite(false);
    const nomFinal = clientSelectionne ? clientSelectionne.nom : nouveau.nom;
    if (!nomFinal.trim() || !motif.trim()) {
      setErreur("Indique le client et le motif du rendez-vous.");
      return;
    }

    setEnCours(true);
    const res = await fetch("/api/rendezvous", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId: clientSelectionne?.id,
        clientNom: nomFinal, clientTelephone: nouveau.telephone, note,
        ...(clientSelectionne ? {} : { clientCourriel: nouveau.courriel.trim(), clientAdresse: nouveau.adresse, clientVille: nouveau.ville, clientCodePostal: nouveau.codePostal }),
        vehiculeId: choixVehicule !== "nouveau" ? choixVehicule || null : null,
        vehicule: choixVehicule === "nouveau" ? vehicule : null,
        date: `${date}T${heure}:00`,
        dureeMinutes, motif, forcer, employeId: employeId || null,
      }),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreur(data.erreur || "Erreur lors de la création.");
      setHorsDisponibilite(!!data.horsDisponibilite);
      return;
    }
    router.push(`/secretaire/calendrier?voir=${(await res.json()).id}`);
  }

  const aujourdhui = dateAujourdhuiQuebec();
  const vehiculeRdv = clientSelectionne?.vehicules.find((v) => v.id === choixVehicule) || (choixVehicule === "nouveau" ? vehicule : null);
  const libelle = (vehiculeRdv && libelleVehicule(vehiculeRdv)) || "";
  const client = clientSelectionne?.nom || nouveau.nom.trim(), travail = motif.trim();
  const h = heure ? libelleHeure(enHeures(heure)) : "", jour = date ? jourTitre(date, aujourdhui) : "";
  const autres = useMemo(() => panneaux(rdvs.map(situer), new Date(heureServeur), 3).map(panneauReserve), [rdvs, heureServeur]);
  const neuf = { id: "nouveau", href: `#${FORMULAIRE}`, genre: "place", entete: "RÉSERVÉ", montant: h || "–", nom: client || "Client à choisir", detail: libelle, pied: [jour.split(",")[0] || "Date à choisir"], texte: "Le rendez-vous que tu remplis" };

  return (
    <div className="conteneur-page-large nbon">
      <BandeauPhoto decor="calendrier" titre="Nouveau rendez-vous" phrase={phraseNouveauRdv({ client, motif: travail, jour: date, heure }, aujourdhui)} papiers={[neuf, ...autres]} papiersEtroit={[neuf, ...autres.slice(0, 1)]}>
        <div className="rangee">
          <button type="submit" form={FORMULAIRE} className="bouton-bandeau creer" disabled={enCours}><Icone nom="crochet" taille={18} />{enCours ? "Création…" : "Créer le rendez-vous"}</button>
          <button type="button" className="bouton-bandeau second" onClick={() => (window.history.length > 1 ? router.back() : router.push("/secretaire/calendrier"))}><Icone nom="chevronGauche" taille={18} />Retour</button>
        </div>
      </BandeauPhoto>
      <form id={FORMULAIRE} onSubmit={creer} className="nbon-grille">
        <div>
          <Etape icone="personne" titre="Client" className="au-dessus">
            <ClientDuBon clients={clientsExistants} choisi={clientSelectionne} nouveau={nouveau} changer={(morceau) => setNouveau((n) => ({ ...n, ...morceau }))} sans={SANS} completer={false} coordonnees
              note="Son dossier se crée quand le rendez-vous devient un bon de travail." onChoisir={prendreClient} onChanger={() => prendreClient(null)} />
          </Etape>
          <Etape icone="calendrier" titre="Rendez-vous" aide={jour}>
            <div className="motif">
              {travail ? <VignetteTravail texte={travail} /> : <span className="vignette vide"><Icone nom="outils" taille={18} /></span>}
              <div><label className="etiquette" htmlFor="rdv-motif">Motif</label><input id="rdv-motif" className="champ" required placeholder="Ex. : Changement d'huile" value={motif} onChange={(e) => setMotif(e.target.value)} /></div>
            </div>
            <div className="champs quatre">
              <div><label className="etiquette" htmlFor="rdv-date">Date</label><input id="rdv-date" className="champ" type="date" max="9999-12-31" required value={date} onChange={(e) => setDate(e.target.value)} /></div>
              <div><label className="etiquette" htmlFor="rdv-heure">Heure</label><input id="rdv-heure" className="champ" type="time" required value={heure} onChange={(e) => setHeure(e.target.value)} /></div>
              <div><label className="etiquette" htmlFor="rdv-duree">Durée</label><select id="rdv-duree" className="champ" value={dureeMinutes} onChange={(e) => setDureeMinutes(e.target.value)}>{DUREES.map(([n, nom]) => <option key={n} value={n}>{nom}</option>)}</select></div>
              {employes.length > 0 && (
                <div>
                  <label className="etiquette" htmlFor="rdv-employe">Mécanicien assigné</label>
                  <select id="rdv-employe" className="champ" value={employeId} onChange={(e) => setEmployeId(e.target.value)}>
                    <option value="">Non assigné</option>
                    {employes.map((e) => <option key={e.id} value={e.id}>{e.nom}{e.role === "MECANICIEN" ? "" : ` (${libelleRoleCourt(e.role)})`}</option>)}
                  </select>
                </div>
              )}
            </div>
            <div className="cases" aria-live="polite">
              <p><Icone nom="horloge" taille={15} />{creneaux === null ? "Recherche des cases libres…" : creneaux.ferme ? "L'atelier est fermé cette journée-là." : creneaux.creneaux.length ? "Cases libres" : "Aucune case libre ce jour-là pour cette durée."}</p>
              {creneaux?.creneaux?.length > 0 && <div>{creneaux.creneaux.map((c) => <button key={c} type="button" aria-pressed={heure === c} onClick={() => setHeure(c)}>{libelleHeure(enHeures(c))}</button>)}</div>}
            </div>
            <label className="etiquette" htmlFor="rdv-note">Note</label>
            <input id="rdv-note" className="champ" placeholder="Facultatif" value={note} onChange={(e) => setNote(e.target.value)} />
          </Etape>
          <Etape icone="vehicule" titre="Véhicule" aide={clientSelectionne?.vehicules.length > 1 ? `${clientSelectionne.vehicules.length} à son dossier` : ""}>
            <ChoixVehiculeClient
              key={clientSelectionne?.id || "nouveau-client"}
              vehicules={clientSelectionne?.vehicules || []}
              choix={choixVehicule} onChoix={setChoixVehicule}
              vehicule={vehicule} onVehicule={setVehicule}
              onVehiculeModifie={(data) => setClientSelectionne((c) => ({ ...c, vehicules: c.vehicules.map((v) => (v.id === data.id ? data : v)) }))}
            />
          </Etape>
        </div>
        <ApercuNouveauRdv client={client} telephone={nouveau.telephone} vehicule={vehiculeRdv} libelle={libelle || (choixVehicule === "" ? "Véhicule non précisé" : "Véhicule à préciser")} jour={jour} heure={heure} minutes={Number(dureeMinutes)}
          employe={employes.find((e) => e.id === employeId)?.nom} motif={travail} note={note.trim()} erreur={erreur} enCours={enCours} forcer={horsDisponibilite ? () => creer(null, true) : null} />
      </form>
    </div>
  );
}
