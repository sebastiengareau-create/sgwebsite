"use client";

import { useRef, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import Link from "next/link";
import SectionDepots from "../components/SectionDepots";
import FormulaireEncaissement from "../components/FormulaireEncaissement";
import ReglementRetour from "../components/ReglementRetour";
import SelecteurDatePrevue from "../components/SelecteurDatePrevue";
import { bonEstAVenir, cleJourQuebec, libelleJour, heureQuebec, dateCourteQuebec, valeurDateHeureLocale } from "@/lib/regroupementDates";
import { libelleVehicule, texteKilometrage } from "@/lib/vehicules";
import BoutonTexto from "../components/BoutonTexto";
import { MESSAGES_TEXTO, numeroTexto } from "@/lib/textos";
import FichiersRendezVous from "../components/FichiersRendezVous";
import RecherchePieces from "../components/RecherchePieces";
import { PhotosArriveeBon } from "../components/PhotosArrivee";
import { useChoixPhoto } from "../components/ChoixPhoto";
import { CLIENT } from "@/lib/client";
import { LIBELLE_MATERIEL_ATELIER, TAUX_MATERIEL_ATELIER, montantMaterielAtelier } from "@/lib/materielAtelier";
import { montantEscompte, libelleEscompte } from "@/lib/escompte";
import { heuresFacturablesTache, tacheAuForfait, libelleContenuKit } from "@/lib/kits";
import TableauRentabilite from "@/app/components/TableauRentabilite";
import { separerPiecesSoumission, totauxLignesFixes, coutLignesPieces, estLigneService, estLigneMainOeuvreFixe, coutLigneMainOeuvre } from "@/lib/piecesSoumission";
import { deplacerTache as deplacerDansListe } from "@/lib/ordreTaches";
import { heuresLisibles, fourchetteLisible } from "@/lib/baremeTemps";
import { nomClientBon } from "@/lib/nomClient";
import { ResultatPourBon } from "../components/ResultatsRecherchePieces";
import PiecesACommander from "./PiecesACommander";
import { STATUTS_COMMANDE } from "@/lib/commandesFournisseurs";
import PiecesHorsInventaire from "./PiecesHorsInventaire";
import LignesService from "./LignesService";
import CarteInspection from "./CarteInspection";
import CartePneus from "./CartePneus";
import LienPaiementFacture from "./LienPaiementFacture";
import BanderoleBo, { piecesBo } from "../components/BanderoleBo";
import ScannerCodeBarres from "../components/ScannerCodeBarres";
import { trouverPieceParScan, pieceCorrespond, preparerRecherchePieces } from "@/lib/codesBarres";
import { LABEL_MODE_PAIEMENT } from "@/lib/modesPaiement";
import { adresseComplete } from "@/lib/adresse";
import { compresserImage } from "@/lib/images";
import { correspondRecherche } from "@/lib/recherche";
import BoutonEnvoiCourriel from "@/app/components/BoutonEnvoiCourriel";
import { argent } from "@/lib/format";
import { formaterQte, qteOuMinimum, attributsChampQte, arrondirQte, montantLigne } from "@/lib/quantites";
import { Icone, TEINTES, Pastille, TitreGroupe } from "../components/StyleSection";
import { SceneBon, EtapesBon, ChiffresBon } from "./ScenesBon";

// Même numéro que COMPTE_MAIN_OEUVRE de lib/comptabilite.js (non importable
// ici : ce module charge Prisma) — affiché devant le poste « Main-d'œuvre ».
const COMPTE_MAIN_OEUVRE = "4000";

const STATUTS = {
  EN_ATTENTE: { label: "En attente", color: "#C9A227" },
  EN_COURS: { label: "En cours", color: "#4F82C0" },
  TERMINE: { label: "Facturé", color: "#6FA96B" },
};

function dureeHeures(debutISO, finISO) {
  return (new Date(finISO) - new Date(debutISO)) / 3600000;
}
function versInputLocal(dateVal) {
  if (!dateVal) return "";
  const d = new Date(dateVal);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function fmtHeures(h) {
  // Arrondi à la minute d'abord : 1,9999 h donne 2h00, pas 1h60
  const totalMinutes = Math.round(h * 60);
  return `${Math.floor(totalMinutes / 60)}h${String(totalMinutes % 60).padStart(2, "0")}`;
}
function tempsEcoule(debutISO) {
  const s = Math.floor((Date.now() - new Date(debutISO).getTime()) / 1000);
  const h = String(Math.floor(s / 3600)).padStart(2, "0");
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const sec = String(s % 60).padStart(2, "0");
  return `${h}:${m}:${sec}`;
}

export default function BonDetailClient({ nomEntreprise = "", bon, inventaire, employes, postesRevenu, comptesTresorerie, tauxHoraireClient, coutHoraireMecanicien, tpsTaux, tvqTaux, tpsNumero = "", tvqNumero = "", sitesPieces, fournisseurs, peutCommander, peutModifier, peutEnvoyer, peutPoinconner, estGerant, peutArreterChrono = false, moi, clientsChoix = [], creditClient = 0, moduleInspection = false, grillesInspection = [], aRevoirInspection = [], pneus = null, paiementEnLigne = false, visuel = null }) {
  const router = useRouter();
  useEffect(() => preparerRecherchePieces(inventaire), [inventaire]);
  // Fenêtre « Rechercher des pièces » : null (fermée) ou la pièce de départ
  const [rechercheWeb, setRechercheWeb] = useState(null);
  // Il faut au moins le NIV, ou la marque et le modèle, pour chercher
  // Facture comptoir (lib/comptoir.js) : sans véhicule ni poinçon — ses
  // services et sa main-d'œuvre sont des lignes à prix fixe
  const comptoir = !!bon.comptoir;
  // Pièces de l'inventaire dans une section en haut (profil
  // piecesEnHautDuBon) — toujours sur une facture comptoir, pour y arriver
  // directement plutôt que dans la carte de sa ligne
  const piecesEnHaut = CLIENT.piecesEnHautDuBon || comptoir;
  const vehiculeRecherchable = !!bon.vehicule && !!(bon.vehicule.niv || (bon.vehicule.marque && bon.vehicule.modele));
  const [nouveauProbleme, setNouveauProbleme] = useState("");
  const [enCours, setEnCours] = useState(false);
  // Ordre des tâches refait à la main (▲ ▼) : montré tout de suite, puis
  // enregistré (PUT …/problemes) un déplacement à la fois, dans l'ordre des
  // clics ; la page relue remplace cet ordre local
  const [ordreLocal, setOrdreLocal] = useState(null);
  const [erreurOrdre, setErreurOrdre] = useState("");
  const fileOrdre = useRef(Promise.resolve());
  const ordresEnAttente = useRef(0);
  useEffect(() => setOrdreLocal(null), [bon.problemes]);

  // Un bon facturé est figé — plus rien n'est modifiable dessus (tâches,
  // pièces, temps, photos, poste). Seul "Annuler la facture" le débloque.
  const factureExiste = !!bon.facture;
  // Chronos en marche sur le bon, et qui y travaille (en-tête illustré, étapes)
  const chronosEnMarche = bon.problemes.flatMap((pr) => (pr.entreesTemps || []).filter((t) => !t.fin));
  const chronoActif = chronosEnMarche.length > 0;
  const nomsAuTravail = [...new Set(chronosEnMarche.map((t) => t.employe?.nom).filter(Boolean))];
  // Pièces d'une soumission facturée (lignes fixes) : section à part, au début
  const { pieces: piecesSoumission, taches: tachesDuBon } = separerPiecesSoumission(bon.problemes);
  const tachesAffichees = ordreLocal
    ? ordreLocal.map((id) => tachesDuBon.find((pr) => pr.id === id)).filter(Boolean)
    : tachesDuBon;
  const piecesDesTaches = tachesAffichees.flatMap((pr) => pr.pieces);
  // Facture comptoir : services et main-d'œuvre à prix fixe dans leur
  // section (LignesService) ; les pièces de l'inventaire vont sur sa ligne
  // « Vente au comptoir » (la première au poste Main-d'œuvre par défaut),
  // dont la carte n'est montrée que si elle porte du temps ou une note —
  // comme toute autre ligne restée à ce poste
  const lignesService = comptoir ? tachesAffichees.filter(estLigneService) : [];
  const ligneDesPieces = (comptoir && tachesAffichees.find((pr) => !estLigneService(pr))) || tachesAffichees[0];
  const cartesTaches = comptoir
    ? tachesAffichees.filter((pr) => !estLigneService(pr) && (pr.id !== ligneDesPieces?.id || pr.entreesTemps.length > 0 || pr.notes))
    : tachesAffichees;
  // Pièce commandée pas encore reçue : le bon ne se facture pas avant
  const aDesPiecesBo = piecesBo(bon).length > 0;
  // Bon interne sur un véhicule à vendre : sa facture (sans taxes) est payée
  // d'office en augmentant le coûtant du véhicule
  const payeeParCoutant = bon.facture?.modePaiement === "COUTANT_VEHICULE";

  // Taux par défaut des Paramètres, sauf si ce bon précis a un taux ajusté
  const tauxHoraireEffectif = bon.tauxHoraireOverride ?? tauxHoraireClient;
  const [tauxHoraireInput, setTauxHoraireInput] = useState(String(bon.tauxHoraireOverride ?? tauxHoraireClient));
  const [erreurTauxHoraire, setErreurTauxHoraire] = useState("");
  const [afficherTauxHoraire, setAfficherTauxHoraire] = useState(false);

  async function sauvegarderTauxHoraire() {
    setErreurTauxHoraire("");
    setEnCours(true);
    const res = await fetch(`/api/bons/${bon.id}/taux-horaire`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taux: tauxHoraireInput.replace(",", ".") }),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreurTauxHoraire(data.erreur || "Erreur lors de la sauvegarde.");
      return;
    }
    setAfficherTauxHoraire(false);
    router.refresh();
  }

  async function reinitialiserTauxHoraire() {
    setErreurTauxHoraire("");
    setEnCours(true);
    const res = await fetch(`/api/bons/${bon.id}/taux-horaire`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taux: null }),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreurTauxHoraire(data.erreur || "Erreur lors de la sauvegarde.");
      return;
    }
    setTauxHoraireInput(String(tauxHoraireClient));
    setAfficherTauxHoraire(false);
    router.refresh();
  }

  async function supprimerBon() {
    if (!window.confirm(`Supprimer définitivement le bon #${bon.numero} ? Les pièces utilisées seront remises en stock. Cette action est irréversible.`)) return;
    setEnCours(true);
    const res = await fetch(`/api/bons/${bon.id}`, { method: "DELETE" });
    setEnCours(false);
    if (res.ok) {
      router.push("/secretaire");
      router.refresh();
      return;
    }
    const data = await res.json().catch(() => ({}));
    window.alert(data.erreur || "Erreur lors de la suppression.");
  }

  const [erreurFacture, setErreurFacture] = useState("");
  const [avertissementFacture, setAvertissementFacture] = useState("");
  const [afficherPaiementFacture, setAfficherPaiementFacture] = useState(false);
  const [envoiCourrielEnCours, setEnvoiCourrielEnCours] = useState(false);
  const [messageCourriel, setMessageCourriel] = useState(null);
  const [demanderCourriel, setDemanderCourriel] = useState(false);
  const [courrielManuel, setCourrielManuel] = useState("");

  async function envoyerCourriel(courrielChoisi) {
    setEnvoiCourrielEnCours(true);
    setMessageCourriel(null);
    const res = await fetch(`/api/bons/${bon.id}/envoyer-facture`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ courrielManuel: courrielChoisi || undefined }),
    });
    const data = await res.json();
    setEnvoiCourrielEnCours(false);
    if (!res.ok) {
      setMessageCourriel({ type: "erreur", texte: data.erreur || "Erreur lors de l'envoi." });
      return;
    }
    setMessageCourriel({ type: "succes", texte: `Facture envoyée à ${data.destinataire} ✓` });
    setDemanderCourriel(false);
    setCourrielManuel("");
  }

  function declencherEnvoiCourriel() {
    setMessageCourriel(null);
    if (bon.client.courriel) {
      envoyerCourriel();
    } else {
      setDemanderCourriel(true);
    }
  }

  async function creerFacture() {
    if (!window.confirm("Émettre la facture officielle pour ce bon ? Le bon ne sera plus modifiable ensuite (tu pourras toujours annuler la facture pour le débloquer).")) return;
    setErreurFacture("");
    setAvertissementFacture("");
    setEnCours(true);
    const res = await fetch(`/api/bons/${bon.id}/facturer`, { method: "POST" });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreurFacture(data.erreur || "Erreur lors de la facturation.");
      return;
    }
    const data = await res.json().catch(() => ({}));
    if (data.avertissementComptable) {
      setAvertissementFacture(`Facture émise, mais aucune écriture comptable créée : ${data.avertissementComptable}.`);
    }
    router.refresh();
  }

  // Paiements reçus sur la facture (voir lib/paiementsFactures.js)
  const paiementsFacture = bon.facture?.paiements || [];
  const soldeFacture = bon.facture?.statut === "IMPAYEE" ? Math.max(0, bon.facture.totalAvecTaxes - bon.facture.montantPaye) : 0;
  // Facture négative (retour de pièce, lib/retours.js) : à remettre au client
  const aRemettre = bon.facture?.statut === "IMPAYEE" && bon.facture.totalAvecTaxes < -0.005
    ? Math.round((bon.facture.montantPaye - bon.facture.totalAvecTaxes) * 100) / 100 : 0;
  function reglerRetour(corps) {
    return appelFacture(`/api/factures/${bon.facture.id}/regler-retour`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps),
    });
  }

  async function appelFacture(url, options) {
    setAvertissementFacture("");
    setEnCours(true);
    const res = await fetch(url, options);
    const data = await res.json().catch(() => ({}));
    setEnCours(false);
    if (!res.ok) return data.erreur || "Erreur.";
    if (data.avertissementComptable) {
      setAvertissementFacture(`Paiement enregistré, mais aucune écriture comptable créée : ${data.avertissementComptable}.`);
    }
    setAfficherPaiementFacture(false);
    router.refresh();
    return null;
  }

  function encaisserFacture(paiements) {
    return appelFacture(`/api/factures/${bon.facture.id}/paiements`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paiements, excedentEnCredit: true }),
    });
  }

  // Crédit client (lib/creditClient.js) : appliqué jusqu'au solde
  const creditApplicable = Math.min(creditClient, soldeFacture);
  function appliquerCreditFacture() {
    return appelFacture(`/api/factures/${bon.facture.id}/appliquer-credit`, { method: "POST" }).then((err) => { if (err) setAvertissementFacture(err); });
  }
  const tropPayes = bon.facture?.creditsTropPaye || [];
  async function retirerTropPaye(c) {
    if (!window.confirm(`Retirer le crédit de ${argent(c.montant)} gardé sur cette facture ? Son écriture comptable sera supprimée (excédent entré par erreur).`)) return;
    const err = await appelFacture(`/api/credits/${c.id}`, { method: "DELETE" });
    if (err) setAvertissementFacture(err);
  }

  async function marquerFactureImpayee() {
    if (!window.confirm("Remettre cette facture impayée ? Ses paiements et leurs écritures comptables seront retirés (les dépôts restent appliqués).")) return;
    const err = await appelFacture(`/api/factures/${bon.facture.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ statut: "IMPAYEE" }),
    });
    if (err) setAvertissementFacture(err);
  }

  async function retirerPaiementFacture(p) {
    const message = p.depot
      ? `Retirer le dépôt de ${argent(p.montant)} de la facture ? Le montant redeviendra dû ; le dépôt reste au bon, non appliqué (bouton « Appliquer à la facture »).`
      : p.montant < 0
      ? `Annuler ce règlement de ${argent((-p.montant))} (retour) ? ${p.modePaiement === "CREDIT_CLIENT" ? "Le crédit sera retiré au client" : "Son écriture comptable sera supprimée"} et le montant sera de nouveau à remettre.`
      : p.modePaiement === "CREDIT_CLIENT"
      ? `Retirer le crédit client de ${argent(p.montant)} de la facture ? Le montant redeviendra dû et retournera au crédit du client.`
      : `Retirer le paiement de ${argent(p.montant)} ? Son écriture comptable sera supprimée et le montant redeviendra dû.`;
    if (!window.confirm(message)) return;
    const err = await appelFacture(`/api/factures/${bon.facture.id}/paiements/${p.id}`, { method: "DELETE" });
    if (err) setAvertissementFacture(err);
  }

  // Dépôts du bon pas encore appliqués à la facture (retirés de la facture,
  // ou reçus quand elle était à 0) — lib/depots.js
  const depotsNonAppliques = (bon.depots || []).filter((d) => !d.paiementFacture);
  function appliquerDepotsFacture() {
    return appelFacture(`/api/factures/${bon.facture.id}/appliquer-depots`, { method: "POST" }).then((err) => { if (err) setAvertissementFacture(err); });
  }

  async function supprimerFacture() {
    if (!window.confirm("Annuler cette facture pour débloquer le bon ? Le bon redevient modifiable et repasse à « En cours ». La facture et ses écritures comptables sont retirées définitivement — si tu dois garder une trace du montant, imprime-la avant.")) return;
    setEnCours(true);
    const res = await fetch(`/api/factures/${bon.facture.id}`, { method: "DELETE" });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      window.alert(data.erreur || "Erreur lors de la suppression.");
      return;
    }
    router.refresh();
  }

  async function appel(url, options) {
    setEnCours(true);
    const res = await fetch(url, {
      method: options.method,
      headers: { "Content-Type": "application/json" },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    setEnCours(false);
    router.refresh();
    return res;
  }

  async function changerStatut(statut) {
    await appel(`/api/bons/${bon.id}`, { method: "PATCH", body: { statut } });
  }

  async function ajouterProbleme() {
    if (!nouveauProbleme.trim()) return;
    await appel(`/api/bons/${bon.id}/problemes`, { method: "POST", body: { description: nouveauProbleme.trim() } });
    setNouveauProbleme("");
  }

  // Inspection donnée à faire à l'atelier : une tâche à son nom, que le
  // mécanicien ouvre de l'horodateur (lib/inspections.js, creerInspection)
  const [erreurInspectionTache, setErreurInspectionTache] = useState("");
  async function ajouterInspectionEnTache(grille) {
    setErreurInspectionTache("");
    const res = await appel(`/api/bons/${bon.id}/inspections`, { method: "POST", body: { grille, enTache: true } });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreurInspectionTache(data.erreur || "L'inspection n'a pas pu être ajoutée.");
    }
  }

  function deplacerTache(problemeId, sens) {
    const ids = deplacerDansListe(tachesAffichees.map((pr) => pr.id), problemeId, sens);
    setOrdreLocal(ids);
    setErreurOrdre("");
    ordresEnAttente.current += 1;
    fileOrdre.current = fileOrdre.current.then(async () => {
      const res = await fetch(`/api/bons/${bon.id}/problemes`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taches: ids }),
      }).catch(() => null);
      if (!res?.ok) {
        const data = await res?.json().catch(() => ({}));
        setErreurOrdre(data?.erreur || "Le nouvel ordre des tâches n'a pas été enregistré.");
        setOrdreLocal(null);
      }
      // Page relue une fois le dernier déplacement enregistré
      ordresEnAttente.current -= 1;
      if (ordresEnAttente.current === 0) router.refresh();
    });
  }

  async function supprimerProbleme(problemeId) {
    await appel(`/api/bons/${bon.id}/problemes/${problemeId}`, { method: "DELETE" });
  }

  // Main-d'œuvre : seulement les tâches restées sur le poste par défaut —
  // les autres postes de revenu (remorquage, alignement…) se facturent sur
  // leur ligne manuelle, pas sur les heures poinçonnées, et une tâche avec
  // un kit a sa main-d'œuvre comprise dans le prix du kit
  const problemesMainOeuvre = bon.problemes.filter((pr) => (pr.categorieRevenu || "MAIN_OEUVRE") === "MAIN_OEUVRE" && !tacheAuForfait(pr));
  const toutesEntreesTempsMainOeuvre = problemesMainOeuvre.flatMap((pr) => pr.entreesTemps);
  // Pièces hors inventaire (lignes fixes au compte 4010) : avec les pièces
  const lignesFixes = totauxLignesFixes(bon.problemes);
  const totalPieces = lignesFixes.pieces + bon.problemes.reduce(
    (s, pr) => s + pr.pieces.reduce((s2, l) => s2 + montantLigne(l.qte, l.prix), 0),
    0
  );
  const totalHeuresTerminees = bon.problemes.reduce((s, pr) => s + heuresFacturablesTache(pr), 0);
  const heuresEnCours = toutesEntreesTempsMainOeuvre.some((t) => !t.fin);
  // Plus la main-d'œuvre à prix fixe (compte 4000 : soumission, facture comptoir)
  const totalMainOeuvre = totalHeuresTerminees * tauxHoraireEffectif + lignesFixes.mainOeuvre;
  const totalAutresRevenus = lignesFixes.autres;
  const totalMaterielAtelier = montantMaterielAtelier(totalHeuresTerminees);
  const sousTotalAvantEscompte = totalPieces + totalMainOeuvre + totalAutresRevenus + totalMaterielAtelier;
  // Ancien escompte en dollars : affiché en pourcentage équivalent
  const [escompteInput, setEscompteInput] = useState(() => String(
    bon.escomptePourcent || (bon.escompteMontant > 0 && sousTotalAvantEscompte > 0
      ? Math.round((bon.escompteMontant / sousTotalAvantEscompte) * 10000) / 100
      : 0)
  ));
  const [escompteRaisonInput, setEscompteRaisonInput] = useState(bon.escompteRaison || "");
  const escompteApplique = montantEscompte(bon, sousTotalAvantEscompte);
  const totalFacture = sousTotalAvantEscompte - escompteApplique;
  const tpsEstime = totalFacture * (tpsTaux / 100);
  const tvqEstime = totalFacture * (tvqTaux / 100);
  const totalAvecTaxesEstime = totalFacture + tpsEstime + tvqEstime;

  // Rentabilité de la facture (ou du bon pas encore facturé) : coûtant réel des pièces vendues + coût réel
  // de la main-d'œuvre (heures poinçonnées sur ce bon × vrai taux horaire de
  // chaque employé, pas le taux facturé au client) — comparé au montant
  // facturé avant taxes.
  const coutPieces = coutLignesPieces(bon.problemes) + bon.problemes.reduce(
    (s, pr) => s + pr.pieces.reduce((s2, l) => s2 + l.qte * (l.coutant ?? l.piece?.coutant ?? 0), 0),
    0
  );
  // Soumission facturée (profil soumissionCoutMainOeuvre) : pas de poinçon,
  // le coût fixé à la facturation (heures estimées × coûtant horaire) compte
  // Facture comptoir : main-d'œuvre saisie en heures, au coûtant horaire des
  // Paramètres (figé sur la ligne ; une ligne entrée avant ce calcul prend le
  // coûtant d'aujourd'hui)
  const coutFixeLigne = (pr) => pr.coutMainOeuvreFixe
    ?? (comptoir && estLigneMainOeuvreFixe(pr) ? coutLigneMainOeuvre(pr, coutHoraireMecanicien) : 0);
  const coutMainOeuvreFixe = bon.problemes.reduce((s, pr) => s + (coutFixeLigne(pr) || 0), 0);
  const coutMainOeuvre = coutMainOeuvreFixe + bon.problemes.reduce(
    (s, pr) => s + pr.entreesTemps
      .filter((t) => t.fin)
      .reduce((s2, t) => s2 + dureeHeures(t.debut, t.fin) * (t.employe?.tauxHoraireEmploye || coutHoraireMecanicien), 0),
    0
  );
  const libelleCoutMainOeuvre = coutMainOeuvreFixe > 0
    ? (comptoir ? "Coût main-d'œuvre (heures × coûtant horaire)" : "Coût main-d'œuvre (heures estimées × coûtant horaire)")
    : "Coût réel main-d'œuvre (taux employés)";

  async function sauvegarderEscompte() {
    setEnCours(true);
    await fetch(`/api/bons/${bon.id}/escompte`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pourcent: escompteInput, raison: escompteRaisonInput }),
    });
    setEnCours(false);
    router.refresh();
  }

  // Lignes du bon (pièces, pièces hors inventaire, tâches) — sous la
  // facturation pour un bon, au-dessus pour une facture comptoir
  const sectionLignes = (
    <>
      {/* Une fois facturé, la section n'est cachée que vide (ex. bon d'une
          soumission facturée : ses pièces sont dans la section « Pièces »
          ci-dessous). Un bon qui a des pièces hors inventaire ET des pièces de
          l'inventaire montre les deux. */}
      {piecesEnHaut && peutModifier && tachesAffichees.length > 0 && !(factureExiste && piecesDesTaches.length === 0) && (
        <PiecesBon
          titre={comptoir ? "Pièces de l'inventaire" : "Pièces du bon"}
          style={{ marginTop: 20, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 18, padding: 18 }}
          bonId={bon.id} problemeId={ligneDesPieces.id} pieces={piecesDesTaches}
          inventaire={inventaire} fournisseurs={fournisseurs} peutCommander={peutCommander} verrouille={factureExiste}
          onRechercherPieces={vehiculeRecherchable ? () => setRechercheWeb("") : null} onRafraichir={() => router.refresh()}
        />
      )}

      {/* Pièces à ligne fixe : d'une soumission facturée, ou hors inventaire
          (achetées pour ce bon seulement) — au début, avant les tâches */}
      <PiecesHorsInventaire bonId={bon.id} lignes={piecesSoumission} modifiable={peutModifier && !factureExiste} onRafraichir={() => router.refresh()} />

      {/* Facture comptoir : services et main-d'œuvre, quantité × prix */}
      {comptoir && (
        <LignesService
          bonId={bon.id} lignes={lignesService} postesRevenu={postesRevenu} tauxHoraire={tauxHoraireEffectif}
          coutHoraire={estGerant ? coutHoraireMecanicien : null}
          modifiable={peutModifier && !factureExiste} peutRetirer={bon.problemes.length > 1}
          onRafraichir={() => router.refresh()}
        />
      )}

      {CLIENT.noteInterneBon && (
        <NoteInterne bonId={bon.id} note={bon.noteInterne || ""} modifiable={peutModifier} onRafraichir={() => router.refresh()} />
      )}

      {!(comptoir && cartesTaches.length === 0) && <div style={{ marginTop: 24 }}>
        <TitreGroupe couleur="var(--accent)" droite={<Pastille couleur="var(--accent-ombre)" fond="rgba(232,163,61,0.14)">{cartesTaches.length} {comptoir ? "ligne" : "tâche"}{cartesTaches.length > 1 ? "s" : ""}</Pastille>}>
          {comptoir ? "Lignes" : "Tâches"}
        </TitreGroupe>
      </div>}

      {erreurOrdre && <p role="alert" style={{ fontSize: 12.5, color: "var(--danger)", margin: "0 0 8px" }}>{erreurOrdre}</p>}
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {cartesTaches.map((pr, idx) => (
          <LigneTache
            key={pr.id}
            probleme={pr}
            index={idx}
            bonId={bon.id}
            inventaire={inventaire}
            fournisseurs={fournisseurs}
            peutCommander={peutCommander}
            employes={employes}
            postesRevenu={postesRevenu}
            peutModifier={peutModifier}
            peutPoinconner={peutPoinconner}
            comptoir={comptoir}
            piecesEnHaut={piecesEnHaut}
            estGerant={estGerant}
            peutArreterChrono={peutArreterChrono}
            moi={moi}
            verrouille={factureExiste}
            peutSupprimer={peutModifier && !factureExiste && (comptoir ? pr.id !== ligneDesPieces?.id : tachesAffichees.length > 1)}
            onMonter={!comptoir && peutModifier && !factureExiste && idx > 0 ? () => deplacerTache(pr.id, -1) : null}
            onDescendre={!comptoir && peutModifier && !factureExiste && idx < tachesAffichees.length - 1 ? () => deplacerTache(pr.id, 1) : null}
            deplacable={!comptoir && peutModifier && !factureExiste && tachesAffichees.length > 1}
            onSupprimer={() => {
              if (pr.pieces.length > 0 && !window.confirm(`Supprimer la tâche « ${pr.description} » ? Ses pièces retourneront en stock.`)) return;
              supprimerProbleme(pr.id);
            }}
            onRechercherPieces={vehiculeRecherchable ? () => setRechercheWeb(pr.description) : null}
            onRafraichir={() => router.refresh()}
          />
        ))}
      </div>

      {/* Facture comptoir : les lignes s'ajoutent dans « Services et main-d'œuvre » */}
      {peutModifier && !factureExiste && !comptoir && (
        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          <input
            value={nouveauProbleme}
            onChange={(e) => setNouveauProbleme(e.target.value)}
            placeholder={comptoir ? "Ajouter une ligne…" : "Ajouter une tâche…"}
            style={{ ...champStyle, padding: "11px 12px", borderRadius: 12, fontSize: 14 }}
          />
          <button onClick={ajouterProbleme} disabled={enCours} aria-label="Ajouter la tâche" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 46, borderRadius: 12, border: "none", background: "var(--accent)", color: "#221f18", cursor: "pointer" }}>
            <Icone nom="plus" taille={20} />
          </button>
        </div>
      )}
      {/* Inspection en tâche : le mécanicien l'ouvre de l'horodateur et
          poinçonne son temps sur cette tâche */}
      {peutModifier && !factureExiste && !comptoir && moduleInspection && grillesInspection.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginTop: 8 }}>
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Inspection en tâche :</span>
          {grillesInspection.map((g) => (
            <button
              key={g.cle} type="button" onClick={() => ajouterInspectionEnTache(g.cle)} disabled={enCours}
              title={`Ajoute la tâche « ${g.titre} » (${g.nbPoints} points), à faire de l'horodateur`}
              style={{ fontSize: 12.5, fontWeight: 700, padding: "6px 11px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", cursor: "pointer" }}
            >
              📋 {g.titre}
            </button>
          ))}
          {erreurInspectionTache && <span role="alert" style={{ flexBasis: "100%", fontSize: 12, color: "var(--danger)" }}>{erreurInspectionTache}</span>}
        </div>
      )}

    </>
  );

  return (
    <div className="conteneur-page">
      <button onClick={() => router.back()} style={{ background: "none", border: "none", color: "var(--text-muted)", fontSize: 12, cursor: "pointer", padding: 0, marginBottom: 10 }}>
        ← Retour
      </button>

      {/* En-tête du bon : le véhicule sous le ciel du moment, numéro,
          statut, date, étapes, client, véhicule */}
      <div style={{
        position: "relative", overflow: "hidden", background: "var(--surface)", border: "1px solid var(--border)",
        borderRadius: 18, padding: "16px 18px 16px 22px", marginBottom: 14,
      }}>
        {!comptoir && visuel && (
          <div style={{ margin: "-16px -18px 14px -22px" }}>
            <SceneBon bon={bon} visuel={visuel} vr={CLIENT.typeVehicules === "vr"} chronoActif={chronoActif} nomsAuTravail={nomsAuTravail} />
          </div>
        )}
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 5, background: STATUTS[bon.statut].color, zIndex: 1 }} />
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 6 }}>
          <span style={{ fontSize: 22, fontWeight: 800, letterSpacing: "-0.01em", fontVariantNumeric: "tabular-nums" }}>{comptoir ? "Facture comptoir" : "Bon"} #{bon.numero}</span>
          <StatusPill statut={bon.statut} />
        </div>
        {!comptoir && <DatePrevueBon bon={bon} modifiable={peutModifier && !factureExiste} />}
        {!comptoir && <EtapesBon bon={bon} chronoActif={chronoActif} />}
        {!comptoir && peutModifier && !factureExiste && <MarquerPret bon={bon} nomEntreprise={nomEntreprise} chronoActif={chronoActif} />}

        <div style={{ display: "flex", gap: 12, alignItems: "flex-start", marginTop: 14, paddingTop: 14, borderTop: comptoir ? "none" : "1px solid var(--border)" }}>
          <span style={tuileIcone(TEINTES.ambre)}><Icone nom="utilisateurs" taille={20} couleur={TEINTES.ambre.couleur} /></span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <ClientBon bon={bon} clients={clientsChoix} peutModifierNom={peutModifier && !factureExiste} />
            {(bon.client.adresse || bon.client.ville) && (
              <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 13, color: "var(--text-muted)", marginTop: 2 }}>
                <Icone nom="epingle" taille={14} /> {adresseComplete(bon.client)}
              </div>
            )}
            {bon.client.telephone && (
              <div style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 2 }}>
                <a href={`tel:${bon.client.telephone}`} style={{ color: "inherit", textDecoration: "none" }}>📞 {bon.client.telephone}</a>
              </div>
            )}
            {/* Garantie prolongée au dossier du client */}
            {bon.client.garantieProlongee && (
              <div style={{ marginTop: 6 }}>
                <Pastille couleur={TEINTES.bleu.couleur} fond={TEINTES.bleu.fond}>Garantie prolongée #{bon.client.garantieProlongee}</Pastille>
              </div>
            )}
          </div>
        </div>

        {!comptoir && <div style={{ display: "flex", gap: 12, alignItems: "flex-start", marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--border)" }}>
          <span style={tuileIcone(TEINTES.bleu)}><Icone nom="vehicule" taille={20} couleur={TEINTES.bleu.couleur} /></span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <VehiculeBon bon={bon} modifiable={peutModifier && !factureExiste && !bon.vehiculeVente} />
            {CLIENT.photosArrivee && <PhotosArriveeBon bonId={bon.id} photos={bon.photosArrivee || []} modifiable={!factureExiste} />}
            {vehiculeRecherchable && CLIENT.rechercheSousVehicule && (
              <button
                type="button"
                onClick={() => setRechercheWeb("")}
                style={{ display: "inline-flex", alignItems: "center", gap: 5, marginTop: 8, fontSize: 12.5, fontWeight: 700, color: "var(--accent-ombre)", background: "rgba(232,163,61,0.14)", border: "none", borderRadius: 999, padding: "5px 12px", cursor: "pointer" }}
              >
                <Icone nom="loupe" taille={14} /> Rechercher des pièces
              </button>
            )}
          </div>
        </div>}
        {rechercheWeb !== null && (
          <RecherchePieces
            vehicule={bon.vehicule}
            sites={sitesPieces}
            pieceInitiale={rechercheWeb}
            resultat={peutModifier ? {
              explication: "elle s'ajoute aux pièces à commander du bon.",
              rendre: (r) => <ResultatPourBon bonId={bon.id} sites={sitesPieces} {...r} />,
            } : null}
            onFermer={() => setRechercheWeb(null)}
          />
        )}
        {bon.vehiculeVente && (
          <div style={{ marginTop: 12, background: "var(--avertissement-fond)", borderRadius: 12, padding: "10px 12px", fontSize: 12.5, color: "var(--text-muted)" }}>
            🚐 Bon interne sur le véhicule à vendre{" "}
            <Link href={`/secretaire/inventaire/vehicules/${bon.vehiculeVente.id}`} style={{ color: "var(--accent-ombre)", fontWeight: 700 }}>{bon.vehiculeVente.numero}</Link>
            {" "}— facturé sans taxes ; la facture se paie en ajoutant son montant au coûtant du véhicule.
          </div>
        )}
        <FichiersRendezVous fichiers={bon.rendezVous?.fichiers} style={{ marginTop: 10 }} />
        <BanderoleBo bon={bon} style={{ marginTop: 10, whiteSpace: "normal" }} />
      </div>

      {/* Les chiffres du bon : tâches, temps, pièces, total */}
      {!comptoir && (
        <ChiffresBon
          taches={tachesAffichees.length} heures={totalHeuresTerminees} pieces={totalPieces}
          total={factureExiste ? bon.facture.totalAvecTaxes : totalAvecTaxesEstime} facture={factureExiste} solde={soldeFacture}
        />
      )}

      {/* Actions : boutons de même largeur, sur une ou deux rangées */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
        {!comptoir && (
          <Link href={`/bons/${bon.id}/commande`} target="_blank" style={boutonActionBon}>
            <Icone nom="imprimante" taille={17} couleur="var(--accent-ombre)" /> Imprimer bon de travail
          </Link>
        )}
        <Link href={`/bons/${bon.id}/imprimer`} target="_blank" style={boutonActionBon}>
          <Icone nom="imprimante" taille={17} couleur="var(--accent-ombre)" /> {bon.facture || comptoir ? "Imprimer facture" : "Imprimer bon de commande"}
        </Link>
        {/* Le bon de commande en PDF au client ; une fois facturé, l'envoi
            de la facture se fait dans la section Facture */}
        {peutModifier && !bon.facture && (
          <BoutonEnvoiCourriel url={`/api/bons/${bon.id}/envoyer-facture`} courrielDefaut={bon.client.courriel} libelle={comptoir ? "📧 Envoyer l'aperçu" : "📧 Envoyer le bon"} style={boutonActionBon} />
        )}
        {peutEnvoyer && !factureExiste && !comptoir && (
          <Link href={`/gerant/jobs-deplacement?bon=${bon.id}`} style={boutonActionBon}>
            <Icone nom="vehicule" taille={17} couleur="var(--accent-ombre)" /> En déplacement
          </Link>
        )}
        {peutModifier && !factureExiste && (
          <button onClick={supprimerBon} disabled={enCours} style={{ ...boutonActionBon, color: "var(--danger)" }}>
            <Icone nom="poubelle" taille={17} /> Supprimer
          </button>
        )}
      </div>

      {/* Inspection numérique multipoint (module Inspection) */}
      {moduleInspection && !comptoir && (
        <CarteInspection bonId={bon.id} inspections={bon.inspections || []} grilles={grillesInspection} aRevoir={aRevoirInspection} modifiable={!factureExiste} comptoir={peutModifier} />
      )}

      {/* Pneus entreposés du véhicule (module Entreposage de pneus) */}
      {pneus && (
        <CartePneus
          bonId={bon.id} clientId={bon.clientId} vehiculeId={bon.vehiculeId} jeux={pneus.jeux} prixSaison={pneus.prixSaison}
          plan={pneus.plan} seuils={pneus.seuils} occupes={pneus.occupes}
          modifiable={!factureExiste} comptoir={peutModifier}
        />
      )}

      {factureExiste && (
        <div style={{
          position: "relative", overflow: "hidden", display: "flex", gap: 12, alignItems: "center",
          background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, padding: "12px 14px 12px 18px", marginBottom: 14, fontSize: 13, color: "var(--text-muted)",
        }}>
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4, background: "var(--accent)" }} />
          <span style={tuileIcone(TEINTES.ambre)}><Icone nom="cadenas" taille={18} couleur={TEINTES.ambre.couleur} /></span>
          <span>
            Ce bon est facturé — plus aucune modification possible (tâches, pièces, temps, photos). Il reste entièrement consultable.
            {estGerant && " Pour le corriger, annule la facture ci-dessous."}
          </span>
        </div>
      )}

      {comptoir && (
        <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 14 }}>
          Ajoute les pièces (de l'inventaire ou hors inventaire), les services et la main-d'œuvre — quantité × prix, sur le poste de ton choix —, puis émets la facture.
        </div>
      )}

      {/* Facture comptoir : les lignes de pièces d'abord, la facturation ensuite */}
      {comptoir && <div style={{ marginBottom: 20 }}>{sectionLignes}</div>}
      <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 18, padding: 18 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
          <span style={tuileIcone(TEINTES.vert)}><Icone nom="banque" taille={18} couleur={TEINTES.vert.couleur} /></span>
          <span style={{ fontSize: 19, fontWeight: 800, letterSpacing: "-0.01em" }}>{bon.facture ? "Facture" : "Facturation (estimé)"}</span>
        </div>

        {bon.facture ? (
          <>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <div>
                <div style={{ fontFamily: "monospace", fontWeight: 700, fontSize: 14 }}>#{bon.facture.numero}</div>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{new Date(bon.facture.dateEmission).toLocaleDateString("fr-CA", { timeZone: "America/Toronto" })}</div>
              </div>
              <StatutFacturePill statut={bon.facture.statut} />
            </div>
            {!(comptoir && bon.facture.totalMainOeuvre <= 0.005) && (
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
                {/* Main-d'œuvre à prix fixe à un autre taux : les heures seulement */}
                <span style={{ color: "var(--text-muted)" }}>Main-d'œuvre ({fmtHeures(bon.facture.heuresFacturees)}{Math.abs(bon.facture.totalMainOeuvre - bon.facture.heuresFacturees * bon.facture.tauxHoraireUtilise) < 0.01 && <> × {argent(bon.facture.tauxHoraireUtilise)}/h</>})</span>
                <span style={{ fontWeight: 600 }}>{argent(bon.facture.totalMainOeuvre)}</span>
              </div>
            )}
            {bon.facture.totalAutresRevenus > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
                <span style={{ color: "var(--text-muted)" }}>Autres services</span>
                <span style={{ fontWeight: 600 }}>{argent(bon.facture.totalAutresRevenus)}</span>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: bon.facture.totalMaterielAtelier > 0 ? 4 : 8 }}>
              <span style={{ color: "var(--text-muted)" }}>Pièces</span>
              <span style={{ fontWeight: 600 }}>{argent(bon.facture.totalPieces)}</span>
            </div>
            {bon.facture.totalMaterielAtelier > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 8 }}>
                <span style={{ color: "var(--text-muted)" }}>{LIBELLE_MATERIEL_ATELIER}</span>
                <span style={{ fontWeight: 600 }}>{argent(bon.facture.totalMaterielAtelier)}</span>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", paddingTop: 8, borderTop: "1px solid var(--border)", marginBottom: 4 }}>
              <span style={{ color: "var(--text-muted)" }}>Sous-total</span>
              <span style={{ fontWeight: 600 }}>{argent((bon.facture.totalFacture + (bon.facture.escompteApplique || 0)))}</span>
            </div>
            {bon.facture.escompteApplique > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--danger)", marginBottom: 4 }}>
                <span>Escompte</span>
                <span>−{argent(bon.facture.escompteApplique)}</span>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--text-muted)", marginBottom: 2 }}>
              <span>TPS{tpsNumero && <span style={{ fontSize: 10 }}> · n° {tpsNumero}</span>}</span>
              <span>{argent(bon.facture.tpsMontant)}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--text-muted)", marginBottom: 8 }}>
              <span>TVQ{tvqNumero && <span style={{ fontSize: 10 }}> · n° {tvqNumero}</span>}</span>
              <span>{argent(bon.facture.tvqMontant)}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", paddingTop: 8, borderTop: "1px solid var(--border)", marginBottom: 12 }}>
              <span style={{ fontWeight: 700 }}>Total (taxes incluses)</span>
              <span style={{ fontWeight: 800, fontSize: 20, color: "var(--accent-ombre)", fontVariantNumeric: "tabular-nums" }}>{argent(bon.facture.totalAvecTaxes)}</span>
            </div>

            {estGerant && bon.facture.totalFacture > 0 && ( // facture de retour (négative) : pas de rentabilité
              <TableauRentabilite
                titre="Rentabilité de cette facture" document="de la facture"
                coutPieces={coutPieces} coutMainOeuvre={coutMainOeuvre} libelleMainOeuvre={libelleCoutMainOeuvre}
                avantTaxes={bon.facture.totalFacture} style={{ marginTop: 4, marginBottom: 12 }}
              />
            )}

            {/* Paiement en ligne (module Paiement en ligne) : lien de la page de paiement */}
            {peutModifier && paiementEnLigne && bon.facture.statut === "IMPAYEE" && bon.facture.totalAvecTaxes > (bon.facture.montantPaye || 0) + 0.005 && (
              <LienPaiementFacture bon={bon} nomEntreprise={nomEntreprise} />
            )}

            {peutModifier && !payeeParCoutant && (
              <div style={{ marginBottom: 12 }}>
                <AvisVehiculePret
                  bon={bon} nomEntreprise={nomEntreprise}
                  boutonCourriel={
                    <button
                      onClick={declencherEnvoiCourriel}
                      disabled={envoiCourrielEnCours}
                      className="bouton-3d-sombre"
                      style={{ flex: 1, padding: 10, borderRadius: 8, fontSize: 13, fontWeight: 700 }}
                    >
                      {envoiCourrielEnCours ? "Envoi…" : "📧 Envoyer par courriel"}
                    </button>
                  }
                />
                {demanderCourriel && (
                  <div style={{ marginTop: 8, display: "flex", gap: 6 }}>
                    <input
                      type="email" placeholder="courriel@client.com" value={courrielManuel}
                      onChange={(e) => setCourrielManuel(e.target.value)} autoFocus
                      style={{ flex: 1, padding: "8px 9px", borderRadius: 6, border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", fontSize: 13 }}
                    />
                    <button onClick={() => envoyerCourriel(courrielManuel)} disabled={!courrielManuel || envoiCourrielEnCours} className="bouton-3d" style={{ padding: "0 14px", borderRadius: 6, fontSize: 12, fontWeight: 700 }}>
                      Envoyer
                    </button>
                  </div>
                )}
                {messageCourriel && (
                  <p style={{ fontSize: 12, marginTop: 8, color: messageCourriel.type === "succes" ? "var(--success)" : "var(--danger)" }}>{messageCourriel.texte}</p>
                )}
              </div>
            )}
            {payeeParCoutant && (
              <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "0 0 8px" }}>{LABEL_MODE_PAIEMENT.COUTANT_VEHICULE}</p>
            )}
            {paiementsFacture.length > 0 && (
              <div style={{ marginBottom: 10 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", marginBottom: 4, textTransform: "uppercase", letterSpacing: 0.3 }}>Paiements reçus</div>
                {paiementsFacture.map((p) => (
                  <div key={p.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontSize: 12, padding: "3px 0" }}>
                    <span style={{ color: "var(--text-muted)", minWidth: 0 }}>
                      {p.depot
                        ? <>💰 Dépôt du {new Date(p.depot.datePaiement).toLocaleDateString("fr-CA", { timeZone: "America/Toronto" })} — {LABEL_MODE_PAIEMENT[p.modePaiement] || "Paiement"}</>
                        : <>{new Date(p.datePaiement).toLocaleDateString("fr-CA", { timeZone: "America/Toronto" })} — {LABEL_MODE_PAIEMENT[p.modePaiement] || "Paiement"}</>}
                      {p.compteTresorerie ? ` · ${p.compteTresorerie.nom}` : ""}{p.reference ? ` · réf. ${p.reference}` : ""}
                    </span>
                    <span style={{ display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap" }}>
                      <strong>{argent(p.montant)}</strong>
                      {peutModifier && (
                        <button onClick={() => retirerPaiementFacture(p)} disabled={enCours} aria-label="Retirer ce paiement" style={{ background: "none", border: "none", color: "var(--danger)", cursor: "pointer", fontSize: 13, padding: 0 }}>✕</button>
                      )}
                    </span>
                  </div>
                ))}
                {tropPayes.map((c) => (
                  <div key={c.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontSize: 12, padding: "3px 0" }}>
                    <span style={{ color: "var(--success)", minWidth: 0 }}>
                      🎟️ Excédent gardé en crédit client — {LABEL_MODE_PAIEMENT[c.modePaiement] || "Paiement"}
                      {c.compteTresorerie ? ` · ${c.compteTresorerie.nom}` : ""}
                    </span>
                    <span style={{ display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap" }}>
                      <strong>{argent(c.montant)}</strong>
                      {peutModifier && (
                        <button onClick={() => retirerTropPaye(c)} disabled={enCours} aria-label="Retirer ce crédit" style={{ background: "none", border: "none", color: "var(--danger)", cursor: "pointer", fontSize: 13, padding: 0 }}>✕</button>
                      )}
                    </span>
                  </div>
                ))}
                {bon.facture.statut === "IMPAYEE" && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 700, paddingTop: 5, marginTop: 3, borderTop: "1px solid var(--border)" }}>
                    <span>Solde à payer</span>
                    <span style={{ color: "#C9A227" }}>{argent(soldeFacture)}</span>
                  </div>
                )}
              </div>
            )}
            {depotsNonAppliques.length > 0 && !payeeParCoutant && (
              <div style={{ marginBottom: 10, padding: 10, borderRadius: 8, background: "var(--bg)", border: "1px dashed var(--accent)" }}>
                <SectionDepots depots={depotsNonAppliques} compact peutModifier={peutModifier} peutEncaisser={false} />
                {peutModifier && bon.facture.statut === "IMPAYEE" && soldeFacture > 0.005 && (
                  <button onClick={appliquerDepotsFacture} disabled={enCours} style={{ ...boutonAjout, width: "100%", marginTop: 8, color: "var(--accent)", fontWeight: 700 }}>
                    Appliquer à la facture
                  </button>
                )}
              </div>
            )}
            {creditApplicable > 0.005 && bon.facture.statut === "IMPAYEE" && !payeeParCoutant && (
              <div style={{ marginBottom: 10, padding: 10, borderRadius: 8, background: "var(--bg)", border: "1px dashed var(--success)", fontSize: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <span>🎟️ Crédit client disponible</span>
                  <strong>{argent(creditClient)}</strong>
                </div>
                {peutModifier && (
                  <button onClick={appliquerCreditFacture} disabled={enCours} style={{ ...boutonAjout, width: "100%", marginTop: 8, color: "var(--success)", fontWeight: 700 }}>
                    Appliquer {argent(creditApplicable)} sur la facture
                  </button>
                )}
              </div>
            )}
            {aRemettre > 0 && (
              <ReglementRetour montant={aRemettre} comptesTresorerie={comptesTresorerie} onRegler={reglerRetour} peutModifier={peutModifier} />
            )}
            {peutModifier && bon.facture.statut !== "ANNULEE" && !payeeParCoutant && !aRemettre && (
              <div style={{ display: "flex", gap: 8 }}>
                {bon.facture.statut === "IMPAYEE" ? (
                  !afficherPaiementFacture && (
                    <button onClick={() => setAfficherPaiementFacture(true)} disabled={enCours} style={{ ...boutonAjout, flex: 1, background: "var(--success)", color: "#17150f", border: "none", fontWeight: 700 }}>
                      {paiementsFacture.length > 0 ? "Encaisser le solde" : "Marquer payée"}
                    </button>
                  )
                ) : (
                  <button onClick={marquerFactureImpayee} disabled={enCours} style={{ ...boutonAjout, flex: 1 }}>
                    Marquer impayée
                  </button>
                )}
              </div>
            )}
            {bon.facture.statut === "IMPAYEE" && afficherPaiementFacture && (
              <FormulaireEncaissement
                comptesTresorerie={comptesTresorerie} solde={soldeFacture}
                onConfirmer={encaisserFacture} onAnnuler={() => setAfficherPaiementFacture(false)}
                excedentEnCredit
              />
            )}
            {avertissementFacture && <p style={{ fontSize: 11, color: "var(--accent)", marginTop: 8 }}>⚠️ {avertissementFacture}</p>}
            {estGerant && (
              <button
                onClick={supprimerFacture}
                disabled={enCours}
                style={{ width: "100%", marginTop: 8, padding: 10, borderRadius: 8, border: "none", background: "var(--danger)", color: "white", fontWeight: 700, fontSize: 13, cursor: "pointer" }}
              >
                ↩️ Annuler la facture (débloque le bon pour le modifier)
              </button>
            )}
          </>
        ) : (
          <>
            {/* Facture comptoir : pas de main-d'œuvre, sauf du temps entré quand même */}
            {!(comptoir && totalMainOeuvre <= 0.005 && !heuresEnCours) && <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
              <span style={{ color: "var(--text-muted)" }}>
                {/* Avec de la main-d'œuvre à prix fixe : poinçonnées + fixes */}
                {lignesFixes.mainOeuvre > 0.005
                  ? <>Main-d&apos;œuvre ({fmtHeures(totalHeuresTerminees + lignesFixes.heuresMainOeuvre)}){heuresEnCours ? " *" : ""}</>
                  : <>Main-d&apos;œuvre ({fmtHeures(totalHeuresTerminees)} × {argent(tauxHoraireEffectif)}/h){heuresEnCours ? " *" : ""}</>}
                {peutModifier && (
                  <button onClick={() => setAfficherTauxHoraire((v) => !v)} style={{ background: "none", border: "none", color: "var(--accent)", fontSize: 11, cursor: "pointer", marginLeft: 4, padding: 0 }}>✏️</button>
                )}
              </span>
              <span style={{ fontWeight: 600 }}>{argent(totalMainOeuvre)}</span>
            </div>}
            {afficherTauxHoraire && (
              <div style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 6, flexWrap: "wrap" }}>
                <input
                  type="number" min={0} step="0.01" value={tauxHoraireInput}
                  onChange={(e) => setTauxHoraireInput(e.target.value)}
                  style={{ width: 80, padding: "5px 7px", borderRadius: 6, border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", fontSize: 12 }}
                />
                <span style={{ fontSize: 11, color: "var(--text-muted)" }}>$/h</span>
                <button onClick={sauvegarderTauxHoraire} disabled={enCours} style={{ fontSize: 11, fontWeight: 700, color: "var(--accent)", background: "none", border: "none", cursor: "pointer" }}>✓</button>
                {bon.tauxHoraireOverride != null && (
                  <button onClick={reinitialiserTauxHoraire} disabled={enCours} style={{ fontSize: 10.5, color: "var(--text-muted)", background: "none", border: "none", cursor: "pointer", textDecoration: "underline" }}>
                    Revenir au défaut ({argent(tauxHoraireClient)})
                  </button>
                )}
              </div>
            )}
            {erreurTauxHoraire && <p style={{ fontSize: 11, color: "var(--danger)", marginBottom: 6 }}>{erreurTauxHoraire}</p>}
            {totalAutresRevenus > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
                <span style={{ color: "var(--text-muted)" }}>Autres services</span>
                <span style={{ fontWeight: 600 }}>{argent(totalAutresRevenus)}</span>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: TAUX_MATERIEL_ATELIER ? 4 : 8 }}>
              <span style={{ color: "var(--text-muted)" }}>Pièces</span>
              <span style={{ fontWeight: 600 }}>{argent(totalPieces)}</span>
            </div>
            {TAUX_MATERIEL_ATELIER > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 8 }}>
                <span style={{ color: "var(--text-muted)" }}>{LIBELLE_MATERIEL_ATELIER}</span>
                <span style={{ fontWeight: 600 }}>{argent(totalMaterielAtelier)}</span>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", paddingTop: 8, borderTop: "1px solid var(--border)", marginBottom: 4 }}>
              <span style={{ color: "var(--text-muted)" }}>Sous-total</span>
              <span style={{ fontWeight: 600 }}>{argent(sousTotalAvantEscompte)}</span>
            </div>

            {peutModifier && (
              <div style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 6 }}>
                <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Escompte %</span>
                <input
                  type="number" min={0} max={100} step="0.01" inputMode="decimal" value={escompteInput}
                  onChange={(e) => setEscompteInput(e.target.value)}
                  style={{ width: 70, padding: "5px 7px", borderRadius: 6, border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", fontSize: 12 }}
                />
                <input
                  placeholder="Raison (optionnel)" value={escompteRaisonInput}
                  onChange={(e) => setEscompteRaisonInput(e.target.value)}
                  // minWidth 0 : sans lui, le champ garde sa largeur par défaut et
                  // pousse le bouton ✓ hors de l'écran d'un téléphone
                  style={{ flex: 1, minWidth: 0, padding: "5px 7px", borderRadius: 6, border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", fontSize: 12 }}
                />
                <button onClick={sauvegarderEscompte} disabled={enCours} style={{ fontSize: 11, fontWeight: 700, color: "var(--accent)", background: "none", border: "none", cursor: "pointer" }}>✓</button>
              </div>
            )}
            {escompteApplique > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--danger)", marginBottom: 8 }}>
                <span>{libelleEscompte(bon)}</span>
                <span>−{argent(escompteApplique)}</span>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--text-muted)", marginBottom: 2 }}>
              <span>TPS ({tpsTaux}%){tpsNumero && <span style={{ fontSize: 10 }}> · n° {tpsNumero}</span>}</span>
              <span>{argent(tpsEstime)}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--text-muted)", marginBottom: 8 }}>
              <span>TVQ ({tvqTaux}%){tvqNumero && <span style={{ fontSize: 10 }}> · n° {tvqNumero}</span>}</span>
              <span>{argent(tvqEstime)}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", paddingTop: 8, borderTop: "1px solid var(--border)" }}>
              <span style={{ fontWeight: 700 }}>Total estimé (taxes incluses)</span>
              <span style={{ fontWeight: 800, fontSize: 20, color: "var(--accent-ombre)", fontVariantNumeric: "tabular-nums" }}>{argent(totalAvecTaxesEstime)}</span>
            </div>
            {heuresEnCours && <p style={{ fontSize: 10.5, color: "var(--text-muted)", marginTop: 6 }}>* Un poinçon est encore actif — le total augmentera une fois arrêté.</p>}

            {/* Même tableau que sous la facture, sur l'estimé du bon (profil rentabiliteBonEtSoumission) */}
            {CLIENT.rentabiliteBonEtSoumission && estGerant && totalFacture > 0 && (
              <TableauRentabilite
                titre="Rentabilité bon" document="du bon"
                coutPieces={coutPieces} coutMainOeuvre={coutMainOeuvre} libelleMainOeuvre={libelleCoutMainOeuvre}
                avantTaxes={totalFacture} style={{ marginTop: 12 }}
              />
            )}

            {/* Dépôts (lib/depots.js) : appliqués à la facture à son émission */}
            {!bon.vehiculeVente && (
              <SectionDepots
                depots={bon.depots} totalEstime={totalAvecTaxesEstime} comptesTresorerie={comptesTresorerie}
                cible={{ bonId: bon.id }} peutModifier={peutModifier}
              />
            )}

            {/* Photos des tâches au client avant la facture (profil envoiPhotosCourriel) */}
            {CLIENT.envoiPhotosCourriel && peutModifier && !comptoir && !bon.vehiculeVente && <EnvoiPhotosBon bon={bon} />}

            {peutModifier && (
              <div style={{ marginTop: 12 }}>
                <button
                  onClick={creerFacture}
                  disabled={enCours || aDesPiecesBo}
                  style={{
                    width: "100%", padding: 13, borderRadius: 12, border: "none", fontWeight: 700, fontSize: 15, cursor: aDesPiecesBo ? "default" : "pointer",
                    background: "var(--accent)", color: "#221f18", opacity: aDesPiecesBo ? 0.5 : 1,
                    display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                  }}
                >
                  <Icone nom="document" taille={18} /> Émettre la facture officielle
                </button>
                <p style={{ fontSize: 10.5, color: aDesPiecesBo ? "#D9822B" : "var(--text-muted)", marginTop: 6 }}>
                  {aDesPiecesBo
                    ? "B/O : une pièce commandée n'est pas encore reçue — la facture s'émet une fois la commande reçue."
                    : "Le bon passera automatiquement au statut « Facturé »."}
                </p>
                {erreurFacture && <p style={{ fontSize: 11, color: "var(--danger)", marginTop: 6 }}>{erreurFacture}</p>}
                {avertissementFacture && <p style={{ fontSize: 11, color: "var(--accent)", marginTop: 6 }}>⚠️ {avertissementFacture}</p>}
              </div>
            )}
          </>
        )}
      </div>

      {!comptoir && sectionLignes}
      <PiecesACommander bon={bon} lignes={bon.piecesACommander || []} inventaire={inventaire.filter((p) => !p.estKit)} fournisseurs={fournisseurs} modifiable={peutModifier} peutCommander={peutCommander} verrouille={factureExiste} />
    </div>
  );
}

function LigneTache({ probleme, index, bonId, inventaire, fournisseurs, peutCommander, employes, postesRevenu, peutModifier, peutPoinconner, comptoir = false, piecesEnHaut = CLIENT.piecesEnHautDuBon, estGerant, peutArreterChrono = false, moi, verrouille, peutSupprimer, onSupprimer, onMonter = null, onDescendre = null, deplacable = false, onRechercherPieces, onRafraichir }) {
  const [erreurPhoto, setErreurPhoto] = useState("");
  const [envoiPhoto, setEnvoiPhoto] = useState(false);
  const [suppressionPhoto, setSuppressionPhoto] = useState(null); // id de la photo en cours de suppression
  const [enCoursPoincon, setEnCoursPoincon] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [afficherTempsManuel, setAfficherTempsManuel] = useState(false);
  const [empChoisi, setEmpChoisi] = useState("");
  const [debutManuel, setDebutManuel] = useState("");
  const [finManuel, setFinManuel] = useState("");
  const [erreurTempsManuel, setErreurTempsManuel] = useState("");
  const [entreeEnEdition, setEntreeEnEdition] = useState(null); // id d'une entrée en cours de modification
  const [editDebut, setEditDebut] = useState("");
  const [editFin, setEditFin] = useState("");
  const [editDescriptionFacturation, setEditDescriptionFacturation] = useState(probleme.factureDescription || "");
  const [editPrixFacturation, setEditPrixFacturation] = useState(probleme.facturePrixUnitaire != null ? String(probleme.facturePrixUnitaire) : "");
  const [editQteFacturation, setEditQteFacturation] = useState(String(probleme.factureQte ?? 1));
  const [erreurFacturation, setErreurFacturation] = useState("");
  const [confirmationFacturation, setConfirmationFacturation] = useState("");
  const [erreurCategorie, setErreurCategorie] = useState("");
  const [editionNom, setEditionNom] = useState(false);
  const [nomEnEdition, setNomEnEdition] = useState(probleme.description);
  const [erreurNom, setErreurNom] = useState("");


  // Temps par employé pour CETTE tâche précisément
  const parEmploye = {};
  for (const t of probleme.entreesTemps) {
    if (!parEmploye[t.employeId]) parEmploye[t.employeId] = { employe: t.employe, termine: 0, active: null };
    if (t.fin) parEmploye[t.employeId].termine += dureeHeures(t.debut, t.fin);
    else parEmploye[t.employeId].active = t;
  }
  const lignesTemps = Object.values(parEmploye);
  const heuresTerminees = lignesTemps.reduce((s, l) => s + l.termine, 0);
  const debutsActifs = lignesTemps.filter((l) => l.active).map((l) => l.active.debut);
  const monEntreeActive = probleme.entreesTemps.find((t) => t.employeId === moi && !t.fin);

  async function togglePoincon() {
    setEnCoursPoincon(true);
    await fetch(`/api/taches/${probleme.id}/poinconner`, { method: "POST" });
    setEnCoursPoincon(false);
    onRafraichir();
  }

  async function ajouterTempsManuel() {
    setErreurTempsManuel("");
    if (!empChoisi || !debutManuel || !finManuel) {
      setErreurTempsManuel("Choisis un employé, un début et une fin.");
      return;
    }
    setEnCours(true);
    const res = await fetch(`/api/taches/${probleme.id}/temps-manuel`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ employeId: empChoisi, debut: debutManuel, fin: finManuel }),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreurTempsManuel(data.erreur || "Erreur.");
      return;
    }
    setEmpChoisi(""); setDebutManuel(""); setFinManuel(""); setAfficherTempsManuel(false);
    onRafraichir();
  }

  async function sauvegarderEditionTemps(id) {
    setEnCours(true);
    await fetch(`/api/entrees-temps/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ debut: editDebut, fin: editFin }),
    });
    setEnCours(false);
    setEntreeEnEdition(null);
    onRafraichir();
  }

  async function annulerChronoOublie(entree) {
    if (!window.confirm(`Annuler le chrono de ${entree.employe?.nom || "cet employé"} ? Il est resté ouvert après la facture : ses heures ne sont ni sur la facture ni dans la paie, rien d'autre ne change.`)) return;
    setEnCours(true);
    const res = await fetch(`/api/entrees-temps/${entree.id}`, { method: "DELETE" });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      window.alert(data.erreur || "Impossible d'annuler ce chrono.");
    }
    onRafraichir();
  }

  // Niveau 4 : arrête le chrono en cours d'un employé (réglage
  // arretChronoNiveau4 du profil), la fin à l'heure du clic
  async function arreterChronoEmploye(entree) {
    if (!window.confirm(`Arrêter le chrono de ${entree.employe?.nom || "cet employé"} sur cette tâche maintenant ?`)) return;
    setEnCours(true);
    const res = await fetch(`/api/entrees-temps/${entree.id}/arreter`, { method: "POST" });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      window.alert(data.erreur || "Impossible d'arrêter ce chrono.");
    }
    onRafraichir();
  }

  async function supprimerEntreeTemps(id) {
    if (!window.confirm("Supprimer cette entrée de temps ?")) return;
    setEnCours(true);
    await fetch(`/api/entrees-temps/${id}`, { method: "DELETE" });
    setEnCours(false);
    onRafraichir();
  }

  async function sauvegarderNom() {
    setErreurNom("");
    if (!nomEnEdition.trim()) {
      setErreurNom("La description ne peut pas être vide.");
      return;
    }
    setEnCours(true);
    const res = await fetch(`/api/bons/${bonId}/problemes/${probleme.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ description: nomEnEdition.trim() }),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreurNom(data.erreur || "Erreur lors de la sauvegarde.");
      return;
    }
    setEditionNom(false);
    onRafraichir();
  }

  async function changerCategorie(categorieRevenu) {
    setErreurCategorie("");
    setEnCours(true);
    const res = await fetch(`/api/bons/${bonId}/problemes/${probleme.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ categorieRevenu }),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreurCategorie(data.erreur || "Erreur lors du changement de poste.");
      return;
    }
    onRafraichir();
  }

  async function sauvegarderFacturation() {
    setErreurFacturation("");
    setConfirmationFacturation("");
    setEnCours(true);
    const res = await fetch(`/api/bons/${bonId}/problemes/${probleme.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        factureDescription: editDescriptionFacturation,
        facturePrixUnitaire: parseFloat(editPrixFacturation.replace(",", ".")) || 0,
        factureQte: (() => { const n = parseFloat(editQteFacturation.replace(",", ".")); return Number.isFinite(n) && n >= 0 ? n : 1; })(),
      }),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreurFacturation(data.erreur || "Erreur lors de la sauvegarde.");
      return;
    }
    setConfirmationFacturation("Sauvegardé ✓");
    onRafraichir();
    setTimeout(() => setConfirmationFacturation(""), 2500);
  }

  // Plusieurs photos choisies d'un coup : envoyées une à une, arrêt à la
  // première refusée (les précédentes restent sur la tâche).
  async function gererFichiersPhoto(fichiers) {
    setErreurPhoto("");
    setEnvoiPhoto(true);
    try {
      for (const file of fichiers) {
        const dataUrl = await compresserImage(file);
        const res = await fetch(`/api/bons/${bonId}/photos`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ problemeId: probleme.id, dataUrl }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setErreurPhoto(data.erreur || `Le serveur a refusé la photo (code ${res.status}).`);
          return;
        }
      }
    } catch (e) {
      setErreurPhoto("Impossible de traiter cette photo : " + e.message);
    } finally {
      setEnvoiPhoto(false);
      onRafraichir();
    }
  }

  async function supprimerPhoto(photoId) {
    if (!window.confirm("Supprimer définitivement cette photo ?")) return;
    setErreurPhoto("");
    setSuppressionPhoto(photoId);
    try {
      const res = await fetch(`/api/bons/${bonId}/photos/${photoId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setErreurPhoto(data.erreur || `Le serveur a refusé la suppression (code ${res.status}).`);
        return;
      }
      onRafraichir();
    } finally {
      setSuppressionPhoto(null);
    }
  }

  return (
    <div style={{ position: "relative", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, padding: "14px 16px 14px 20px" }}>
      {/* Bande de couleur rognée aux coins arrondis — sans rogner la carte, pour que la liste des pièces puisse en dépasser */}
      <div style={{ position: "absolute", inset: 0, borderRadius: 15, overflow: "hidden", pointerEvents: "none" }}>
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4, background: "var(--accent)" }} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}>
        {editionNom ? (
          <div style={{ display: "flex", flex: 1, gap: 6, alignItems: "center", flexWrap: "wrap" }}>
            <strong style={{ color: "var(--text-muted)", fontSize: 14 }}>{index + 1}.</strong>
            <input
              value={nomEnEdition}
              onChange={(e) => setNomEnEdition(e.target.value)}
              autoFocus
              style={{ ...champPetit, flex: 1, minWidth: 120, fontSize: 13 }}
            />
            <button onClick={sauvegarderNom} disabled={enCours} style={{ ...boutonTexte, color: "var(--accent)" }}>✓</button>
            <button onClick={() => { setEditionNom(false); setNomEnEdition(probleme.description); setErreurNom(""); }} style={boutonTexte}>Annuler</button>
          </div>
        ) : (
          <span style={{ fontSize: 15, fontWeight: 700, display: "flex", alignItems: "flex-start", gap: 8 }}>
            <span style={{ flexShrink: 0, minWidth: 24, height: 24, borderRadius: 999, background: "rgba(232,163,61,0.16)", color: "var(--accent-ombre)", fontSize: 12.5, fontWeight: 800, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>{index + 1}</span>
            <span>{probleme.description}
            {peutModifier && !verrouille && (
              <button onClick={() => { setNomEnEdition(probleme.description); setEditionNom(true); }} style={{ background: "none", border: "none", color: "var(--accent)", fontSize: 11, cursor: "pointer", marginLeft: 6, padding: 0 }}>✏️</button>
            )}
            </span>
          </span>
        )}
        {(deplacable || peutSupprimer) && (
          <div style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
            {deplacable && (
              <>
                <button type="button" onClick={onMonter || undefined} disabled={!onMonter} aria-label="Monter la tâche" title="Monter" style={boutonOrdre(!!onMonter)}>▲</button>
                <button type="button" onClick={onDescendre || undefined} disabled={!onDescendre} aria-label="Descendre la tâche" title="Descendre" style={boutonOrdre(!!onDescendre)}>▼</button>
              </>
            )}
            {peutSupprimer && <button onClick={onSupprimer} style={boutonTexte}>✕</button>}
          </div>
        )}
      </div>
      {erreurNom && <p style={{ fontSize: 11, color: "var(--danger)", marginTop: 4 }}>{erreurNom}</p>}

      {probleme.inspection && <LienInspectionTache bonId={bonId} inspection={probleme.inspection} />}

      <NotesTache
        bonId={bonId}
        probleme={probleme}
        modifiable={(peutModifier || peutPoinconner) && !verrouille}
        onRafraichir={onRafraichir}
      />

      {peutModifier && !verrouille && (
        <select
          value={probleme.categorieRevenu || "MAIN_OEUVRE"}
          onChange={(e) => changerCategorie(e.target.value)}
          disabled={enCours}
          style={{ marginTop: 6, fontSize: 10.5, padding: "3px 6px", borderRadius: 6, border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text-muted)" }}
        >
          <option value="MAIN_OEUVRE">🔧 {COMPTE_MAIN_OEUVRE} — Main-d'œuvre</option>
          {postesRevenu.map((c) => (
            <option key={c.numero} value={c.numero} disabled={!c.actif}>{c.numero} — {c.nom}{!c.actif ? " (désactivé)" : ""}</option>
          ))}
        </select>
      )}
      {verrouille && (
        <div style={{ marginTop: 6, fontSize: 10.5, color: "var(--text-muted)" }}>
          Poste : {probleme.categorieRevenu && probleme.categorieRevenu !== "MAIN_OEUVRE"
            ? `${probleme.categorieRevenu} — ${postesRevenu.find((c) => c.numero === probleme.categorieRevenu)?.nom || NOMS_POSTES_RESERVES[probleme.categorieRevenu] || ""}`
            : `🔧 ${COMPTE_MAIN_OEUVRE} — Main-d'œuvre`}
        </div>
      )}
      {erreurCategorie && <p style={{ fontSize: 11, color: "var(--danger)", marginTop: 4 }}>{erreurCategorie}</p>}

      {peutModifier && !verrouille && estGerant && (
        <Link href="/gerant/comptabilite" target="_blank" style={{ display: "inline-block", marginTop: 4, fontSize: 10, color: "var(--text-muted)", textDecoration: "underline" }}>
          + Ajouter/retirer un poste (Plan comptable)
        </Link>
      )}

      {peutModifier && !verrouille && probleme.categorieRevenu && probleme.categorieRevenu !== "MAIN_OEUVRE" && (
        <div style={{ marginTop: 10, background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 10, padding: 10 }}>
          <div style={{ fontSize: 10.5, fontWeight: 700, textTransform: "uppercase", color: "var(--text-muted)", marginBottom: 8 }}>
            💵 Facturation de cette tâche <span style={{ fontWeight: 400, textTransform: "none" }}>— ne dépend pas du poinçon</span>
          </div>
          <label style={etiquetteChamp}>Description</label>
          <input
            value={editDescriptionFacturation}
            onChange={(e) => setEditDescriptionFacturation(e.target.value)}
            placeholder="Ex. Remorquage aller-retour"
            style={{ ...champPetit, width: "100%", marginBottom: 8 }}
          />
          <div style={{ display: "flex", gap: 8, alignItems: "flex-end", flexWrap: "wrap" }}>
            <div>
              <label style={etiquetteChamp}>Prix unitaire</label>
              <div style={{ position: "relative", width: 110 }}>
                <input
                  type="number" min={0} step="0.01" inputMode="decimal" value={editPrixFacturation}
                  onChange={(e) => setEditPrixFacturation(e.target.value)}
                  placeholder="0,00" style={{ ...champPetit, paddingRight: 22, textAlign: "right" }}
                />
                <span style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", fontSize: 12, color: "var(--text-muted)", pointerEvents: "none" }}>$</span>
              </div>
            </div>
            <span style={{ fontSize: 13, color: "var(--text-muted)", paddingBottom: 6 }}>×</span>
            <div>
              <label style={etiquetteChamp}>Qté</label>
              <input
                type="number" min={0} step="1" inputMode="decimal" value={editQteFacturation}
                onChange={(e) => setEditQteFacturation(e.target.value)}
                style={{ ...champPetit, width: 60, textAlign: "center" }}
              />
            </div>
            <div style={{ marginLeft: "auto", textAlign: "right" }}>
              <label style={etiquetteChamp}>Total</label>
              <div style={{ fontSize: 15, fontWeight: 700, paddingBottom: 4 }}>
                {argent(((parseFloat(String(editPrixFacturation).replace(",", ".")) || 0) * (parseFloat(String(editQteFacturation).replace(",", ".")) || 0)))}
              </div>
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 8, marginTop: 8 }}>
            {confirmationFacturation && <span style={{ fontSize: 11, color: "var(--success)" }}>{confirmationFacturation}</span>}
            <button onClick={sauvegarderFacturation} disabled={enCours} className="bouton-3d" style={{ fontSize: 11, fontWeight: 700, padding: "6px 12px", borderRadius: 8 }}>
              Enregistrer
            </button>
          </div>
          {erreurFacturation && <p style={{ fontSize: 11, color: "var(--danger)", marginTop: 6 }}>{erreurFacturation}</p>}
        </div>
      )}
      {verrouille && probleme.categorieRevenu && probleme.categorieRevenu !== "MAIN_OEUVRE" && (
        <div style={{ marginTop: 8, background: "var(--bg)", borderRadius: 8, padding: 8 }}>
          <div style={{ fontSize: 10, textTransform: "uppercase", color: "var(--text-muted)", marginBottom: 4 }}>💵 Facturation de cette tâche</div>
          {probleme.factureDescription && <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 4 }}>{probleme.factureDescription}</div>}
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
            <span style={{ color: "var(--text-muted)" }}>{formaterQte(probleme.factureQte ?? 1, { decimalesMax: 2 })} × {argent((probleme.facturePrixUnitaire || 0))}</span>
            <span style={{ fontWeight: 700 }}>{argent(montantLigne(probleme.factureQte ?? 1, probleme.facturePrixUnitaire || 0))}</span>
          </div>
        </div>
      )}

      {/* Horodateur propre à cette tâche — pas sur une facture comptoir
          (sauf du temps déjà entré, pour pouvoir le corriger) */}
      {!(comptoir && probleme.entreesTemps.length === 0) && <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px dashed var(--border)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: lignesTemps.length > 0 ? 6 : 0 }}>
          <span style={{ fontSize: 11, textTransform: "uppercase", color: "var(--text-muted)" }}>
            ⏱ Temps sur cette tâche · <TotalTemps heuresTerminees={heuresTerminees} debutsActifs={debutsActifs} />{(probleme.categorieRevenu && probleme.categorieRevenu !== "MAIN_OEUVRE") ? " (pour la paie — ne facture pas le client)" : tacheAuForfait(probleme) ? " (pour la paie — main-d'œuvre comprise dans le kit)" : ""}
          </span>
          {peutPoinconner && !verrouille && (
            <button
              onClick={togglePoincon}
              disabled={enCoursPoincon}
              style={{
                fontSize: 11, fontWeight: 700, padding: "5px 10px", borderRadius: 999, border: "none", cursor: "pointer",
                background: monEntreeActive ? "#3a2620" : "var(--accent)",
                color: monEntreeActive ? "var(--danger)" : "#17150f",
              }}
            >
              {monEntreeActive ? "Arrêter mon poinçon" : "Démarrer mon poinçon"}
            </button>
          )}
        </div>
        {/* Temps habituel de ce travail à l'atelier (barème appris des poinçons, lib/baremeTemps.js) */}
        {probleme.bareme?.suffisant && (
          <div title={`Derniers travaux semblables :\n${probleme.bareme.exemples.map((x) => `• ${x.description} — ${heuresLisibles(x.heures)}`).join("\n")}`}
            style={{ fontSize: 12, color: "var(--text-muted)", margin: "2px 0 6px" }}>
            📏 Temps habituel à l&apos;atelier : <strong style={{ color: "var(--text)" }}>{heuresLisibles(probleme.bareme.mediane)}</strong>
            {" "}({probleme.bareme.n} travaux, {fourchetteLisible(probleme.bareme.bas, probleme.bareme.haut)})
            {probleme.bareme.marque && <> · sur {probleme.bareme.marque.nom} : {heuresLisibles(probleme.bareme.marque.mediane)}</>}
            {heuresTerminees > probleme.bareme.haut * 1.1 && <strong style={{ display: "block", color: "#d08a12" }}>Déjà au-delà du temps habituel.</strong>}
          </div>
        )}
        {lignesTemps.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {lignesTemps.map((l) => (
              <div key={l.employe.id} style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                <span style={{ color: "var(--text-muted)" }}>{l.employe.nom}</span>
                {l.active ? (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                    <LiveTimer debut={l.active.debut} />
                    {!verrouille && peutArreterChrono && !(peutPoinconner && l.employe.id === moi) && (
                      <button onClick={() => arreterChronoEmploye(l.active)} disabled={enCours} title={`Arrêter le chrono de ${l.employe.nom}`} style={{ ...boutonTexte, color: "var(--danger)", fontWeight: 700 }}>
                        ⏹ Arrêter
                      </button>
                    )}
                    {/* Chrono oublié sur un bon déjà facturé : ses heures ne sont
                        pas sur la facture, on peut seulement l'annuler */}
                    {verrouille && peutModifier && (
                      <button onClick={() => annulerChronoOublie(l.active)} disabled={enCours} style={{ ...boutonTexte, color: "var(--danger)" }}>
                        Annuler ce chrono
                      </button>
                    )}
                  </span>
                ) : <span style={{ fontWeight: 600 }}>{fmtHeures(l.termine)}</span>}
              </div>
            ))}
          </div>
        )}

        {/* Liste détaillée de chaque entrée (terminée), modifiable/supprimable par la secrétaire/gérant */}
        {peutModifier && probleme.entreesTemps.some((t) => t.fin) && (
          <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 4 }}>
            {probleme.entreesTemps.filter((t) => t.fin).map((t) => (
              <div key={t.id} style={{ background: "var(--bg)", borderRadius: 6, padding: "6px 8px" }}>
                {entreeEnEdition === t.id ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <span style={{ fontSize: 10.5, color: "var(--text-muted)" }}>{t.employe.nom}</span>
                    <input type="datetime-local" max="9999-12-31T23:59" value={editDebut} onChange={(e) => setEditDebut(e.target.value)} style={champPetit} />
                    <input type="datetime-local" max="9999-12-31T23:59" value={editFin} onChange={(e) => setEditFin(e.target.value)} style={champPetit} />
                    <div style={{ display: "flex", gap: 6 }}>
                      <button onClick={() => sauvegarderEditionTemps(t.id)} disabled={enCours} style={{ ...boutonTexte, color: "var(--accent)" }}>✓ Sauvegarder</button>
                      <button onClick={() => setEntreeEnEdition(null)} style={boutonTexte}>Annuler</button>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 10.5 }}>
                    <span style={{ color: "var(--text-muted)" }}>
                      {t.employe.nom} · {new Date(t.debut).toLocaleString("fr-CA", { dateStyle: "short", timeStyle: "short" })} → {new Date(t.fin).toLocaleTimeString("fr-CA", { timeStyle: "short" })} ({fmtHeures(dureeHeures(t.debut, t.fin))})
                    </span>
                    {!verrouille && (
                      <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                        <button onClick={() => { setEntreeEnEdition(t.id); setEditDebut(versInputLocal(t.debut)); setEditFin(versInputLocal(t.fin)); }} style={boutonTexte}>✏️</button>
                        <button onClick={() => supprimerEntreeTemps(t.id)} style={{ ...boutonTexte, color: "var(--danger)" }}>✕</button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Ajouter du temps manuellement — pour un employé qui a oublié de poinçonner */}
        {peutModifier && !verrouille && employes && employes.length > 0 && (
          <div style={{ marginTop: 8 }}>
            {afficherTempsManuel ? (
              <div style={{ background: "var(--bg)", borderRadius: 8, padding: 8, display: "flex", flexDirection: "column", gap: 6 }}>
                <select value={empChoisi} onChange={(e) => setEmpChoisi(e.target.value)} style={champPetit}>
                  <option value="">Choisir un employé…</option>
                  {employes.map((e) => <option key={e.id} value={e.id}>{e.nom}</option>)}
                </select>
                <input type="datetime-local" max="9999-12-31T23:59" value={debutManuel} onChange={(e) => setDebutManuel(e.target.value)} style={champPetit} />
                <input type="datetime-local" max="9999-12-31T23:59" value={finManuel} onChange={(e) => setFinManuel(e.target.value)} style={champPetit} />
                {erreurTempsManuel && <p style={{ fontSize: 10.5, color: "var(--danger)" }}>{erreurTempsManuel}</p>}
                <div style={{ display: "flex", gap: 6 }}>
                  <button onClick={ajouterTempsManuel} disabled={enCours} style={{ ...boutonTexte, color: "var(--accent)" }}>✓ Ajouter</button>
                  <button onClick={() => setAfficherTempsManuel(false)} style={boutonTexte}>Annuler</button>
                </div>
              </div>
            ) : (
              <button onClick={() => setAfficherTempsManuel(true)} style={{ ...boutonAjoutLigneTexte }}>
                + Attribuer du temps manuellement (employé oublié de poinçonner)
              </button>
            )}
          </div>
        )}
      </div>}

      {/* Photos */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 10 }}>
        <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{probleme.photos.length} photo(s)</span>
        {!verrouille && <BoutonPhoto onFichiers={gererFichiersPhoto} enCours={envoiPhoto} />}
      </div>
      {erreurPhoto && <p style={{ color: "var(--danger)", fontSize: 11, marginTop: 6 }}>{erreurPhoto}</p>}
      {probleme.photos.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6, marginTop: 8 }}>
          {probleme.photos.map((p) => (
            <div key={p.id} style={{ position: "relative" }}>
              {/* Ouvre la photo en grand, comme les photos du véhicule à l'arrivée */}
              <a href={`/api/bons/${bonId}/photos/${p.id}`} target="_blank" rel="noopener noreferrer" title="Ouvrir en grand">
                <img src={`/api/bons/${bonId}/photos/${p.id}`} alt="" loading="lazy" style={{ display: "block", width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: 6, border: "1px solid var(--border)" }} />
              </a>
              {!verrouille && (
                <button
                  type="button"
                  onClick={() => supprimerPhoto(p.id)}
                  disabled={suppressionPhoto === p.id}
                  title="Supprimer cette photo"
                  aria-label="Supprimer cette photo"
                  style={{
                    position: "absolute", top: 3, right: 3, width: 22, height: 22, padding: 0, borderRadius: 999,
                    border: "none", background: "rgba(0, 0, 0, 0.65)", color: "#fff", fontSize: 13, fontWeight: 700,
                    lineHeight: "22px", cursor: "pointer",
                  }}
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {peutModifier && !piecesEnHaut && (
        <PiecesBon
          titre="Pièces pour cette tâche" style={{ marginTop: 12, paddingTop: 10, borderTop: "1px dashed var(--border)" }}
          bonId={bonId} problemeId={probleme.id} pieces={probleme.pieces} inventaire={inventaire} fournisseurs={fournisseurs}
          peutCommander={peutCommander} verrouille={verrouille} onRechercherPieces={onRechercherPieces} onRafraichir={onRafraichir}
        />
      )}
    </div>
  );
}

// « 3 en stock », ou pour un kit (lib/kits.js) : combien le stock permet d'en faire
// Pièces listées d'un coup dans le choix de pièce : l'inventaire peut en
// compter des milliers, et la recherche trouve les autres
const MAX_SUGGESTIONS_PIECES = 50;

function libelleStock(p) {
  if (!p.estKit) return `${formaterQte(p.qte)} en stock${p.fraction ? " · au dixième" : ""}`;
  return p.qte >= 999 ? "kit" : `kit · ${p.qte} possible${p.qte > 1 ? "s" : ""}`;
}

// Pièces d'un bon : liste (modifier, retirer), ajout depuis l'inventaire,
// scan, et commande en B/O d'une pièce manquante. Sous chaque tâche, ou une
// seule fois en haut des tâches (profil piecesEnHautDuBon : toutes les pièces
// du bon, les nouvelles rattachées à la première tâche).
function PiecesBon({ titre, style, bonId, problemeId, pieces, inventaire, fournisseurs, peutCommander, verrouille, onRechercherPieces, onRafraichir }) {
  const [pieceChoisie, setPieceChoisie] = useState("");
  const [recherchePiece, setRecherchePiece] = useState("");
  const [afficherSuggestionsPiece, setAfficherSuggestionsPiece] = useState(false);
  const boiteRecherchePieceRef = useRef(null);
  // Sur cellulaire, le choix de pièce s'ouvre en plein écran, calé sur la
  // partie de l'écran que le clavier laisse visible (zoneVisible)
  const panneauPieceRef = useRef(null);
  const [choixPleinEcran, setChoixPleinEcran] = useState(false);
  const [zoneVisible, setZoneVisible] = useState(null);
  const [qtePiece, setQtePiece] = useState("1");
  const [erreurPiece, setErreurPiece] = useState("");
  const [confirmationPiece, setConfirmationPiece] = useState("");
  const [scannerOuvert, setScannerOuvert] = useState(false);
  const [pieceEnEdition, setPieceEnEdition] = useState(null);
  // Retour de pièce (lib/retours.js) : null (fermé) ou la liste des pièces
  // vendues au client encore retournables (chargée à l'ouverture)
  const [retournables, setRetournables] = useState(null);
  const [choixRetour, setChoixRetour] = useState({}); // id de la ligne vendue → { qte, defectueuse }
  const [editPrix, setEditPrix] = useState("");
  const [editQte, setEditQte] = useState("");
  const [enCours, setEnCours] = useState(false);

  // Qui peut commander voit aussi les pièces sans stock : elles s'ajoutent en
  // B/O avec une commande au fournisseur (commanderEnBo)
  // (pas un kit : ce sont ses pièces qui se commandent)
  // Profil stockNegatifBons : toutes les pièces, même sans stock (le stock
  // tombe en négatif)
  const piecesDisponibles = inventaire.filter((p) => p.qte > 0 || CLIENT.stockNegatifBons || (peutCommander && !p.estKit));
  const [commandeBo, setCommandeBo] = useState(null); // { fournisseurId, qteCommande } : confirmation de commande en B/O ouverte
  // Recherche par nom ou numéro de pièce — l'inventaire peut être long
  const qPiece = recherchePiece.trim().toLowerCase();
  const suggestionsPieces = qPiece
    ? piecesDisponibles.filter((p) => pieceCorrespond(p, qPiece))
    : piecesDisponibles;
  const pieceSelectionnee = piecesDisponibles.find((p) => p.id === pieceChoisie);
  // Pièce vendue en fraction (lib/quantites.js) : quantité au dixième (0,5 tube)
  const enFraction = !!pieceSelectionnee?.fraction && !pieceSelectionnee?.estKit;
  const qteSaisie = qteOuMinimum(qtePiece, enFraction);

  useEffect(() => {
    function surClicExterieur(e) {
      if (panneauPieceRef.current?.contains(e.target)) return;
      if (boiteRecherchePieceRef.current && !boiteRecherchePieceRef.current.contains(e.target)) {
        setAfficherSuggestionsPiece(false);
      }
    }
    document.addEventListener("mousedown", surClicExterieur);
    return () => document.removeEventListener("mousedown", surClicExterieur);
  }, []);

  // Choix de pièce en plein écran : la page derrière ne défile plus, et le
  // panneau suit la zone visible — le clavier du téléphone ne cache ni le
  // champ de recherche ni la liste.
  const pleinEcranOuvert = afficherSuggestionsPiece && choixPleinEcran;
  useEffect(() => {
    if (!pleinEcranOuvert) return;
    const vv = window.visualViewport;
    function mesurer() {
      // « Texte plus gros » (zoom du body, globals.css) grossit aussi le panneau
      const zoom = parseFloat(getComputedStyle(document.body).zoom) || 1;
      setZoneVisible({
        haut: (vv?.offsetTop || 0) / zoom,
        hauteur: (vv?.height || window.innerHeight) / zoom,
      });
    }
    mesurer();
    vv?.addEventListener("resize", mesurer);
    vv?.addEventListener("scroll", mesurer);
    const defilement = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      vv?.removeEventListener("resize", mesurer);
      vv?.removeEventListener("scroll", mesurer);
      document.body.style.overflow = defilement;
    };
  }, [pleinEcranOuvert]);

  function basculerChoixPiece() {
    setChoixPleinEcran(window.matchMedia("(max-width: 699px)").matches);
    setAfficherSuggestionsPiece((v) => !v);
    setRecherchePiece("");
  }

  function choisirPiece(p) {
    setPieceChoisie(p.id);
    // Une pièce à l'unité n'accepte pas 0,5 : on revient à un nombre entier
    if (!p.fraction || p.estKit) setQtePiece((q) => String(qteOuMinimum(q, false)));
    setCommandeBo(null);
    setRecherchePiece("");
    setAfficherSuggestionsPiece(false);
  }
  // Un scan choisit la pièce ; la quantité reste à confirmer avec « + ».
  function scanDetecte(texte) {
    setScannerOuvert(false);
    setErreurPiece("");
    setConfirmationPiece("");
    const { piece, code, parEtiquette } = trouverPieceParScan(inventaire, texte);
    if (!piece) {
      setErreurPiece(parEtiquette
        ? "Cette pièce est désactivée ou n'existe plus dans l'inventaire."
        : `Code « ${code} » inconnu — associe-le à une pièce dans Inventaire (📷 Scanner une pièce).`);
      return;
    }
    if (piece.qte <= 0 && !CLIENT.stockNegatifBons && (!peutCommander || piece.estKit)) {
      setErreurPiece(piece.estKit ? `${piece.nom} : pas assez de pièces en stock pour faire ce kit.` : `${piece.nom} : rupture de stock (0 en stock).`);
      return;
    }
    choisirPiece(piece);
    setConfirmationPiece(`${piece.nom} trouvée — ajuste la quantité, puis +`);
  }
  const totalLigne = pieces.reduce((s, l) => s + montantLigne(l.qte, l.prix), 0);

  async function sauvegarderEditionPiece(pieceUtiliseeId) {
    setErreurPiece("");
    setEnCours(true);
    const res = await fetch(`/api/bons/${bonId}/pieces/${pieceUtiliseeId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prix: editPrix, qte: String(editQte).replace(",", ".") }),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreurPiece(data.erreur || "Erreur lors de la modification.");
      return;
    }
    setPieceEnEdition(null);
    onRafraichir();
  }

  async function ajouterPiece() {
    setErreurPiece("");
    setConfirmationPiece("");
    if (!pieceChoisie) return;
    // Pas assez en stock : proposer de commander le reste et le mettre en B/O
    if (!CLIENT.stockNegatifBons && peutCommander && pieceSelectionnee && !pieceSelectionnee.estKit && qteSaisie > arrondirQte(pieceSelectionnee.qte)) {
      const habituel = [pieceSelectionnee.fournisseurId, ...(pieceSelectionnee.fournisseurs || []).map((f) => f.fournisseurId)]
        .find((id) => id && fournisseurs.some((f) => f.id === id));
      // Le fournisseur vend des unités entières : 0,3 qui manque → 1 à commander
      const manque = Math.ceil(arrondirQte(qteSaisie - Math.max(0, pieceSelectionnee.qte)) - 1e-9);
      // Déjà en commande ailleurs ? La B/O peut attendre cette commande-là
      // plutôt que d'en commander une de plus
      const pieceId = pieceSelectionnee.id;
      setCommandeBo({ fournisseurId: habituel || "", qteCommande: String(manque), enCommande: null, pieceId });
      const res = await fetch(`/api/bons/${bonId}/pieces/commander?pieceId=${encodeURIComponent(pieceId)}`);
      const data = res.ok ? await res.json().catch(() => ({})) : {};
      setCommandeBo((c) => (c && c.pieceId === pieceId ? { ...c, enCommande: data.commandes || [] } : c));
      return;
    }
    setEnCours(true);
    const res = await fetch(`/api/bons/${bonId}/pieces`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ problemeId: problemeId, pieceId: pieceChoisie, qte: qteSaisie }),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreurPiece(data.erreur || "Erreur lors de l'ajout.");
      return;
    }
    setPieceChoisie("");
    setRecherchePiece("");
    setQtePiece("1");
    setConfirmationPiece(pieceSelectionnee?.estKit ? "Kit ajouté — ses pièces sont déduites de l'inventaire ✓" : "Pièce ajoutée et déduite de l'inventaire ✓");
    onRafraichir();
    setTimeout(() => setConfirmationPiece(""), 2500);
  }

  // B/O sur une commande ouverte qui en attend déjà assez : rien de plus n'est commandé
  async function reserverSurCommande(commande) {
    setErreurPiece("");
    setEnCours(true);
    const res = await fetch(`/api/bons/${bonId}/pieces/commander`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ problemeId, pieceId: pieceChoisie, qte: qteSaisie, commandeId: commande.id }),
    });
    setEnCours(false);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErreurPiece(data.erreur || "Erreur lors de la mise en B/O.");
      return;
    }
    setCommandeBo(null);
    setPieceChoisie("");
    setRecherchePiece("");
    setQtePiece("1");
    setConfirmationPiece(`${data.enStock > 0 ? `${formaterQte(data.enStock)} sortie(s) du stock, ` : ""}${formaterQte(data.aCommander)} en B/O — attend(ent) la commande ${data.numero}, rien de plus commandé ✓`);
    onRafraichir();
    setTimeout(() => setConfirmationPiece(""), 4000);
  }

  async function commanderEnBo() {
    setErreurPiece("");
    if (!commandeBo?.fournisseurId) {
      setErreurPiece("Choisis le fournisseur chez qui commander.");
      return;
    }
    setEnCours(true);
    const res = await fetch(`/api/bons/${bonId}/pieces/commander`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ problemeId: problemeId, pieceId: pieceChoisie, qte: qteSaisie, qteCommande: parseInt(commandeBo.qteCommande) || undefined, fournisseurId: commandeBo.fournisseurId }),
    });
    setEnCours(false);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErreurPiece(data.erreur || "Erreur lors de la commande.");
      return;
    }
    setCommandeBo(null);
    setPieceChoisie("");
    setRecherchePiece("");
    setQtePiece("1");
    setConfirmationPiece(`${data.enStock > 0 ? `${formaterQte(data.enStock)} sortie(s) du stock, ` : ""}${formaterQte(data.aCommander)} en B/O — ${data.qteCommande} ajoutée(s) à la commande ${data.numero} ✓`);
    onRafraichir();
    setTimeout(() => setConfirmationPiece(""), 4000);
  }

  async function retirerPiece(pieceUtiliseeId) {
    setErreurPiece("");
    setEnCours(true);
    const res = await fetch(`/api/bons/${bonId}/pieces/${pieceUtiliseeId}`, { method: "DELETE" });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreurPiece(data.erreur || "Erreur lors du retrait.");
      return;
    }
    onRafraichir();
  }

  async function ouvrirRetours() {
    setErreurPiece("");
    setRetournables([]);
    setChoixRetour({});
    const res = await fetch(`/api/bons/${bonId}/retours`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setErreurPiece(data.erreur || "Erreur."); setRetournables(null); return; }
    setRetournables(data.pieces);
  }

  async function retourner(r) {
    const choix = choixRetour[r.id] || {};
    const qte = Math.min(r.qteRetournable, qteOuMinimum(choix.qte, !!r.fraction));
    setErreurPiece("");
    setEnCours(true);
    // Pièce hors inventaire : elle va sur une fiche d'inventaire (nouvelle ou existante)
    const horsInventaire = r.type === "HORS_INVENTAIRE";
    const fiche = choix.pieceId ? { pieceId: choix.pieceId } : { nouvelle: { nom: choix.nom ?? r.nom, numero: choix.numero || "" } };
    const res = await fetch(`/api/bons/${bonId}/retours`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(horsInventaire
        ? { type: "HORS_INVENTAIRE", ligneOrigineId: r.id, qte, defectueuse: !!choix.defectueuse, fiche }
        : { problemeId, ligneOrigineId: r.id, qte, defectueuse: !!choix.defectueuse }),
    });
    setEnCours(false);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setErreurPiece(data.erreur || "Erreur lors du retour."); return; }
    setRetournables(null);
    setConfirmationPiece(choix.defectueuse ? "Retour ajouté — pièce défectueuse, pas remise en stock ✓" : horsInventaire ? "Retour ajouté — pièce mise en inventaire ✓ (section Pièces)" : "Retour ajouté — pièce remise en stock ✓");
    onRafraichir();
    setTimeout(() => setConfirmationPiece(""), 3000);
  }

  return (
    <div style={style}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
        <span style={{ fontSize: 11, textTransform: "uppercase", color: "var(--text-muted)" }}>{titre}</span>
        {Math.abs(totalLigne) > 0.005 && <span style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)" }}>{argent(totalLigne)}</span>}
      </div>

      {pieces.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 8 }}>
          {pieces.map((l) => (
            <div key={l.id} style={{ background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 8, padding: "6px 10px" }}>
              {pieceEnEdition === l.id ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <span style={{ fontSize: 12 }}>{l.piece.nom}</span>
                  <div style={{ display: "flex", gap: 6 }}>
                    <input type="number" {...attributsChampQte(l.piece?.fraction && !l.kit)} value={editQte} onChange={(e) => setEditQte(e.target.value)} placeholder="Qté" style={{ ...champPetit, width: 60 }} />
                    <input type="number" min={0} step="0.01" value={editPrix} onChange={(e) => setEditPrix(e.target.value)} placeholder="Prix" style={{ ...champPetit, flex: 1 }} />
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button onClick={() => sauvegarderEditionPiece(l.id)} disabled={enCours} style={{ ...boutonTexte, color: "var(--accent)" }}>✓ Sauvegarder</button>
                    <button onClick={() => setPieceEnEdition(null)} style={boutonTexte}>Annuler</button>
                  </div>
                </div>
              ) : (
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13 }}>
                      {l.bo && <span title="Commandée, pas encore reçue" style={{ fontSize: 10, fontWeight: 700, color: "#D9822B", border: "1px solid #D9822B", borderRadius: 4, padding: "0 4px", marginRight: 6 }}>B/O</span>}
                      {l.retourDeId && <span title="Pièce rapportée par le client" style={{ fontSize: 10, fontWeight: 700, color: "var(--success)", border: "1px solid var(--success)", borderRadius: 4, padding: "0 4px", marginRight: 6 }}>↩ RETOUR</span>}
                      {l.piece.nom}
                      {l.piece.numero && <span style={{ fontSize: 11, color: "var(--text-muted)", fontFamily: "monospace" }}> · #{l.piece.numero}</span>}
                    </div>
                    <div style={{ fontSize: 10.5, color: "var(--text-muted)" }}>
                      {formaterQte(l.qte)} × {argent(l.prix)}
                      {/* Profil coutantPiecesBon : coûtant unitaire de la ligne (figé à la sortie du stock ; pièce en B/O ou
                          ligne ancienne : celui de la pièce) — à l'écran seulement, jamais sur la facture */}
                      {CLIENT.coutantPiecesBon && (l.coutant ?? l.piece?.coutant) != null && ` · coûtant ${argent(l.coutant ?? l.piece.coutant)}`}
                      {l.bo ? " · en commande, pas encore reçue" : ""}
                      {l.retourDeId && ` · facture ${l.retourFacture}${l.defectueuse ? " · défectueuse, pas remise en stock" : " · remise en stock"}`}
                    </div>
                    {l.kit && <div style={{ fontSize: 10.5, color: "var(--text-muted)" }}>Kit, par unité : {libelleContenuKit(l.kit)}</div>}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                    <span style={{ fontSize: 12, fontWeight: 600 }}>{argent((montantLigne(l.qte, l.prix)))}</span>
                    {!verrouille && (
                      <>
                        {!l.retourDeId && <button onClick={() => { setPieceEnEdition(l.id); setEditPrix(String(l.prix)); setEditQte(String(l.qte)); }} style={boutonTexte}>✏️</button>}
                        <button onClick={() => retirerPiece(l.id)} style={boutonTexte}>✕</button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {!verrouille && (
        <div className="ajout-piece" style={{ display: "flex", gap: 6 }}>
          <button type="button" onClick={() => setScannerOuvert(true)} title="Scanner une pièce" style={{ ...boutonAjout, padding: "0 10px", fontSize: 15 }}>📷</button>
          {scannerOuvert && <ScannerCodeBarres titre="Scanner une pièce pour ce bon" onDetecte={scanDetecte} onFermer={() => setScannerOuvert(false)} />}
          {onRechercherPieces && (
            <button type="button" onClick={onRechercherPieces} title="Rechercher la pièce chez les fournisseurs (web)" style={{ ...boutonAjout, padding: "0 10px", fontSize: 15 }}>🔎</button>
          )}
          <div ref={boiteRecherchePieceRef} className="ajout-piece-choix" style={{ position: "relative", flex: 1, minWidth: 0 }}>
            <button
              type="button"
              onClick={basculerChoixPiece}
              style={{ ...champStyle, width: "100%", boxSizing: "border-box", fontSize: 12, padding: "7px 8px", textAlign: "left", cursor: "pointer", display: "flex", justifyContent: "space-between", gap: 6 }}
            >
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: pieceSelectionnee ? "var(--text)" : "var(--text-muted)" }}>
                {pieceSelectionnee ? `${pieceSelectionnee.nom} — ${libelleStock(pieceSelectionnee)}` : "Choisir une pièce…"}
              </span>
              <span style={{ color: "var(--text-muted)" }}>▾</span>
            </button>
            {afficherSuggestionsPiece && (() => {
              const pe = choixPleinEcran;
              const champRecherche = (
                <input
                  autoFocus
                  value={recherchePiece}
                  onChange={(e) => setRecherchePiece(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setAfficherSuggestionsPiece(false);
                    if (e.key === "Enter" && suggestionsPieces.length > 0) { e.preventDefault(); choisirPiece(suggestionsPieces[0]); }
                  }}
                  placeholder="🔍 Rechercher (nom ou numéro)…"
                  enterKeyHint="search" autoComplete="off" autoCorrect="off"
                  style={pe
                    ? { ...champStyle, minWidth: 0, fontSize: 16, padding: "11px 12px" }
                    : { ...champStyle, width: "100%", boxSizing: "border-box", fontSize: 12, padding: "6px 8px" }}
                />
              );
              const liste = (
                <>
                  {suggestionsPieces.length === 0 ? (
                    <div style={{ padding: pe ? "14px" : "8px 10px", fontSize: pe ? 14 : 12, color: "var(--text-muted)" }}>{peutCommander || CLIENT.stockNegatifBons ? "Aucune pièce trouvée" : "Aucune pièce en stock trouvée"}</div>
                  ) : suggestionsPieces.slice(0, MAX_SUGGESTIONS_PIECES).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => choisirPiece(p)}
                      style={{ display: "block", width: "100%", textAlign: "left", padding: pe ? "13px 14px" : "7px 10px", background: p.id === pieceChoisie ? "var(--surface-2, rgba(127,127,127,0.12))" : "none", border: "none", borderBottom: "1px solid var(--border)", color: "var(--text)", fontSize: pe ? 15 : 12, cursor: "pointer" }}
                    >
                      {p.nom} — <span style={p.qte <= 0 ? { color: "#D9822B" } : undefined}>{p.qte <= 0 ? (CLIENT.stockNegatifBons ? `${p.estKit ? "kit · " : ""}${formaterQte(p.qte)} en stock` : "0 en stock · à commander") : libelleStock(p)}</span>
                      {p.numero && <span style={{ fontSize: pe ? 13 : 11, color: "var(--text-muted)" }}> · #{p.numero}</span>}
                    </button>
                  ))}
                  {suggestionsPieces.length > MAX_SUGGESTIONS_PIECES && (
                    <div style={{ padding: pe ? "12px 14px" : "8px 10px", fontSize: pe ? 13 : 11.5, color: "var(--text-muted)" }}>
                      … et {suggestionsPieces.length - MAX_SUGGESTIONS_PIECES} autres — tape un nom ou un numéro pour préciser.
                    </div>
                  )}
                </>
              );
              if (!pe) {
                return (
                  <div style={{ position: "absolute", top: "100%", left: 0, right: 0, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, zIndex: 10, marginTop: 2, overflow: "hidden" }}>
                    <div style={{ padding: 6, borderBottom: "1px solid var(--border)" }}>{champRecherche}</div>
                    <div style={{ maxHeight: 260, overflowY: "auto" }}>{liste}</div>
                  </div>
                );
              }
              return createPortal(
                <div
                  ref={panneauPieceRef} role="dialog" aria-modal="true" aria-label="Choisir une pièce"
                  style={{
                    position: "fixed", left: 0, right: 0, top: zoneVisible?.haut ?? 0, height: zoneVisible ? zoneVisible.hauteur : "100dvh",
                    zIndex: 1000, background: "var(--bg)", color: "var(--text)", display: "flex", flexDirection: "column",
                  }}
                >
                  <div style={{ padding: "calc(10px + env(safe-area-inset-top)) 12px 10px", borderBottom: "1px solid var(--border)", background: "var(--surface)" }}>
                    <div style={{ fontSize: 11, textTransform: "uppercase", color: "var(--text-muted)", marginBottom: 6 }}>Choisir une pièce</div>
                    <div style={{ display: "flex", gap: 8 }}>
                      {champRecherche}
                      <button type="button" onClick={() => setAfficherSuggestionsPiece(false)} style={{ ...boutonAjout, padding: "0 14px", fontSize: 14, color: "var(--text)" }}>Fermer</button>
                    </div>
                  </div>
                  <div style={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", WebkitOverflowScrolling: "touch" }}>{liste}</div>
                </div>,
                document.body
              );
            })()}
          </div>
          <input
            type="number" {...attributsChampQte(enFraction)} value={qtePiece}
            onChange={(e) => { setQtePiece(e.target.value); setCommandeBo(null); }}
            onBlur={() => setQtePiece(String(qteSaisie))}
            className="ajout-piece-qte" aria-label={enFraction ? "Quantité (au dixième, ex. 0,5)" : "Quantité"}
            title={enFraction ? "Se vend en fraction : 0,5 pour la moitié" : undefined}
            style={{ ...champStyle, flex: "none", width: 48, textAlign: "center", fontSize: 12, padding: "7px 4px" }}
          />
          <button onClick={ajouterPiece} disabled={!pieceChoisie || enCours} className="ajout-piece-plus" style={{ ...boutonAjout, padding: "0 12px", opacity: pieceChoisie ? 1 : 0.5 }}>+<span className="ajout-piece-libelle"> Ajouter</span></button>
        </div>
      )}
      {!verrouille && (
        retournables === null ? (
          <button type="button" onClick={ouvrirRetours} style={{ background: "none", border: "none", color: "var(--accent)", fontSize: 11.5, fontWeight: 700, cursor: "pointer", padding: "6px 0 0" }}>
            ↩ Retour de pièce (échange, garantie)
          </button>
        ) : (
          <div style={{ marginTop: 8, padding: "10px 12px", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12, background: "var(--bg)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <strong>↩ Pièce rapportée par le client</strong>
              <button onClick={() => setRetournables(null)} aria-label="Fermer" style={boutonTexte}>✕</button>
            </div>
            <p style={{ fontSize: 11, color: "var(--text-muted)", margin: "0 0 8px" }}>
              Reprise au prix payé sur sa facture. Pour un échange, ajoute ensuite la pièce de remplacement ci-dessus.
            </p>
            {retournables.length === 0 ? (
              <p style={{ fontSize: 11.5, color: "var(--text-muted)", margin: 0 }}>Aucune pièce vendue à ce client sur une facture (hors kits et B/O).</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 320, overflowY: "auto" }}>
                {retournables.map((r) => {
                  const choix = choixRetour[r.id] || { qte: "1", defectueuse: false };
                  const changer = (champs) => setChoixRetour((c) => ({ ...c, [r.id]: { ...choix, ...champs } }));
                  return (
                    <div key={`${r.type}-${r.id}`} style={{ padding: "6px 8px", border: "1px solid var(--border)", borderRadius: 6, background: "var(--surface)" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                        <span style={{ minWidth: 0 }}>
                          {r.nom}{r.numero && <span style={{ color: "var(--text-muted)", fontSize: 11 }}> · #{r.numero}</span>}
                          {r.type === "HORS_INVENTAIRE" && <span style={{ color: "var(--text-muted)", fontSize: 10.5 }}> · hors inventaire</span>}
                        </span>
                        <strong style={{ whiteSpace: "nowrap" }}>{argent(r.prix)}</strong>
                      </div>
                      <div style={{ fontSize: 10.5, color: "var(--text-muted)" }}>
                        Facture {r.factureNumero} du {new Date(r.dateFacture).toLocaleDateString("fr-CA", { timeZone: "America/Toronto" })} · {formaterQte(r.qteRetournable)} retournable{r.qteRetournable >= 2 ? "s" : ""}{r.qteRetournable < r.qteVendue ? ` sur ${formaterQte(r.qteVendue)}` : ""}
                      </div>
                      <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 5, flexWrap: "wrap" }}>
                        <input
                          type="number" {...attributsChampQte(r.fraction)} max={r.qteRetournable} value={choix.qte}
                          onChange={(e) => changer({ qte: e.target.value })}
                          style={{ ...champStyle, width: 48, textAlign: "center", fontSize: 12, padding: "5px 4px" }}
                        />
                        <label style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11.5, cursor: "pointer", flex: 1, minWidth: 0 }}>
                          <input type="checkbox" checked={choix.defectueuse} onChange={(e) => changer({ defectueuse: e.target.checked })} />
                          Défectueuse (pas remise en stock)
                        </label>
                        <button onClick={() => retourner(r)} disabled={enCours} style={{ ...boutonAjout, padding: "5px 10px", color: "var(--accent)", fontWeight: 700 }}>↩ Retourner</button>
                      </div>
                      {r.type === "HORS_INVENTAIRE" && !choix.defectueuse && (
                        <div style={{ marginTop: 6, display: "flex", flexDirection: "column", gap: 5 }}>
                          <span style={{ fontSize: 10.5, color: "var(--text-muted)" }}>
                            Pièce gardée : elle va en inventaire au coûtant de {argent((r.coutant || 0))}.
                          </span>
                          <select
                            value={choix.pieceId || ""} onChange={(e) => changer({ pieceId: e.target.value })}
                            style={{ ...champStyle, fontSize: 12, padding: "5px 6px" }}
                          >
                            <option value="">Nouvelle fiche d&apos;inventaire</option>
                            {inventaire.filter((p) => !p.estKit).map((p) => (
                              <option key={p.id} value={p.id}>{p.numero} — {p.nom}</option>
                            ))}
                          </select>
                          {!choix.pieceId && (
                            <div style={{ display: "flex", gap: 6 }}>
                              <input
                                placeholder="Numéro (requis)" value={choix.numero || ""} onChange={(e) => changer({ numero: e.target.value })}
                                style={{ ...champStyle, width: 120, fontSize: 12, padding: "5px 6px" }}
                              />
                              <input
                                placeholder="Nom" value={choix.nom ?? r.nom} onChange={(e) => changer({ nom: e.target.value })}
                                style={{ ...champStyle, flex: 1, minWidth: 0, fontSize: 12, padding: "5px 6px" }}
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )
      )}
      {!verrouille && commandeBo && pieceSelectionnee && (() => {
        const qteVoulue = qteSaisie;
        const enStock = arrondirQte(Math.max(0, Math.min(pieceSelectionnee.qte, qteVoulue)));
        const manqueBon = arrondirQte(qteVoulue - enStock); // au dixième pour une pièce vendue en fraction
        const manque = Math.ceil(manqueBon - 1e-9); // unités entières chez le fournisseur
        const qteCommande = parseInt(commandeBo.qteCommande) || 0;
        const tropPeu = qteCommande < manque;
        const enCommande = commandeBo.enCommande || [];
        const suffisante = enCommande.find((c) => c.libre >= manqueBon);
        return (
          <div style={{ marginTop: 8, padding: "10px 12px", border: "1px solid #D9822B", borderRadius: 8, fontSize: 12 }}>
            <div style={{ marginBottom: 8 }}>
              <strong>{pieceSelectionnee.nom}</strong> : {pieceSelectionnee.qte <= 0 ? "aucune en stock" : `seulement ${formaterQte(pieceSelectionnee.qte)} en stock`}.
              {" "}Il en manque <strong>{formaterQte(manqueBon)}</strong> : passer une commande et l'ajouter au bon en <strong>B/O</strong> jusqu'à réception ?
              {enStock > 0 && <> {enStock === 1 ? "Celle en stock sort" : `${enStock < 1 ? "Le" : "Les"} ${formaterQte(enStock)} en stock ${enStock < 1 ? "sort" : "sortent"}`} tout de suite.</>}
              <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4 }}>
                Elle compte dans le total du bon ; le bon se facture une fois la commande reçue.
              </div>
            </div>
            {commandeBo.enCommande === null && (
              <div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 8 }}>Vérification des commandes en cours…</div>
            )}
            {enCommande.length > 0 && (
              <div style={{ marginBottom: 10, padding: "8px 10px", borderRadius: 8, background: "var(--surface-alt)" }}>
                <div style={{ marginBottom: 6 }}>
                  📦 <strong>Déjà en commande</strong>
                  {suffisante ? " — inutile d'en commander d'autres :" : " — pas assez de libres pour ce bon :"}
                </div>
                {enCommande.map((c) => (
                  <div key={c.id} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 4 }}>
                    <span style={{ flex: 1, minWidth: 160 }}>
                      <Link href={`/secretaire/inventaire/commandes/${c.id}`} style={{ color: "var(--accent)" }}>{c.numero}</Link>
                      {" "}· {c.fournisseur} · {STATUTS_COMMANDE[c.statut]?.label || c.statut}
                      <span style={{ color: "var(--text-muted)" }}>
                        {" "}— {c.reste} à recevoir{c.reserve > 0 ? `, ${formaterQte(c.reserve)} déjà pour d'autres bons` : ""} : <strong>{formaterQte(c.libre)}</strong> libre{c.libre >= 2 ? "s" : ""}
                      </span>
                    </span>
                    {c.libre >= manqueBon && (
                      <button onClick={() => reserverSurCommande(c)} disabled={enCours} className="bouton-3d" style={{ padding: "6px 12px", borderRadius: 8, fontSize: 12, fontWeight: 700 }}>
                        📦 B/O sur {c.numero}
                      </button>
                    )}
                  </div>
                ))}
                {suffisante && (
                  <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4 }}>
                    La pièce sort du stock à la réception de cette commande. Sinon, commande-en quand même ci-dessous.
                  </div>
                )}
              </div>
            )}
            {fournisseurs.length === 0 ? (
              <div style={{ color: "var(--text-muted)" }}>
                Aucun fournisseur au dossier — ajoute-le d'abord dans <Link href="/gerant/fournisseurs" style={{ color: "var(--accent)" }}>Fournisseurs</Link>.
              </div>
            ) : (
              <>
              <div style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 6 }}>
                <label htmlFor={`qte-commande-${problemeId}`}>Quantité à commander</label>
                <input
                  id={`qte-commande-${problemeId}`}
                  type="number" min={manque} max={999} value={commandeBo.qteCommande}
                  onChange={(e) => setCommandeBo({ ...commandeBo, qteCommande: e.target.value })}
                  style={{ ...champStyle, flex: "none", width: 64, textAlign: "center", fontSize: 12, padding: "6px 4px" }}
                />
              </div>
              <div style={{ fontSize: 11, marginBottom: 8, color: tropPeu ? "var(--danger)" : "var(--text-muted)" }}>
                {tropPeu
                  ? `Au moins ${manque} — c'est ce qui manque pour ce bon${manque !== manqueBon ? ` (${formaterQte(manqueBon)}, en unités entières)` : ""}.`
                  : qteCommande > manqueBon
                    ? `${formaterQte(manqueBon)} pour ce bon (B/O), ${formaterQte(qteCommande - manqueBon)} de plus entre(nt) en stock à la réception.`
                    : "Tout pour ce bon (B/O)."}
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                <select
                  value={commandeBo.fournisseurId}
                  onChange={(e) => setCommandeBo({ ...commandeBo, fournisseurId: e.target.value })}
                  style={{ ...champStyle, fontSize: 12, padding: "6px 8px", flex: 1, minWidth: 140 }}
                >
                  <option value="">Fournisseur…</option>
                  {fournisseurs.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
                </select>
                <button onClick={commanderEnBo} disabled={enCours || !commandeBo.fournisseurId || tropPeu || qteCommande > 999} className="bouton-3d" style={{ padding: "6px 12px", borderRadius: 8, fontSize: 12, fontWeight: 700 }}>
                  🛒 Commander en B/O
                </button>
                <button onClick={() => setCommandeBo(null)} style={boutonTexte}>Annuler</button>
              </div>
              </>
            )}
          </div>
        );
      })()}
      {erreurPiece && <p style={{ color: "var(--danger)", fontSize: 11, marginTop: 6 }}>{erreurPiece}</p>}
      {confirmationPiece && <p style={{ color: "var(--success)", fontSize: 11, marginTop: 6 }}>{confirmationPiece}</p>}
    </div>
  );
}

function LiveTimer({ debut }) {
  const [t, setT] = useState(tempsEcoule(debut));
  useEffect(() => {
    const id = setInterval(() => setT(tempsEcoule(debut)), 1000);
    return () => clearInterval(id);
  }, [debut]);
  return <span style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)", fontFamily: "monospace" }}>{t}</span>;
}

// Total des heures poinçonnées sur une tâche, tous employés confondus —
// les poinçons en cours y sont comptés et le total avance avec eux
function TotalTemps({ heuresTerminees, debutsActifs }) {
  const [maintenant, setMaintenant] = useState(() => Date.now());
  const enCours = debutsActifs.length > 0;
  useEffect(() => {
    if (!enCours) return;
    const id = setInterval(() => setMaintenant(Date.now()), 1000);
    return () => clearInterval(id);
  }, [enCours]);
  const heuresEnCours = debutsActifs.reduce((s, debut) => s + Math.max(0, maintenant - new Date(debut).getTime()) / 3600000, 0);
  return (
    <span style={{ textTransform: "none", fontWeight: 700, color: enCours ? "var(--accent)" : "var(--text)" }}>
      {fmtHeures(heuresTerminees + heuresEnCours)}
    </span>
  );
}

function StatutFacturePill({ statut }) {
  const couleurs = { IMPAYEE: "#C9A227", PAYEE: "#6FA96B", ANNULEE: "#C15B4A" };
  const labels = { IMPAYEE: "Impayée", PAYEE: "Payée", ANNULEE: "Annulée" };
  const c = couleurs[statut];
  return (
    <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 9px", borderRadius: 999, background: `${c}22`, color: c }}>
      {labels[statut]}
    </span>
  );
}

// Notes des travaux d'une tâche — enregistrées en quittant le champ,
// imprimées sous la tâche sur la facture quand elles sont remplies.
function NotesTache({ bonId, probleme, modifiable, onRafraichir }) {
  const [valeur, setValeur] = useState(probleme.notes || "");
  const [etat, setEtat] = useState(""); // "" | "enregistrement" | "ok" | message d'erreur
  const refZone = useRef(null);

  useEffect(() => {
    const z = refZone.current;
    if (z) { z.style.height = "auto"; z.style.height = `${z.scrollHeight}px`; }
  }, [valeur]);

  async function enregistrer() {
    if ((probleme.notes || "") === valeur.trim()) return;
    setEtat("enregistrement");
    const res = await fetch(`/api/bons/${bonId}/problemes/${probleme.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notes: valeur }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setEtat(data.erreur || "Erreur lors de l'enregistrement.");
      return;
    }
    setEtat("ok");
    onRafraichir();
    setTimeout(() => setEtat(""), 2000);
  }

  if (!modifiable) {
    if (!probleme.notes) return null;
    return (
      <div style={{ marginTop: 6, fontSize: 12.5, color: "var(--text-muted)", whiteSpace: "pre-wrap", borderLeft: "2px solid var(--border)", paddingLeft: 8 }}>
        {probleme.notes}
      </div>
    );
  }

  return (
    <div style={{ marginTop: 6 }}>
      <textarea
        ref={refZone}
        rows={1}
        value={valeur}
        onChange={(e) => setValeur(e.target.value)}
        onBlur={enregistrer}
        placeholder="📝 Notes des travaux — décrire ce qui a été fait (imprimé sur la facture)"
        style={{
          width: "100%", boxSizing: "border-box", resize: "none", overflow: "hidden", minHeight: 32,
          padding: "7px 9px", borderRadius: 8, border: "1px dashed var(--border)", background: "var(--bg)",
          color: "var(--text)", fontSize: 12.5, fontFamily: "inherit", lineHeight: 1.4,
        }}
      />
      {etat && (
        <div style={{ fontSize: 10.5, marginTop: 2, color: etat === "ok" ? "var(--success)" : etat === "enregistrement" ? "var(--text-muted)" : "var(--danger)" }}>
          {etat === "ok" ? "Notes enregistrées ✓" : etat === "enregistrement" ? "Enregistrement…" : etat}
        </div>
      )}
    </div>
  );
}

// Nom du client du bon, avec « Changer » pour corriger un mauvais choix
// (clients : la liste offerte, vide si le bon n'est plus modifiable)
function ClientBon({ bon, clients, peutModifierNom }) {
  const router = useRouter();
  const [edition, setEdition] = useState(false);
  // Nom corrigé pour ce bon seulement (bon.clientNomAffiche)
  const [editionNom, setEditionNom] = useState(false);
  const [nom, setNom] = useState(nomClientBon(bon));

  async function enregistrerNom() {
    const nouveau = nom.trim();
    if (nouveau === nomClientBon(bon)) { setEditionNom(false); return; }
    const message = nouveau && nouveau !== bon.client.nom
      ? `Êtes-vous certain de changer le nom du client pour « ${nouveau} » ?\n\nSeulement sur ce bon et sa facture : le dossier du client (${bon.client.nom}), le véhicule et le reste ne changent pas.`
      : `Êtes-vous certain de remettre le nom du dossier (« ${bon.client.nom} ») sur ce bon ?`;
    if (!confirm(message)) return;
    setErreur("");
    setEnCours(true);
    const res = await fetch(`/api/bons/${bon.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientNomAffiche: nouveau }),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreur(data.erreur || "Erreur.");
      return;
    }
    setEditionNom(false);
    router.refresh();
  }
  const [recherche, setRecherche] = useState("");
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);

  const q = recherche.trim().toLowerCase();
  const chiffres = q.replace(/\D/g, "");
  const suggestions = q
    ? clients.filter((c) => c.id !== bon.clientId && (
        correspondRecherche(q, c.nom, c.numero)
        || (chiffres.length >= 3 && c.telephone?.replace(/\D/g, "").includes(chiffres))
      )).slice(0, 8)
    : [];

  async function choisir(c) {
    if (!confirm(`Changer le client du bon #${bon.numero} pour ${c.nom} ?`)) return;
    setErreur("");
    setEnCours(true);
    const res = await fetch(`/api/bons/${bon.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId: c.id }),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreur(data.erreur || "Erreur.");
      return;
    }
    setEdition(false);
    setRecherche("");
    router.refresh();
  }

  return (
    <div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
        {editionNom ? (
          <span style={{ display: "flex", gap: 6, alignItems: "center", margin: "4px 0", flexWrap: "wrap" }}>
            <input
              value={nom} onChange={(e) => setNom(e.target.value)} autoFocus disabled={enCours}
              onKeyDown={(e) => { if (e.key === "Enter") enregistrerNom(); if (e.key === "Escape") { setEditionNom(false); setNom(nomClientBon(bon)); } }}
              placeholder={bon.client.nom} className="champ" style={{ fontSize: 15, fontWeight: 700, padding: "5px 8px", maxWidth: 260 }}
            />
            <button onClick={enregistrerNom} disabled={enCours} style={{ fontSize: 11, fontWeight: 700, color: "var(--accent)", background: "none", border: "none", cursor: "pointer" }}>Enregistrer</button>
            <button onClick={() => { setEditionNom(false); setNom(nomClientBon(bon)); }} style={{ fontSize: 11, color: "var(--text-muted)", background: "none", border: "none", cursor: "pointer" }}>Annuler</button>
          </span>
        ) : (
          <h1 style={{ fontSize: 19, margin: 0, lineHeight: 1.3 }}>{nomClientBon(bon)}</h1>
        )}
        {peutModifierNom && !editionNom && !edition && (
          <button onClick={() => { setNom(nomClientBon(bon)); setEditionNom(true); }} style={{ fontSize: 11, color: "var(--accent)", background: "none", border: "none", cursor: "pointer", padding: 0 }}>
            ✏️ Modifier le nom
          </button>
        )}
        {clients.length > 0 && !edition && !editionNom && (
          <button onClick={() => setEdition(true)} style={{ fontSize: 11, color: "var(--accent)", background: "none", border: "none", cursor: "pointer", padding: 0 }}>
            Changer de client
          </button>
        )}
      </div>
      {edition && (
        <div style={{ margin: "2px 0 8px", maxWidth: 360 }}>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <input
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Escape") setEdition(false); }}
              placeholder="🔍 Nom, numéro ou téléphone du client…"
              autoFocus disabled={enCours}
              className="champ" style={{ flex: 1, fontSize: 12, padding: "6px 8px" }}
            />
            <button onClick={() => { setEdition(false); setRecherche(""); setErreur(""); }} style={{ fontSize: 11, color: "var(--text-muted)", background: "none", border: "none", cursor: "pointer" }}>Annuler</button>
          </div>
          {suggestions.length > 0 && (
            <div style={{ marginTop: 4, border: "1px solid var(--border)", borderRadius: 8, background: "var(--surface)", overflow: "hidden" }}>
              {suggestions.map((c) => (
                <button
                  key={c.id} type="button" onClick={() => choisir(c)} disabled={enCours}
                  style={{ display: "block", width: "100%", textAlign: "left", padding: "7px 10px", background: "none", border: "none", borderBottom: "1px solid var(--border)", color: "var(--text)", fontSize: 12, cursor: "pointer" }}
                >
                  {c.nom}
                  <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{[c.numero, c.telephone].filter(Boolean).map((x) => ` · ${x}`).join("")}</span>
                </button>
              ))}
            </div>
          )}
          {q && suggestions.length === 0 && (
            <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4 }}>
              Aucun client trouvé — <Link href="/secretaire/clients" style={{ color: "var(--accent)" }}>créer le dossier</Link> d'abord.
            </div>
          )}
          <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4 }}>
            Le véhicule du bon devient celui du nouveau client s'il n'en a qu'un ; sinon, à choisir.
          </div>
          {erreur && <p style={{ fontSize: 11, color: "var(--danger)", marginTop: 4 }}>{erreur}</p>}
        </div>
      )}
      {/* Nom corrigé sur ce bon : rappel du nom au dossier */}
      {bon.clientNomAffiche && !editionNom && (
        <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: -2 }}>Nom sur ce bon seulement — dossier : {bon.client.nom}</div>
      )}
      {editionNom && (
        <div style={{ fontSize: 11, color: "var(--text-muted)" }}>Change le nom sur ce bon et sa facture seulement. Vide = nom du dossier ({bon.client.nom}).</div>
      )}
      {editionNom && erreur && <p style={{ fontSize: 11, color: "var(--danger)", marginTop: 4 }}>{erreur}</p>}
    </div>
  );
}

// Journée où le bon est planifié — modifiable tant qu'il n'est pas facturé
// Véhicule sur lequel porte le bon, choisi parmi ceux du dossier client
function VehiculeBon({ bon, modifiable }) {
  const router = useRouter();
  const [edition, setEdition] = useState(false);
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);
  const vehicules = bon.client.vehicules || [];
  const v = bon.vehicule;

  // Kilométrage à l'arrivée en cours de modification (texte du champ), sinon null
  const [km, setKm] = useState(null);

  async function enregistrer(changements) {
    setErreur("");
    setEnCours(true);
    const res = await fetch(`/api/bons/${bon.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(changements),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreur(data.erreur || "Erreur.");
      return;
    }
    setEdition(false);
    setKm(null);
    router.refresh();
  }
  const choisir = (vehiculeId) => enregistrer({ vehiculeId: vehiculeId || null });

  if (!v && !modifiable) return null;

  return (
    <div style={{ fontSize: 13 }}>
      {edition ? (
        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
          <select
            defaultValue={v?.id || ""}
            onChange={(e) => choisir(e.target.value)}
            disabled={enCours}
            className="champ"
            style={{ width: "auto", maxWidth: "100%", fontSize: 12 }}
          >
            <option value="">— Véhicule non précisé —</option>
            {vehicules.map((x) => (
              <option key={x.id} value={x.id}>{[libelleVehicule(x) || "Véhicule", x.plaque].filter(Boolean).join(" — ")}</option>
            ))}
          </select>
          <button onClick={() => setEdition(false)} style={{ fontSize: 11, color: "var(--text-muted)", background: "none", border: "none", cursor: "pointer" }}>Annuler</button>
          <Link href={`/secretaire/clients/${bon.clientId}`} style={{ fontSize: 11, color: "var(--accent)" }}>+ Ajouter un véhicule au dossier</Link>
        </div>
      ) : (
        <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
          <span style={{ fontWeight: 700, fontSize: 15 }}>{v ? libelleVehicule(v) || "Véhicule" : <span style={{ fontWeight: 400, color: "var(--text-muted)" }}>Véhicule non précisé</span>}</span>
          {v?.plaque && <span style={{ fontFamily: "monospace", color: "var(--text-muted)" }}>Plaque {v.plaque}</span>}
          {v?.niv && <span style={{ fontFamily: "monospace", color: "var(--text-muted)", overflowWrap: "anywhere" }}>NIV {v.niv}</span>}
          {v && (km !== null ? (
            <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
              <input
                value={km}
                onChange={(e) => setKm(e.target.value.replace(/[^\d ]/g, ""))}
                onKeyDown={(e) => { if (e.key === "Enter") enregistrer({ kilometrage: km }); if (e.key === "Escape") setKm(null); }}
                inputMode="numeric" placeholder="Kilométrage" autoFocus
                className="champ" style={{ width: 110, fontSize: 12, padding: "3px 6px" }}
              />
              <span style={{ color: "var(--text-muted)" }}>km</span>
              <button onClick={() => enregistrer({ kilometrage: km })} disabled={enCours} style={{ fontSize: 11, color: "var(--accent)", background: "none", border: "none", cursor: "pointer", padding: 0 }}>OK</button>
              <button onClick={() => setKm(null)} style={{ fontSize: 11, color: "var(--text-muted)", background: "none", border: "none", cursor: "pointer", padding: 0 }}>Annuler</button>
            </span>
          ) : bon.kilometrage != null ? (
            <span style={{ fontFamily: "monospace", color: "var(--text-muted)" }}>
              {texteKilometrage(bon.kilometrage)}
              {modifiable && <button onClick={() => setKm(String(bon.kilometrage))} title="Modifier le kilométrage" style={{ fontSize: 11, background: "none", border: "none", cursor: "pointer", padding: "0 0 0 4px" }}>✏️</button>}
            </span>
          ) : modifiable && (
            <button onClick={() => setKm("")} style={{ fontSize: 11, color: "var(--accent)", background: "none", border: "none", cursor: "pointer", padding: 0 }}>+ Kilométrage</button>
          ))}
          {modifiable && (
            <button onClick={() => setEdition(true)} style={{ fontSize: 11, color: "var(--accent)", background: "none", border: "none", cursor: "pointer", padding: 0 }}>
              {v ? "Changer" : "Choisir"}
            </button>
          )}
        </div>
      )}
      {erreur && <p style={{ fontSize: 11, color: "var(--danger)", marginTop: 4 }}>{erreur}</p>}
    </div>
  );
}

function DatePrevueBon({ bon, modifiable }) {
  const router = useRouter();
  const [edition, setEdition] = useState(false);
  const [valeur, setValeur] = useState("");
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);
  const date = bon.datePrevue || bon.creeLe;
  const aVenir = bonEstAVenir(bon);

  async function enregistrer() {
    setErreur("");
    setEnCours(true);
    const res = await fetch(`/api/bons/${bon.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ datePrevue: valeur }),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreur(data.erreur || "Erreur.");
      return;
    }
    setEdition(false);
    router.refresh();
  }

  if (edition) {
    return (
      <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 10, padding: 12, margin: "6px 0 8px" }}>
        <div style={{ fontSize: 11, textTransform: "uppercase", color: "var(--text-muted)", marginBottom: 6 }}>Date prévue</div>
        <SelecteurDatePrevue valeur={valeur} onChange={setValeur} />
        {erreur && <p style={{ fontSize: 11, color: "var(--danger)", marginTop: 6 }}>{erreur}</p>}
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <button onClick={enregistrer} disabled={enCours} className="bouton-3d" style={{ fontSize: 11, fontWeight: 700, padding: "7px 12px", borderRadius: 8 }}>
            {enCours ? "…" : "Enregistrer"}
          </button>
          <button onClick={() => setEdition(false)} className="bouton-3d-sombre" style={{ fontSize: 11, fontWeight: 600, padding: "7px 12px", borderRadius: 8 }}>
            Annuler
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8, fontSize: 12, fontWeight: 600, color: aVenir ? "var(--accent)" : "var(--text-muted)" }}>
      <span>
        📅 {aVenir ? "Planifié" : "Prévu"} : {libelleJour(cleJourQuebec(date))}
        {bon.datePrevue && <> à {heureQuebec(date)}</>}
      </span>
      <span style={{ fontWeight: 400, color: "var(--text-muted)" }}>· Créé le {dateCourteQuebec(bon.creeLe)} à {heureQuebec(bon.creeLe)}</span>
      {modifiable && (
        <button
          onClick={() => { setValeur(valeurDateHeureLocale(date)); setEdition(true); }}
          style={{ fontSize: 11, color: "var(--accent)", background: "none", border: "none", cursor: "pointer", padding: 0 }}
        >
          Modifier
        </button>
      )}
    </div>
  );
}

// Ligne d'état sous la carte « Véhicule prêt » : à qui et comment le client a
// été avisé (BonTravail.avisPretLe / avisPretA — courriel, « texto au … »,
// « texto du téléphone »).
function etatAvisPret(bon) {
  if (!bon.avisPretLe) return "Client pas encore avisé";
  const a = bon.avisPretA || "";
  const parTexto = /^texto/i.test(a);
  const moyen = parTexto ? " par texto" : a ? " par courriel" : "";
  const detail = parTexto ? a.replace(/^texto\s*/i, "") : a;
  return `Client avisé${moyen} le ${dateCourteQuebec(bon.avisPretLe)} à ${heureQuebec(bon.avisPretLe)}${detail ? ` (${detail})` : ""}`;
}

// Deux boutons côte à côte, « 📧 Par courriel » et « 💬 Par texto », pour
// aviser le client que son véhicule est prêt. Le courriel ouvre d'abord le
// champ de l'adresse (celle du dossier, modifiable) ; envoyerCourriel(adresse)
// fait l'envoi. Le texto passe par BoutonTexto (Messages ou Twilio).
function BoutonsAvisPret({ bon, nomEntreprise, envoyerCourriel, enCours, onTextoEnvoye, onTextoOuvert }) {
  const [courrielOuvert, setCourrielOuvert] = useState(false);
  const [courriel, setCourriel] = useState(bon.client.courriel || "");
  const aTelephone = !!numeroTexto(bon.client.telephone);
  const bouton = { flex: "1 1 0", minWidth: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "10px 12px", borderRadius: 10, fontSize: 13, fontWeight: 700 };

  async function envoyer() {
    const ok = await envoyerCourriel(courriel.trim());
    if (ok) setCourrielOuvert(false);
  }

  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      <button
        type="button" onClick={() => setCourrielOuvert((o) => !o)} disabled={!!enCours}
        aria-expanded={courrielOuvert} title="Courriel au client : son véhicule est prêt"
        className={courrielOuvert ? "bouton-3d" : "bouton-3d-sombre"} style={bouton}
      >
        <Icone nom="courriel" taille={16} /> {enCours === "courriel" ? "Envoi…" : "Par courriel"}
      </button>
      {aTelephone ? (
        <BoutonTexto
          telephone={bon.client.telephone}
          message={MESSAGES_TEXTO.vehiculePret({ nom: bon.clientNomAffiche || bon.client.nom, vehicule: bon.vehicule ? libelleVehicule(bon.vehicule) : "", nomEntreprise })}
          libelle={<><Icone nom="bulle" taille={16} /> Par texto</>}
          className="bouton-3d-sombre" style={bouton}
          type="VEHICULE_PRET" bonId={bon.id} clientId={bon.clientId}
          onEnvoye={onTextoEnvoye} onOuvert={onTextoOuvert}
        />
      ) : (
        <button type="button" disabled title="Aucun numéro de téléphone au dossier du client" className="bouton-3d-sombre" style={{ ...bouton, opacity: 0.5, cursor: "not-allowed" }}>
          <Icone nom="bulle" taille={16} /> Par texto
        </button>
      )}
      {courrielOuvert && (
        <div style={{ flexBasis: "100%", display: "flex", gap: 6, flexWrap: "wrap" }}>
          <input
            type="email" placeholder="courriel@client.com" value={courriel} onChange={(e) => setCourriel(e.target.value)} autoFocus
            aria-label="Courriel du client"
            style={{ flex: "1 1 200px", minWidth: 0, padding: "8px 10px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", fontSize: 13 }}
          />
          <button type="button" onClick={envoyer} disabled={!courriel.trim() || !!enCours} className="bouton-3d" style={{ padding: "8px 14px", borderRadius: 8, fontSize: 13, fontWeight: 700 }}>
            {enCours === "courriel" ? "Envoi…" : "Envoyer"}
          </button>
        </div>
      )}
    </div>
  );
}

// Carte « Véhicule prêt — aviser le client » : bordure verte, auto sur fond
// vert, les deux façons d'aviser (BoutonsAvisPret) et l'état de l'avis.
// pied : contenu facultatif sous l'état (ex. « Remettre en cours »).
function CarteVehiculePret({ bon, message, pied, children }) {
  return (
    <div style={{ marginTop: 12, padding: 14, borderRadius: 14, border: "2px solid var(--success)", background: "color-mix(in srgb, var(--success) 7%, var(--surface))" }}>
      <div style={{ display: "flex", gap: 12, alignItems: "flex-start", marginBottom: 12 }}>
        <span style={{ flexShrink: 0, width: 44, height: 44, borderRadius: 12, background: "var(--success)", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
          <Icone nom="vehicule" taille={24} couleur="#fff" />
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <strong style={{ fontSize: 15 }}>Véhicule prêt — aviser le client</strong>
            <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 999, color: "var(--success)", background: "var(--success-fond)" }}>Travaux terminés</span>
          </div>
          <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 2 }}>Le client sera informé qu&apos;il peut venir chercher son véhicule.</div>
        </div>
      </div>
      {children}
      <div role="status" style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, marginTop: 10, color: bon.avisPretLe ? "var(--success)" : "var(--text-muted)", fontWeight: bon.avisPretLe ? 600 : 400 }}>
        {bon.avisPretLe ? <Icone nom="crochet" taille={14} /> : <Icone nom="horloge" taille={14} />}
        <span>{etatAvisPret(bon)}</span>
      </div>
      {message && <p style={{ fontSize: 12, margin: "6px 0 0", color: message.erreur ? "var(--danger)" : "var(--success)" }}>{message.texte}</p>}
      {pied}
    </div>
  );
}

// Étape « Prêt » d'un bon pas encore facturé (POST /api/bons/[id]/pret) :
// « ✅ Marquer prêt » en avisant le client par courriel ou par texto, ou
// sans l'aviser (client sur place) ; une fois prêt, la carte « Véhicule prêt »
// pour l'aviser (ou de nouveau), ou remettre le bon en cours. Un chrono qui
// repart le remet en cours aussi.
function MarquerPret({ bon, nomEntreprise, chronoActif }) {
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const [enCours, setEnCours] = useState(null);
  const [message, setMessage] = useState(null); // { texte, erreur }

  async function appeler(corps, quoi) {
    setEnCours(quoi);
    setMessage(null);
    const res = await fetch(`/api/bons/${bon.id}/pret`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
    const data = await res.json().catch(() => ({}));
    setEnCours(null);
    if (!res.ok) {
      setMessage({ texte: data.erreur || "Erreur.", erreur: true });
      return false;
    }
    setOuvert(false);
    if (data.destinataire) setMessage({ texte: `Client avisé à ${data.destinataire} ✓` });
    router.refresh();
    return true;
  }

  const boutons = (
    <BoutonsAvisPret
      bon={bon} nomEntreprise={nomEntreprise} enCours={enCours}
      envoyerCourriel={(courriel) => appeler({ action: "marquer", courriel }, "courriel")}
      onTextoEnvoye={() => appeler({ action: "marquer" }, "texto")}
      onTextoOuvert={() => appeler({ action: "marquer", avisTexto: true }, "texto")}
    />
  );
  const discret = { padding: "8px 12px", borderRadius: 10, fontSize: 13, fontWeight: 700, background: "none", border: "1px solid var(--border)", color: "var(--text)", cursor: "pointer", fontFamily: "inherit" };

  if (bon.pretLe) {
    return (
      <CarteVehiculePret
        bon={bon} message={message}
        pied={
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 10, paddingTop: 10, borderTop: "1px solid color-mix(in srgb, var(--success) 25%, var(--border))", fontSize: 12, color: "var(--text-muted)" }}>
            <span style={{ flex: 1 }}>Prêt depuis le {dateCourteQuebec(bon.pretLe)} à {heureQuebec(bon.pretLe)}</span>
            <button type="button" onClick={() => appeler({ action: "annuler" }, "annuler")} disabled={!!enCours} title="Les travaux ne sont pas finis : le bon redevient « En cours »" style={{ ...discret, padding: "5px 10px", fontSize: 12 }}>{enCours === "annuler" ? "…" : "↩ Remettre en cours"}</button>
          </div>
        }
      >
        {boutons}
      </CarteVehiculePret>
    );
  }

  return (
    <div style={{ marginTop: 12, padding: "10px 12px", borderRadius: 12, border: "1px solid var(--border)" }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", fontSize: 13 }}>
        <span style={{ color: "var(--text-muted)", flex: "1 1 220px" }}>
          {chronoActif ? "Un chrono tourne sur ce bon : arrête-le quand les travaux sont finis." : "Travaux terminés ? Marque le véhicule prêt, avec ou sans avis au client."}
        </span>
        <button type="button" onClick={() => setOuvert((o) => !o)} disabled={!!enCours} className="bouton-3d" style={{ padding: "8px 12px", borderRadius: 10, fontSize: 13, fontWeight: 700 }}>{ouvert ? "Fermer" : "✅ Marquer prêt"}</button>
      </div>
      {ouvert && (
        <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted)" }}>Marquer prêt et aviser le client :</div>
          {boutons}
          <button type="button" onClick={() => appeler({ action: "marquer" }, "marquer")} disabled={!!enCours} style={{ ...discret, width: "100%" }}>
            {enCours === "marquer" ? "…" : "Marquer prêt sans aviser (client sur place, avisé autrement)"}
          </button>
        </div>
      )}
      {message && <p style={{ fontSize: 12, margin: "8px 0 0", color: message.erreur ? "var(--danger)" : "var(--success)" }}>{message.texte}</p>}
    </div>
  );
}

// Bon facturé : « 📧 Envoyer par courriel » la facture (boutonCourriel),
// « 📷 Envoyer les photos » des tâches au besoin (profil envoiPhotosCourriel,
// POST /api/bons/[id]/envoyer-photos), puis la carte « Véhicule prêt » pour
// aviser le client par courriel (POST /api/bons/[id]/avis-pret) ou par texto.
function AvisVehiculePret({ bon, boutonCourriel, nomEntreprise }) {
  const router = useRouter();
  const [photosOuvert, setPhotosOuvert] = useState(false);
  const [courrielPhotos, setCourrielPhotos] = useState(bon.client.courriel || "");
  const [enCours, setEnCours] = useState(null);
  const [message, setMessage] = useState(null); // { texte, erreur } — avis
  const [messagePhotos, setMessagePhotos] = useState(null);
  const nbPhotos = bon.problemes.reduce((s, pr) => s + (pr.photos?.length || 0), 0);

  async function poster(chemin, courriel) {
    const res = await fetch(`/api/bons/${bon.id}/${chemin}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ courriel }),
    });
    return { res, data: await res.json().catch(() => ({})) };
  }

  async function aviserParCourriel(courriel) {
    setEnCours("courriel");
    setMessage(null);
    const { res, data } = await poster("avis-pret", courriel);
    setEnCours(null);
    if (!res.ok) {
      setMessage({ texte: data.erreur || "Erreur lors de l'envoi.", erreur: true });
      return false;
    }
    setMessage({ texte: `Client avisé à ${data.destinataire} ✓` });
    router.refresh();
    return true;
  }

  async function envoyerPhotos() {
    setEnCours("photos");
    setMessagePhotos(null);
    const { res, data } = await poster("envoyer-photos", courrielPhotos);
    setEnCours(null);
    if (!res.ok) {
      setMessagePhotos({ texte: data.erreur || "Erreur lors de l'envoi.", erreur: true });
      return;
    }
    setPhotosOuvert(false);
    setMessagePhotos({ texte: `${data.nombre} photo(s) envoyée(s) à ${data.destinataire} ✓` });
  }

  const styleBouton = { flex: 1, padding: 10, borderRadius: 8, fontSize: 13, fontWeight: 700 };
  return (
    <div>
      <div style={{ display: "flex", gap: 8 }}>
        {boutonCourriel}
        {CLIENT.envoiPhotosCourriel && (
          <button
            onClick={() => { setMessagePhotos(null); setPhotosOuvert((o) => !o); }}
            disabled={!!enCours || nbPhotos === 0}
            title={nbPhotos === 0 ? "Aucune photo sur les tâches de ce bon" : undefined}
            className="bouton-3d-sombre" style={styleBouton}
          >
            {enCours === "photos" ? "Envoi…" : `📷 Envoyer les photos${nbPhotos ? ` (${nbPhotos})` : ""}`}
          </button>
        )}
      </div>
      {photosOuvert && (
        <div style={{ marginTop: 8, display: "flex", gap: 6 }}>
          <input
            type="email" placeholder="courriel@client.com" value={courrielPhotos}
            onChange={(e) => setCourrielPhotos(e.target.value)} autoFocus
            style={{ flex: 1, padding: "8px 9px", borderRadius: 6, border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", fontSize: 13 }}
          />
          <button onClick={envoyerPhotos} disabled={!courrielPhotos.trim() || !!enCours} className="bouton-3d" style={{ padding: "0 14px", borderRadius: 6, fontSize: 12, fontWeight: 700 }}>
            Envoyer les photos
          </button>
        </div>
      )}
      {messagePhotos && (
        <p style={{ fontSize: 12, marginTop: 8, color: messagePhotos.erreur ? "var(--danger)" : "var(--success)" }}>{messagePhotos.texte}</p>
      )}
      <CarteVehiculePret bon={bon} message={message}>
        <BoutonsAvisPret
          bon={bon} nomEntreprise={nomEntreprise} enCours={enCours}
          envoyerCourriel={aviserParCourriel}
          onTextoEnvoye={() => router.refresh()}
        />
      </CarteVehiculePret>
    </div>
  );
}

// « 📷 Envoyer les photos » sur un bon pas encore facturé (profil
// envoiPhotosCourriel) : même envoi que sous la facture (AvisVehiculePret),
// photos des tâches en pièces jointes (POST /api/bons/[id]/envoyer-photos).
function EnvoiPhotosBon({ bon }) {
  const [ouvert, setOuvert] = useState(false);
  const [courriel, setCourriel] = useState(bon.client.courriel || "");
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState(null); // { texte, erreur }
  const nbPhotos = bon.problemes.reduce((s, pr) => s + (pr.photos?.length || 0), 0);

  async function envoyer() {
    setEnCours(true);
    setMessage(null);
    const res = await fetch(`/api/bons/${bon.id}/envoyer-photos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ courriel }),
    });
    const data = await res.json().catch(() => ({}));
    setEnCours(false);
    if (!res.ok) {
      setMessage({ texte: data.erreur || "Erreur lors de l'envoi.", erreur: true });
      return;
    }
    setOuvert(false);
    setMessage({ texte: `${data.nombre} photo(s) envoyée(s) à ${data.destinataire} ✓` });
  }

  return (
    <div style={{ marginTop: 12 }}>
      <button
        onClick={() => { setMessage(null); setOuvert(!ouvert); }}
        disabled={enCours || nbPhotos === 0}
        title={nbPhotos === 0 ? "Aucune photo sur les tâches de ce bon" : "Courriel au client : les photos des tâches en pièces jointes"}
        className="bouton-3d-sombre"
        style={{ width: "100%", padding: 10, borderRadius: 8, fontSize: 13, fontWeight: 700 }}
      >
        {enCours ? "Envoi…" : `📷 Envoyer les photos${nbPhotos ? ` (${nbPhotos})` : ""}`}
      </button>
      {ouvert && (
        <div style={{ marginTop: 8, display: "flex", gap: 6 }}>
          <input
            type="email" placeholder="courriel@client.com" value={courriel}
            onChange={(e) => setCourriel(e.target.value)} autoFocus
            style={{ flex: 1, minWidth: 0, padding: "8px 9px", borderRadius: 6, border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", fontSize: 13 }}
          />
          <button onClick={envoyer} disabled={!courriel.trim() || enCours} className="bouton-3d" style={{ padding: "0 14px", borderRadius: 6, fontSize: 12, fontWeight: 700 }}>
            Envoyer les photos
          </button>
        </div>
      )}
      {message && (
        <p style={{ fontSize: 12, marginTop: 8, color: message.erreur ? "var(--danger)" : "var(--success)" }}>{message.texte}</p>
      )}
    </div>
  );
}

// Tâche qui porte une inspection (donnée en tâche) : où elle en est, et le
// lien pour la remplir
function LienInspectionTache({ bonId, inspection }) {
  const total = inspection.points.length;
  const faits = inspection.points.filter((p) => p.etat).length;
  const terminee = inspection.statut === "TERMINEE";
  return (
    <Link
      href={`/bons/${bonId}/inspection/${inspection.id}`}
      style={{
        display: "flex", alignItems: "center", gap: 10, marginTop: 8, padding: "9px 12px", borderRadius: 12, textDecoration: "none", color: "var(--text)",
        border: `1px solid ${terminee ? "var(--success)" : "var(--bleu)"}`, background: terminee ? "var(--success-fond)" : "var(--surface-alt)",
      }}
    >
      <span style={{ fontSize: 18 }}>📋</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: 13.5, fontWeight: 700 }}>{terminee ? "Inspection terminée" : faits ? "Continuer l'inspection" : "Faire l'inspection"}</span>
        <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>{faits} / {total} points vérifiés</span>
      </span>
      <span style={{ fontSize: 13, fontWeight: 800, color: terminee ? "var(--success)" : "var(--bleu)" }}>Ouvrir →</span>
    </Link>
  );
}

function StatusPill({ statut }) {
  const s = STATUTS[statut];
  return <Pastille couleur={s.color} fond={`${s.color}22`}>{s.label}</Pastille>;
}

// Note interne du bon (profil noteInterneBon) : texte libre pour l'équipe,
// consulté à l'écran seulement — jamais imprimé ni sur la facture
function NoteInterne({ bonId, note, modifiable, onRafraichir }) {
  const [texte, setTexte] = useState(note);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const modifie = texte.trim() !== note.trim();

  async function enregistrer() {
    setEnCours(true);
    setErreur("");
    const res = await fetch(`/api/bons/${bonId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ noteInterne: texte }),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreur(data.erreur || "Erreur lors de l'enregistrement.");
      return;
    }
    onRafraichir();
  }

  if (!modifiable && !note) return null;
  return (
    <div style={{ marginTop: 20, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 18, padding: 18 }}>
      <Label>Note interne</Label>
      {modifiable ? (
        <>
          <textarea
            value={texte}
            onChange={(e) => setTexte(e.target.value)}
            placeholder="Note pour l'équipe — à l'écran seulement, jamais imprimée"
            rows={3}
            style={{ ...champStyle, width: "100%", boxSizing: "border-box", resize: "vertical", fontFamily: "inherit" }}
          />
          {modifie && (
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button onClick={enregistrer} disabled={enCours} style={{ padding: "7px 14px", borderRadius: 8, border: "none", background: "var(--accent)", color: "#17150f", fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}>
                Enregistrer
              </button>
              <button onClick={() => { setTexte(note); setErreur(""); }} disabled={enCours} style={{ padding: "7px 14px", borderRadius: 8, border: "1px solid var(--border)", background: "transparent", color: "var(--text-muted)", fontSize: 12.5, cursor: "pointer" }}>
                Annuler
              </button>
            </div>
          )}
          {erreur && <p style={{ fontSize: 11, color: "var(--danger)", marginTop: 6 }}>{erreur}</p>}
        </>
      ) : (
        <p style={{ fontSize: 13, whiteSpace: "pre-wrap", margin: 0 }}>{note}</p>
      )}
    </div>
  );
}

function Label({ children }) {
  return <div style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--text-muted)", marginBottom: 10 }}>{children}</div>;
}

function BoutonPhoto({ onFichiers, enCours }) {
  const photo = useChoixPhoto(onFichiers, { multiple: true });
  return (
    <>
      <button
        type="button"
        disabled={enCours}
        onClick={photo.ouvrir}
        style={{ fontSize: 11, fontWeight: 700, padding: "5px 10px", borderRadius: 8, border: "none", background: "var(--accent)", color: "#17150f", cursor: "pointer" }}
      >
        {enCours ? "Envoi…" : "📷 Photo"}
      </button>
      {photo.element}
    </>
  );
}

// Petite tuile carrée teintée qui porte une icône (client, véhicule…)
function tuileIcone(teinte) {
  return { flexShrink: 0, width: 40, height: 40, borderRadius: 12, background: teinte.fond, display: "inline-flex", alignItems: "center", justifyContent: "center" };
}

// Bouton d'action du haut de la fiche : tous de même largeur
const boutonActionBon = {
  flex: "1 1 140px", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6,
  padding: "11px 10px", borderRadius: 12, border: "1px solid var(--border)", background: "var(--surface)",
  color: "var(--text)", fontSize: 13, fontWeight: 700, textDecoration: "none", cursor: "pointer", boxSizing: "border-box", textAlign: "center", lineHeight: 1.25,
};

const champStyle = {
  flex: 1, padding: "9px 10px", borderRadius: 8, border: "1px solid var(--border)",
  background: "var(--surface)", color: "var(--text)", fontSize: 13,
};

// Postes réservés (pas dans la liste des postes) : lignes fixes d'une
// soumission facturée telle quelle (profil soumissionFacturerDirect)
const NOMS_POSTES_RESERVES = { 4000: "Main-d'œuvre", 4010: "Pièces" };

const boutonAjout = {
  padding: "0 16px", borderRadius: 8, border: "1px solid var(--border)",
  background: "var(--surface)", color: "var(--accent)", fontSize: 16, cursor: "pointer",
};

const boutonTexte = {
  background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 13,
};
// Flèches ▲ ▼ d'une tâche (ordre du bon) — assez grandes pour le doigt
const boutonOrdre = (actif) => ({
  width: 32, height: 32, borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg)",
  color: actif ? "var(--accent-ombre)" : "var(--border)", cursor: actif ? "pointer" : "default",
  fontSize: 12, lineHeight: 1, padding: 0, display: "inline-flex", alignItems: "center", justifyContent: "center",
});
const etiquetteChamp = { display: "block", fontSize: 10, color: "var(--text-muted)", marginBottom: 3 };
const champPetit = {
  width: "100%", padding: "6px 8px", borderRadius: 6, border: "1px solid var(--border)",
  background: "var(--surface)", color: "var(--text)", fontSize: 12, boxSizing: "border-box",
};
const boutonAjoutLigneTexte = {
  background: "none", border: "1px dashed var(--border)", color: "var(--accent)", fontSize: 11,
  padding: "6px 10px", borderRadius: 8, cursor: "pointer", width: "100%",
};
