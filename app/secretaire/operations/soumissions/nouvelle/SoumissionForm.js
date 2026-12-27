"use client";

// Une soumission, nouvelle ou à modifier, sur le modèle du nouveau bon : le
// client, son véhicule et les travaux estimés (TravauxEstimes.js) ; à côté, le
// total qui se calcule à mesure et le bouton (ApercuEstime.js). En tête, les
// papiers à signer des Soumissions, celle-ci sur le premier.

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { VEHICULE_VIDE } from "../../../../components/ChampsVehicule";
import ChoixVehiculeClient from "../../../../components/ChoixVehiculeClient";
import { libelleVehicule, valeursFormulaireVehicule } from "@/lib/vehicules";
import { PROVINCE_DEFAUT } from "@/lib/adresse";
import { numeroCourt } from "@/lib/bonsVisuel";
import { CLIENT } from "@/lib/client";
import { argent } from "@/lib/format";
import { montantLigne } from "@/lib/quantites";
import { ETATS_SOUMISSION, phraseNouvelleSoumission } from "@/lib/soumissionsVisuel";
import BandeauPhoto from "../../../../components/BandeauPhoto";
import { Icone } from "../../../../components/StyleSection";
import ClientDuBon, { CLIENT_VIDE } from "../../../nouveau/ClientDuBon";
import Etape from "../../../nouveau/Etape";
import { papierSoumission } from "../papierSoumission";
import ApercuEstime from "./ApercuEstime";
import TravauxEstimes, { PiecesEstimees, ligneDuFormulaire, nouvelleTache, qteNombre } from "./TravauxEstimes";

// Profil piecesEnHautDuBon : comme sur le bon, une seule section « Pièces »
// en haut, avant les tâches. Les pièces restent enregistrées sur une tâche
// (la première), comme celles du bon.
const PIECES_EN_HAUT = CLIENT.piecesEnHautDuBon;
const PAGE = "/secretaire/operations/soumissions";
const FORMULAIRE = "soumission-formulaire";
const SANS = ["courriel", "garantieProlongee"]; // une soumission ne les garde pas

// cartes : soumissionsOuvertes, pour les autres papiers du bandeau ; depart :
// une nouvelle soumission commencée ailleurs, { client, vehiculeId, travail }
export default function SoumissionForm({ clientsExistants, inventaire = [], tauxHoraireClient, tpsTaux, tvqTaux, tpsNumero = "", tvqNumero = "", soumissionExistante, vientDEtreCreee, depart = null, cartes = [], rentabilite = false, coutHoraireMecanicien = 0 }) {
  const router = useRouter();
  const clientDejaLie = soumissionExistante?.client
    ? clientsExistants.find((c) => c.id === soumissionExistante.client.id) || soumissionExistante.client
    : depart?.client || null;

  const [clientSelectionne, setClientSelectionne] = useState(clientDejaLie);
  // Nom du client sur cette soumission seulement (corrigé au besoin) — le
  // dossier, le véhicule et le reste ne changent pas
  const [nomSurSoumission, setNomSurSoumission] = useState(clientDejaLie ? (soumissionExistante?.clientNom || clientDejaLie.nom) : "");
  // Nouveau client : adresse complète, comme sur un bon (versée à son dossier
  // si la soumission devient un bon)
  const [nouveau, setNouveau] = useState({
    ...CLIENT_VIDE, nom: clientDejaLie ? "" : soumissionExistante?.clientNom || "", telephone: soumissionExistante?.clientTelephone || "", adresse: soumissionExistante?.clientAdresse || "", ville: soumissionExistante?.clientVille || "",
    province: soumissionExistante?.clientProvince || PROVINCE_DEFAUT, codePostal: soumissionExistante?.clientCodePostal || "",
  });
  // Véhicule, comme sur un bon : un véhicule du dossier du client (son id),
  // "nouveau" (formulaire, versé au dossier si la soumission devient un bon)
  // ou "" (non précisé)
  const [choixVehicule, setChoixVehicule] = useState(() => {
    if (!soumissionExistante) {
      const siens = clientDejaLie?.vehicules || [];
      return siens.length === 1 ? siens[0].id : siens.length ? siens.find((v) => v.id === depart?.vehiculeId)?.id || "" : "nouveau";
    }
    if (soumissionExistante.vehiculeId && clientDejaLie?.vehicules?.some((v) => v.id === soumissionExistante.vehiculeId)) return soumissionExistante.vehiculeId;
    return soumissionExistante.vehiculeDetails || !clientDejaLie?.vehicules?.length ? "nouveau" : "";
  });
  const [vehicule, setVehicule] = useState(() =>
    soumissionExistante?.vehiculeDetails ? valeursFormulaireVehicule(soumissionExistante.vehiculeDetails) : VEHICULE_VIDE);
  const [taches, setTaches] = useState(
    soumissionExistante
      ? soumissionExistante.taches.map((t) => ({
          id: t.id,
          description: t.description,
          tempsEstime: String(t.tempsEstime),
          pieces: t.pieces.map(ligneDuFormulaire),
        }))
      : [{ ...nouvelleTache(), description: depart?.travail || "" }]
  );
  // Pièces de la section du haut (PIECES_EN_HAUT) : toutes celles de la soumission
  const [piecesHaut, setPiecesHaut] = useState(() =>
    (soumissionExistante?.taches || []).flatMap((t) => t.pieces.map(ligneDuFormulaire)));
  const [erreur, setErreur] = useState("");
  const [confirmation, setConfirmation] = useState(vientDEtreCreee ? "Soumission créée." : "");
  const [enCours, setEnCours] = useState(false);

  function corrigerNom(nouveau) {
    if (nouveau !== nomSurSoumission) {
      const message = nouveau !== clientSelectionne.nom
        ? `Êtes-vous certain de changer le nom du client pour « ${nouveau} » ?\n\nSeulement sur cette soumission (et sa facture) : le dossier du client (${clientSelectionne.nom}), le véhicule et le reste ne changent pas.`
        : `Êtes-vous certain de remettre le nom du dossier (« ${clientSelectionne.nom} ») ?`;
      if (!window.confirm(message)) return;
      setNomSurSoumission(nouveau);
    }
  }

  function prendreClient(c) {
    setClientSelectionne(c);
    setNomSurSoumission(c?.nom || "");
    setNouveau({ ...CLIENT_VIDE, telephone: c?.telephone || "" });
    const vehicules = c?.vehicules || [];
    setChoixVehicule(vehicules.length === 1 ? vehicules[0].id : vehicules.length ? "" : "nouveau");
    setVehicule(VEHICULE_VIDE);
  }

  const totalTemps = taches.reduce((s, t) => s + (Number(t.tempsEstime) || 0), 0);
  // Marque du véhicule (barème de temps : le même travail sur cette marque)
  const marqueVehicule = choixVehicule === "nouveau"
    ? vehicule?.marque || ""
    : (clientSelectionne?.vehicules || []).find((v) => v.id === choixVehicule)?.marque || "";
  const totalMainOeuvre = totalTemps * tauxHoraireClient;
  const montantPieces = (liste) => liste.reduce((s, p) => s + montantLigne(qteNombre(p.qte), Number(p.prixEstime) || 0), 0);
  const totalPieces = PIECES_EN_HAUT ? montantPieces(piecesHaut) : taches.reduce((s, t) => s + montantPieces(t.pieces), 0);
  const totalEstime = totalMainOeuvre + totalPieces;
  // Taxes comme sur une facture
  const tpsMontant = totalEstime * (tpsTaux / 100);
  const tvqMontant = totalEstime * (tvqTaux / 100);
  const totalAvecTaxes = totalEstime + tpsMontant + tvqMontant;

  // Rentabilité de la soumission (profil rentabiliteBonEtSoumission, gérant) : coûtant des pièces de
  // l'inventaire (une pièce estimée en texte libre n'a pas de coûtant) et
  // heures estimées × coûtant horaire des mécaniciens
  const piecesSoumission = PIECES_EN_HAUT ? piecesHaut : taches.flatMap((t) => t.pieces);
  const coutantPiece = (p) => (p.pieceId ? inventaire.find((x) => x.id === p.pieceId)?.coutant : null);
  const coutPieces = piecesSoumission.reduce((s, p) => s + qteNombre(p.qte) * (coutantPiece(p) || 0), 0);
  const piecesSansCoutant = piecesSoumission.filter((p) => coutantPiece(p) == null && (Number(p.prixEstime) || 0) * qteNombre(p.qte) > 0).length;

  async function creer(e) {
    e.preventDefault();
    setErreur("");
    setConfirmation("");

    const tachesValides = taches.filter((t) => t.description.trim());
    const nomFinal = clientSelectionne ? (nomSurSoumission.trim() || clientSelectionne.nom) : nouveau.nom;
    if (!nomFinal.trim() || tachesValides.length === 0) {
      setErreur("Indique le nom du client et au moins une tâche.");
      return;
    }

    setEnCours(true);
    const url = soumissionExistante ? `/api/soumissions/${soumissionExistante.id}` : "/api/soumissions";
    const method = soumissionExistante ? "PUT" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId: clientSelectionne?.id,
        clientNom: nomFinal, clientTelephone: nouveau.telephone,
        clientAdresse: nouveau.adresse, clientVille: nouveau.ville, clientProvince: nouveau.province, clientCodePostal: nouveau.codePostal,
        vehiculeId: choixVehicule !== "nouveau" ? choixVehicule || null : null,
        vehicule: choixVehicule === "nouveau" ? vehicule : null,
        taches: tachesValides.map((t, i) => ({
          description: t.description,
          tempsEstime: t.tempsEstime,
          // Pièces du haut : rattachées à la première tâche, comme sur le bon
          pieces: (PIECES_EN_HAUT ? (i === 0 ? piecesHaut : []) : t.pieces)
            .filter((p) => p.nom.trim()).map((p) => ({ nom: p.nom, prixEstime: p.prixEstime, qte: p.qte, pieceId: p.pieceId || null })),
        })),
      }),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreur(data.erreur || "Erreur lors de l'enregistrement.");
      return;
    }
    // On reste sur la soumission (l'impression se fait avec son bouton)
    if (soumissionExistante) {
      setConfirmation("Modifications enregistrées.");
      router.refresh();
    } else {
      router.replace(`/secretaire/operations/soumissions/${(await res.json()).id}/modifier?creee=1`);
    }
  }

  const vehiculeEstime = clientSelectionne?.vehicules?.find((v) => v.id === choixVehicule) || (choixVehicule === "nouveau" ? vehicule : null);
  const libelle = (vehiculeEstime && libelleVehicule(vehiculeEstime)) || "";
  const client = clientSelectionne ? nomSurSoumission || clientSelectionne.nom : nouveau.nom.trim();
  const ecrites = taches.filter((t) => t.description.trim());
  const etat = ETATS_SOUMISSION.A_ENVOYER;
  const celle = {
    id: "celle", href: `#${FORMULAIRE}`, entete: "Soumission", numero: soumissionExistante ? numeroCourt(soumissionExistante.numero) : "", nom: client || "Client à choisir", detail: libelle || "Véhicule à choisir",
    montant: argent(totalAvecTaxes), tampon: soumissionExistante ? "Ouverte" : "Nouvelle", couleur: etat.couleur, texte: "La soumission que tu remplis",
  };
  const autres = cartes.filter((c) => c.etat !== "REFUSEE" && c.id !== soumissionExistante?.id).slice(0, 2).map(papierSoumission);
  const phrase = phraseNouvelleSoumission({ client, taches: ecrites.length, total: totalAvecTaxes, existante: !!soumissionExistante });

  return (
    <div className="conteneur-page-large nbon">
      <BandeauPhoto decor="soumissions" titre={soumissionExistante ? `Soumission ${soumissionExistante.numero}` : "Nouvelle soumission"} phrase={confirmation ? `${confirmation} ${phrase}` : phrase}
        papiers={[celle, ...autres]} papiersEtroit={[celle, ...autres.slice(0, 1)]} ecrans={{ ecran: <><span>{ecrites.length > 1 ? `${ecrites.length} tâches` : "Temps"}</span><b>{String(totalTemps).replace(".", ",")} h</b></> }}>
        <div className="rangee">
          <button type="submit" form={FORMULAIRE} className="bouton-bandeau creer" disabled={enCours}><Icone nom="crochet" taille={18} />{enCours ? "Enregistrement…" : soumissionExistante ? "Enregistrer" : "Créer la soumission"}</button>
          {soumissionExistante && <Link className="bouton-bandeau second" href={`${PAGE}/${soumissionExistante.id}/imprimer`} target="_blank"><Icone nom="imprimante" taille={17} />Imprimer</Link>}
          <Link className="bouton-bandeau second" href={`${PAGE}${soumissionExistante ? `?voir=${soumissionExistante.id}` : ""}`}><Icone nom="chevronGauche" taille={18} />Retour</Link>
        </div>
      </BandeauPhoto>
      <form id={FORMULAIRE} onSubmit={creer} className="nbon-grille">
        <div>
          <Etape icone="personne" titre="Client" className="au-dessus">
            <ClientDuBon clients={clientsExistants} choisi={clientSelectionne} nouveau={nouveau} changer={(morceau) => setNouveau((n) => ({ ...n, ...morceau }))} sans={SANS} completer={false}
              nomAffiche={nomSurSoumission} onNom={corrigerNom} onChoisir={prendreClient} onChanger={() => prendreClient(null)} />
          </Etape>
          <Etape icone="vehicule" titre="Véhicule" aide={clientSelectionne?.vehicules?.length > 1 ? `${clientSelectionne.vehicules.length} à son dossier` : ""}>
            <ChoixVehiculeClient
              key={clientSelectionne?.id || "nouveau-client"}
              vehicules={clientSelectionne?.vehicules || []}
              choix={choixVehicule} onChoix={setChoixVehicule}
              vehicule={vehicule} onVehicule={setVehicule}
              onVehiculeModifie={(data) => setClientSelectionne((c) => ({ ...c, vehicules: c.vehicules.map((v) => (v.id === data.id ? data : v)) }))}
              libelleNouveau="Autre véhicule, ajouté à son dossier si la soumission est acceptée"
            />
          </Etape>
          {PIECES_EN_HAUT && (
            <Etape icone="boite" titre="Pièces" aide={totalPieces > 0 ? argent(totalPieces) : ""} className="avec-choix"><PiecesEstimees pieces={piecesHaut} inventaire={inventaire} onListe={setPiecesHaut} /></Etape>
          )}
          <Etape icone="outils" titre="Travaux estimés" aide={`${argent(tauxHoraireClient)} l'heure`} className={PIECES_EN_HAUT ? "" : "avec-choix"}>
            <TravauxEstimes taches={taches} onTaches={setTaches} avecPieces={!PIECES_EN_HAUT} inventaire={inventaire} taux={tauxHoraireClient} marque={marqueVehicule} />
          </Etape>
        </div>
        <ApercuEstime
          soumission={soumissionExistante} client={client} telephone={nouveau.telephone} vehicule={vehiculeEstime} libelle={libelle || (choixVehicule === "" ? "Véhicule non précisé" : "Véhicule à préciser")} taches={ecrites}
          totaux={{ temps: totalTemps, taux: tauxHoraireClient, mainOeuvre: totalMainOeuvre, pieces: totalPieces, avantTaxes: totalEstime, tps: tpsMontant, tvq: tvqMontant, total: totalAvecTaxes }}
          taxes={{ tps: tpsTaux, tvq: tvqTaux, tpsNumero, tvqNumero }} rentabilite={rentabilite && totalEstime > 0 && { coutPieces, coutHoraire: coutHoraireMecanicien, sansCoutant: piecesSansCoutant }}
          erreur={erreur} confirmation={confirmation} enCours={enCours} />
      </form>
    </div>
  );
}
