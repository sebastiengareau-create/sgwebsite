"use client";

// Mes tâches : les bons qu'on m'a envoyés en déplacement, celui en cours
// d'abord, avec un seul gros bouton par étape. Sur le téléphone avant tout : la
// première tâche est ouverte, les autres se déplient. Textes :
// lib/deplacementsVisuel.js.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { COULEURS_ENVOI, PROCHAINE, adresseClient, enDeplacement, itineraire, nomVehicule, ordonnerTaches, phraseTaches } from "@/lib/deplacementsVisuel";
import { heureCourte, quandLong } from "@/lib/notificationsVisuel";
import { STATUTS_ENVOI } from "@/lib/statutsEnvoi";
import ActivationNotifications from "../components/ActivationNotifications";
import BandeauPhoto from "../components/BandeauPhoto";
import { envoyer } from "../components/PanneauApercu";
import { Icone } from "../components/StyleSection";

const CLE_PARTAGE = "partage_gps_actif";
const INTERVALLE_ENVOI = 20000; // ms entre deux paquets envoyés au serveur
const ECART_MIN_MS = 10000; // au plus un point aux 10 s…
const ECART_MIN_M = 25; // …sauf s'il a bougé de plus de 25 m

function lireStockage() {
  try { return localStorage.getItem(CLE_PARTAGE) === "1"; } catch { return false; }
}
function ecrireStockage(actif) {
  try { actif ? localStorage.setItem(CLE_PARTAGE, "1") : localStorage.removeItem(CLE_PARTAGE); } catch {}
}

function metres(a, b) {
  const rad = (d) => (d * Math.PI) / 180;
  const x = rad(b.lng - a.lng) * Math.cos(rad((a.lat + b.lat) / 2));
  const y = rad(b.lat - a.lat);
  return Math.sqrt(x * x + y * y) * 6371000;
}

// Partage de la position : suit le GPS du téléphone tant que la page est
// ouverte (un navigateur ne peut pas suivre en arrière-plan), garde l'écran
// allumé si possible, et envoie les points par paquets — ceux pris hors
// ligne partent au retour du réseau.
function usePartagePosition(envoiId) {
  const [actif, setActif] = useState(false);
  const [etat, setEtat] = useState("");
  const tampon = useRef([]);
  const dernier = useRef(null);
  const envoiCourant = useRef(envoiId);
  envoiCourant.current = envoiId;

  useEffect(() => { if (lireStockage()) setActif(true); }, []);

  useEffect(() => {
    if (!actif) return;
    if (!("geolocation" in navigator)) {
      setEtat("Ce téléphone ne permet pas la localisation.");
      setActif(false);
      return;
    }

    let verrou = null;
    async function garderEcranAllume() {
      try { if ("wakeLock" in navigator && document.visibilityState === "visible") verrou = await navigator.wakeLock.request("screen"); } catch {}
    }

    async function vider(viaBeacon = false) {
      if (tampon.current.length === 0) return;
      const points = tampon.current.splice(0, 200);
      const corps = JSON.stringify({ points, envoiId: envoiCourant.current });
      if (viaBeacon && navigator.sendBeacon) {
        navigator.sendBeacon("/api/positions", new Blob([corps], { type: "application/json" }));
        return;
      }
      try {
        const res = await fetch("/api/positions", { method: "POST", headers: { "Content-Type": "application/json" }, body: corps });
        if (!res.ok) throw new Error();
        setEtat(`Position envoyée à ${new Date().toLocaleTimeString("fr-CA", { hour: "2-digit", minute: "2-digit" })}`);
      } catch {
        tampon.current = [...points, ...tampon.current].slice(-1000); // réessayé au prochain envoi
        setEtat("Hors ligne — les positions seront envoyées au retour du réseau.");
      }
    }

    const surveillance = navigator.geolocation.watchPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude, precision: pos.coords.accuracy, vitesse: pos.coords.speed, t: pos.timestamp };
        const d = dernier.current;
        if (d && p.t - d.t < ECART_MIN_MS && metres(d, p) < ECART_MIN_M) return;
        dernier.current = p;
        tampon.current.push(p);
        if (!d) vider(); // premier point : tout de suite
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setEtat("Localisation refusée — autorise-la pour ce site dans les réglages du navigateur.");
          setActif(false);
          ecrireStockage(false);
        } else {
          setEtat("Signal GPS introuvable pour l'instant…");
        }
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 }
    );
    const minuterie = setInterval(() => vider(), INTERVALLE_ENVOI);
    function visibilite() {
      if (document.visibilityState === "hidden") vider(true);
      else garderEcranAllume();
    }
    document.addEventListener("visibilitychange", visibilite);
    garderEcranAllume();
    setEtat("Recherche du signal GPS…");

    return () => {
      navigator.geolocation.clearWatch(surveillance);
      clearInterval(minuterie);
      document.removeEventListener("visibilitychange", visibilite);
      verrou?.release().catch(() => {});
      vider(true);
      dernier.current = null;
    };
  }, [actif]);

  function changer(valeur) {
    ecrireStockage(valeur);
    setActif(valeur);
    if (!valeur) setEtat("");
  }
  return { actif, etat, demarrer: () => changer(true), arreter: () => changer(false) };
}

export default function MesTachesClient({ envois, clePublique, heure }) {
  const router = useRouter();
  const maintenant = new Date(heure);
  const [occupe, setOccupe] = useState(null);
  const [erreur, setErreur] = useState("");
  const taches = ordonnerTaches(envois), termines = envois.filter((e) => e.statut === "TERMINE");
  const [ouverte, setOuverte] = useState(taches[0]?.id);
  const partage = usePartagePosition(taches.find(enDeplacement)?.id || null);

  async function avancer(envoi) {
    const { statut } = PROCHAINE[envoi.statut];
    setErreur("");
    setOccupe(envoi.id);
    try {
      await envoyer(`/api/envois/${envoi.id}`, "PATCH", { statut });
      if (statut === "EN_ROUTE") partage.demarrer();
      if (statut === "TERMINE") {
        if (taches.length === 1) partage.arreter();
        setOuverte(taches.find((t) => t.id !== envoi.id)?.id);
      }
      router.refresh();
    } catch (e) {
      setErreur(e.message);
    } finally {
      setOccupe(null);
    }
  }

  const papiers = taches.slice(0, 3).map((e) => ({
    id: e.id, href: `#tache-${e.id}`, genre: "route", entete: STATUTS_ENVOI[e.statut].label, numero: `Bon ${e.bon.numero}`, nom: e.bon.client.nom, detail: e.bon.client.ville || nomVehicule(e.bon.vehicule), pied: [e.bon.datePrevue ? heureCourte(e.bon.datePrevue) : "", ""],
    texte: `Bon ${e.bon.numero}, ${e.bon.client.nom}`, onClick: () => setOuverte(e.id),
  }));
  const [premiere] = taches;

  return (
    <div className="conteneur-page-large mt" style={{ margin: "0 auto", padding: "12px 16px 40px" }}>
      <BandeauPhoto decor="deplacements" titre="Mes tâches" phrase={phraseTaches(taches, termines.length)} papiers={papiers}>
        {premiere && (
          <div className="rangee">
            <button type="button" className="bouton-bandeau" disabled={!!occupe} onClick={() => avancer(premiere)}><Icone nom={PROCHAINE[premiere.statut].icone} taille={17} />{PROCHAINE[premiere.statut].nom}</button>
            {itineraire(premiere.bon.client) && <a className="bouton-bandeau second" href={itineraire(premiere.bon.client)} target="_blank" rel="noreferrer"><Icone nom="epingle" taille={16} />Itinéraire</a>}
          </div>
        )}
      </BandeauPhoto>
      <div className="bandes">
        <div className={`ntf-activation${partage.actif ? " oui" : ""} mt-partage`}>
          <Icone nom="epingle" taille={18} />
          <p><b>{partage.actif ? "Ta position est partagée avec le bureau." : "Ta position n'est pas partagée."}</b> {partage.actif ? "Garde cette page ouverte : sinon le suivi s'arrête jusqu'à ton retour." : "Le partage commence tout seul quand tu pars."}{partage.etat && <span role="status">{partage.etat}</span>}</p>
          <button type="button" onClick={partage.actif ? partage.arreter : partage.demarrer}>{partage.actif ? "Arrêter" : "Partager"}</button>
        </div>
        <ActivationNotifications clePublique={clePublique} bande />
      </div>
      {erreur && <p className="rap-message alerte" role="alert"><Icone nom="alerte" taille={16} /><span>{erreur}</span></p>}

      <div className="mt-taches">
        {taches.map((e) => <Tache key={e.id} e={e} maintenant={maintenant} ouverte={ouverte === e.id} occupe={occupe === e.id} onOuvrir={() => setOuverte(ouverte === e.id ? null : e.id)} onAvancer={() => avancer(e)} />)}
      </div>
      {!taches.length && (
        <div className="mt-vide"><span><Icone nom="crochet" taille={28} /></span><p>Aucun bon en attente.</p></div>
      )}
      {termines.length > 0 && (
        <section className="mt-faites" aria-label="Terminées aujourd'hui">
          <h2>Terminées aujourd&apos;hui <span>{termines.length}</span></h2>
          {termines.map((e) => <Link key={e.id} href={`/bons/${e.bon.id}`}><Icone nom="crochet" taille={18} /><span><b>{e.bon.client.nom}</b><small>Bon {e.bon.numero}{e.bon.vehicule && `, ${nomVehicule(e.bon.vehicule)}`}</small></span><small>{heureCourte(e.termineLe)}</small></Link>)}
        </section>
      )}
    </div>
  );
}

function Tache({ e, maintenant, ouverte, occupe, onOuvrir, onAvancer }) {
  const { client, vehicule, problemes, numero, datePrevue } = e.bon, suite = PROCHAINE[e.statut], adresse = adresseClient(client);
  return (
    <article id={`tache-${e.id}`} className={`mt-tache${ouverte ? " ouverte" : ""}`} style={{ "--c": COULEURS_ENVOI[e.statut] }}>
      <button type="button" className="tete" aria-expanded={ouverte} onClick={onOuvrir}>
        <span><b>{client.nom}</b><small>{[client.ville, datePrevue && quandLong(datePrevue, maintenant)].filter(Boolean).join(", ") || `Bon ${numero}`}</small></span>
        <em>{enDeplacement(e) && <i />}{STATUTS_ENVOI[e.statut].label}</em>
      </button>
      <div className="dedans">
        {e.message && <p className="note"><b>Note du bureau</b>{e.message}</p>}
        <dl>
          <div><dt>Adresse</dt><dd>{adresse || "Aucune à sa fiche"}</dd></div>
          {vehicule && <div><dt>Véhicule</dt><dd>{nomVehicule(vehicule)}{vehicule.plaque && `, ${vehicule.plaque}`}</dd></div>}
          {problemes.length > 0 && <div><dt>À faire</dt><dd><ul className="dep-travaux">{problemes.map((p) => <li key={p.id}>{p.description}</li>)}</ul></dd></div>}
        </dl>
        <div className="outils">
          {itineraire(client) && <a href={itineraire(client)} target="_blank" rel="noreferrer"><Icone nom="epingle" taille={17} />Itinéraire</a>}
          {client.telephone && <a href={`tel:${client.telephone.replace(/[^\d+]/g, "")}`}><Icone nom="telephone" taille={17} />Appeler</a>}
          <Link href={`/bons/${e.bon.id}`}><Icone nom="presse" taille={17} />Le bon</Link>
        </div>
        <button type="button" className="suite" onClick={onAvancer} disabled={occupe}><Icone nom={suite.icone} taille={20} />{occupe ? "Un instant…" : suite.nom}</button>
      </div>
    </article>
  );
}
