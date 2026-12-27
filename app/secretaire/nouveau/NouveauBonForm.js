"use client";

// Nouveau bon de travail : à gauche, le client, son véhicule et les travaux ;
// à côté, le bon qui s'écrit à mesure, sa date et le bouton
// (ApercuNouveauBon.js). En tête, le bandeau des Bons de commande.

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { valeurDateHeureLocale } from "@/lib/regroupementDates";
import { VEHICULE_VIDE } from "../../components/ChampsVehicule";
import ChoixVehiculeClient from "../../components/ChoixVehiculeClient";
import { PROVINCE_DEFAUT } from "@/lib/adresse";
import { PrisePhotosArrivee } from "../../components/PhotosArrivee";
import { compresserImage } from "@/lib/images";
import { CLIENT } from "@/lib/client";
import { libelleVehicule } from "@/lib/vehicules";
import { jourPrevu } from "@/lib/bonsVisuel";
import { messageBonsNonFactures, QUESTION_BON_NON_FACTURE } from "@/lib/bonsNonFactures";
import { Icone } from "../../components/StyleSection";
import ApercuNouveauBon from "./ApercuNouveauBon";
import BandeauNouveauBon from "./BandeauNouveauBon";
import ClientDuBon from "./ClientDuBon";
import TravauxDuBon from "./TravauxDuBon";

const CLIENT_VIDE = { nom: "", telephone: "", courriel: "", adresse: "", ville: "", province: PROVINCE_DEFAUT, codePostal: "", garantieProlongee: "" };
const FORMULAIRE = "nouveau-bon-formulaire";

// Une étape du formulaire
function Etape({ icone, titre, aide, className = "", children }) {
  return (
    <section className={`bon-carte etape ${className}`}>
      <header className="bon-tete"><i><Icone nom={icone} taille={18} /></i><h2>{titre}</h2>{aide && <span>{aide}</span>}</header>
      <div className="corps">{children}</div>
    </section>
  );
}

// comptoir : facture comptoir (lib/comptoir.js) — même formulaire, sans
// véhicule, photos ni date prévue ; client de passage possible. cartes : les
// bons ouverts (lib/tableauBons.js), sur les autres planchettes
export default function NouveauBon({ clientsExistants, cartes = [], calendrierActif = true, comptoir = false, clientInitial = null }) {
  const router = useRouter();
  const [clientSelectionne, setClientSelectionne] = useState(null);
  // Facture comptoir sans dossier client : « Client de passage »
  const [clientPassage, setClientPassage] = useState(false);
  // Nouveau client, ou ce qui manque au dossier du client choisi (courriel,
  // garantie prolongée) : enregistré à son dossier avec le bon
  const [nouveau, setNouveau] = useState(CLIENT_VIDE);
  const changerNouveau = (morceau) => setNouveau((n) => ({ ...n, ...morceau }));

  // Véhicule du bon : un véhicule du dossier du client (son id), "nouveau"
  // (formulaire ci-dessous, ajouté au dossier) ou "" (non précisé)
  const [choixVehicule, setChoixVehicule] = useState("nouveau");
  const [vehicule, setVehicule] = useState(VEHICULE_VIDE);

  // Photos du véhicule à l'arrivée : { position: dataUrl }, envoyées une fois le bon créé
  const [photosArrivee, setPhotosArrivee] = useState({});
  // Une ligne, une tâche. photos (profil photosTachesCreation) : des dataUrl,
  // jointes à sa tâche une fois le bon créé
  const [lignes, setLignes] = useState([{ cle: 0, texte: "", photos: [] }]);
  const prochaine = useRef(1);
  const changerLigne = (i, morceau) => setLignes((l) => l.map((x, k) => (k === i ? { ...x, ...morceau(x) } : x)));
  const [erreurPhotoProbleme, setErreurPhotoProbleme] = useState("");
  const [datePrevue, setDatePrevue] = useState(() => valeurDateHeureLocale(new Date()));
  // Module Calendrier désactivé : le bon ne s'y inscrit pas (case cachée)
  const [ajouterAuCalendrier, setAjouterAuCalendrier] = useState(calendrierActif);
  const [dureeMinutes, setDureeMinutes] = useState("60");
  const [horsDisponibilite, setHorsDisponibilite] = useState(false);
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);

  async function choisirClient(c) {
    // Profil avertirBonNonFacture : le client (ou un dossier semblable) a
    // déjà un bon pas encore facturé — continuer seulement si on le confirme
    let bons = [];
    if (CLIENT.avertirBonNonFacture && !comptoir) {
      const res = await fetch(`/api/clients/${c.id}/bons-non-factures`).catch(() => null);
      bons = res?.ok ? await res.json() : [];
      if (bons.length && !window.confirm(`${messageBonsNonFactures(c.nom, bons, c.id)}\n\n${QUESTION_BON_NON_FACTURE}`)) return;
    }
    c = { ...c, bons };
    setClientSelectionne(c);
    setNouveau(CLIENT_VIDE);
    // Véhicule obligatoire : le premier du dossier est présélectionné
    const parDefaut = c.vehicules.length === 1 || (CLIENT.vehiculeObligatoire && c.vehicules.length) ? c.vehicules[0].id : c.vehicules.length ? "" : "nouveau";
    setChoixVehicule(parDefaut);
    setVehicule(VEHICULE_VIDE);
  }

  // Venu de l'accueil des Clients : le client est déjà choisi
  const dejaChoisi = useRef(false);
  useEffect(() => {
    const c = !dejaChoisi.current && clientInitial && clientsExistants.find((x) => x.id === clientInitial);
    dejaChoisi.current = true;
    if (c) choisirClient(c);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function changerClientPourNouveau() {
    setClientSelectionne(null);
    setClientPassage(false);
    setNouveau(CLIENT_VIDE);
    setChoixVehicule("nouveau");
    setVehicule(VEHICULE_VIDE);
  }

  async function ajouterPhotos(index, fichiers) {
    setErreurPhotoProbleme("");
    try {
      const images = await Promise.all([...fichiers].map((f) => compresserImage(f, 800, 0.5)));
      changerLigne(index, (l) => ({ photos: [...l.photos, ...images] }));
    } catch (e) {
      setErreurPhotoProbleme("Impossible de traiter cette photo : " + e.message);
    }
  }

  const travaux = lignes.map((l) => l.texte.trim()).filter(Boolean);

  async function creer(e, forcer = false, confirmerDoublon = false, confirmerBonNonFacture = false) {
    e?.preventDefault();
    setErreur("");
    setHorsDisponibilite(false);

    const lignesValides = travaux;
    if (lignesValides.length === 0 && !comptoir) {
      setErreur("Ajoute au moins une ligne de problème.");
      return;
    }
    if (!comptoir && CLIENT.vehiculeObligatoire && choixVehicule === "nouveau" && !Object.values(vehicule).some((v) => String(v || "").trim())) {
      setErreur("Indique au moins une information sur le véhicule (marque, année, NIV, plaque…), ou choisis-en un du dossier du client.");
      return;
    }
    if (!clientSelectionne && !clientPassage && !nouveau.nom.trim()) {
      setErreur("Indique le nom du client, ou choisis-en un existant.");
      return;
    }

    setEnCours(true);
    const res = await fetch("/api/bons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId: clientSelectionne?.id,
        clientNom: nouveau.nom, clientTelephone: nouveau.telephone, clientAdresse: nouveau.adresse, clientVille: nouveau.ville, clientProvince: nouveau.province, clientCodePostal: nouveau.codePostal,
        clientGarantieProlongee: nouveau.garantieProlongee.trim(),
        clientCourriel: clientPassage && !clientSelectionne ? "" : nouveau.courriel.trim(),
        problemes: comptoir ? [] : lignesValides,
        comptoir, clientPassage: comptoir && !clientSelectionne && clientPassage,
        datePrevue, ajouterAuCalendrier, dureeMinutes, forcer, confirmerDoublon,
        vehiculeId: choixVehicule !== "nouveau" ? choixVehicule || null : null,
        vehicule: choixVehicule === "nouveau" ? vehicule : null,
        // Déjà averti en choisissant le client : le serveur ne redemande que
        // pour un bon apparu depuis
        confirmerBonNonFacture: confirmerBonNonFacture || !!clientSelectionne?.bons?.length,
      }),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      // Client semblable déjà au dossier : créer quand même si c'est bien
      // une autre personne (homonyme)
      if (data.doublonPossible && window.confirm(`${data.erreur}\n\nCréer quand même un nouveau client ?`)) {
        return creer(e, forcer, true, confirmerBonNonFacture);
      }
      // Le client a déjà un bon non facturé : continuer ou non
      if (data.bonNonFacture) {
        if (window.confirm(`${data.erreur}\n\n${QUESTION_BON_NON_FACTURE}`)) return creer(e, forcer, confirmerDoublon, true);
        setErreur("Création annulée — ce client a déjà un bon non facturé.");
        return;
      }
      setErreur(data.erreur || "Erreur lors de la création.");
      setHorsDisponibilite(!!data.horsDisponibilite);
      return;
    }
    const { id, problemeIds = [] } = await res.json();
    // Les lignes vides ne deviennent pas des tâches : les photos suivent les lignes remplies
    const photosParTache = lignes
      .filter((l) => l.texte.trim())
      .map((l, k) => ({ problemeId: problemeIds[k], photos: l.photos }));
    // Une photo refusée n'empêche pas d'ouvrir le bon : elle s'y reprend
    setEnCours(true);
    for (const [position, dataUrl] of Object.entries(photosArrivee)) {
      await fetch(`/api/bons/${id}/photos-arrivee`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ position, dataUrl }),
      }).catch(() => null);
    }
    for (const { problemeId, photos } of photosParTache) {
      if (!problemeId) continue;
      for (const dataUrl of photos) {
        await fetch(`/api/bons/${id}/photos`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ problemeId, dataUrl }),
        }).catch(() => null);
      }
    }
    router.push(`/bons/${id}`);
  }

  const duDossier = clientSelectionne?.vehicules.find((v) => v.id === choixVehicule) || null;
  const vehiculeBon = duDossier || (choixVehicule === "nouveau" ? vehicule : null);
  const libelle = vehiculeBon && libelleVehicule(vehiculeBon);
  const jour = jourPrevu(new Date(`${datePrevue.slice(0, 10)}T17:00:00Z`));
  const bon = {
    client: clientSelectionne?.nom || (clientPassage ? "Client de passage" : nouveau.nom.trim()), telephone: clientSelectionne ? clientSelectionne.telephone : nouveau.telephone,
    vehicule: vehiculeBon, libelle: libelle || (choixVehicule === "" ? "Véhicule non précisé" : ""), travaux,
  };

  return (
    <div className="conteneur-page-large nbon">
      <BandeauNouveauBon bon={{ client: bon.client, vehicule: bon.libelle, travaux, prevu: jour }} cartes={cartes} comptoir={comptoir} formulaire={FORMULAIRE} enCours={enCours}
        onRetour={() => (window.history.length > 1 ? router.back() : router.push("/secretaire"))} />
      <form id={FORMULAIRE} onSubmit={creer} className="nbon-grille">
        <div>
          <Etape icone="personne" titre="Client" className="au-dessus">
            <ClientDuBon clients={clientsExistants} choisi={clientSelectionne} passage={clientPassage} comptoir={comptoir} nouveau={nouveau} changer={changerNouveau}
              onChoisir={choisirClient} onPassage={() => setClientPassage(true)} onChanger={changerClientPourNouveau} />
          </Etape>
          {!comptoir && (
            <Etape icone="vehicule" titre="Véhicule" aide={clientSelectionne?.vehicules.length > 1 ? `${clientSelectionne.vehicules.length} à son dossier` : ""}>
              <ChoixVehiculeClient
                key={clientSelectionne?.id || "nouveau-client"}
                vehicules={clientSelectionne?.vehicules || []}
                choix={choixVehicule} onChoix={setChoixVehicule}
                vehicule={vehicule} onVehicule={setVehicule}
                onVehiculeModifie={(data) => setClientSelectionne((c) => ({ ...c, vehicules: c.vehicules.map((v) => (v.id === data.id ? data : v)) }))}
                permettreNonPrecise={!CLIENT.vehiculeObligatoire}
              />
            </Etape>
          )}
          {/* Facture comptoir : pas de lignes à entrer ici — la fiche s'ouvre
              directement sur les pièces (ligne « Vente au comptoir » créée d'office) */}
          {!comptoir && (
            <Etape icone="outils" titre="Travaux" aide="Chaque ligne devient une tâche">
              <TravauxDuBon lignes={lignes} avecPhotos={CLIENT.photosTachesCreation} onTexte={(i, texte) => changerLigne(i, () => ({ texte }))}
                onAjouter={(i) => setLignes((l) => [...l.slice(0, i + 1), { cle: prochaine.current++, texte: "", photos: [] }, ...l.slice(i + 1)])}
                onRetirer={(i) => setLignes((l) => l.filter((_, k) => k !== i))} onPhotos={ajouterPhotos} onRetirerPhoto={(i, k) => changerLigne(i, (l) => ({ photos: l.photos.filter((_, j) => j !== k) }))} />
              {erreurPhotoProbleme && <p className="bon-erreur">{erreurPhotoProbleme}</p>}
            </Etape>
          )}
          {CLIENT.photosArrivee && !comptoir && (
            <Etape icone="camera" titre="Photos à l'arrivée" aide="Gardées au bon, jamais imprimées">
              <PrisePhotosArrivee valeurs={photosArrivee} onChange={setPhotosArrivee} />
            </Etape>
          )}
        </div>
        <ApercuNouveauBon bon={bon} comptoir={comptoir} date={datePrevue} onDate={setDatePrevue} erreur={erreur} enCours={enCours} forcer={horsDisponibilite ? () => creer(null, true) : null}
          calendrier={calendrierActif && { inscrire: ajouterAuCalendrier, onInscrire: setAjouterAuCalendrier, duree: dureeMinutes, onDuree: setDureeMinutes }} />
      </form>
    </div>
  );
}
