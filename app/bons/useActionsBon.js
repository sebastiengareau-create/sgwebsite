"use client";

// Ce qu'on fait d'un bon une fois les travaux avancés : le marquer prêt,
// aviser le client, émettre la facture, l'encaisser ou l'annuler. Partagé par
// le panneau (PanneauBon.js) et la barre du bas au téléphone (BonDetailClient.js).

import { useState } from "react";
import { argent } from "@/lib/format";
import { nomClientBon } from "@/lib/nomClient";
import { appeler } from "./outilsBon";

export function useActionsBon({ bon, total, onRafraichir }) {
  const [enCours, setEnCours] = useState(null); // ce qui est demandé au serveur
  const [message, setMessage] = useState(null); // { texte, alerte }
  const [refus, setRefus] = useState("");
  const f = bon.facture;

  // → { data } si c'est fait, { erreur } sinon ; la page est relue après
  async function demander(quoi, url, methode = "POST", corps) {
    setEnCours(quoi);
    setRefus("");
    setMessage(null);
    const { ok, data, erreur } = await appeler(url, methode, corps);
    setEnCours(null);
    if (!ok) return { erreur };
    onRafraichir();
    return { data };
  }
  const dire = (texte, comptable, quoi) => setMessage(comptable ? { texte: `${quoi}, mais aucune écriture comptable créée : ${comptable}.`, alerte: true } : { texte });

  // corps : { action: "marquer" | "annuler", courriel, avisTexto }
  async function pret(corps, quoi) {
    const { data, erreur } = await demander(quoi, `/api/bons/${bon.id}/pret`, "POST", corps);
    if (erreur) { setRefus(erreur); return false; }
    dire(corps.action === "annuler" ? "Le bon est remis en cours." : data.destinataire ? `Bon prêt, client avisé à ${data.destinataire}.` : "Le bon est prêt.");
    return true;
  }
  // Bon déjà facturé : l'avis seulement
  async function aviser(courriel) {
    const { data, erreur } = await demander("courriel", `/api/bons/${bon.id}/avis-pret`, "POST", { courriel });
    if (erreur) { setRefus(erreur); return false; }
    dire(`Client avisé à ${data.destinataire}.`);
    return true;
  }
  async function facturer() {
    if (!window.confirm(`Émettre la facture de ${argent(total)} pour ${nomClientBon(bon)} ? Le bon ne sera plus modifiable ensuite (tu pourras toujours annuler la facture pour le débloquer).`)) return;
    const { data, erreur } = await demander("facturer", `/api/bons/${bon.id}/facturer`);
    if (erreur) return setRefus(erreur);
    dire(`Facture ${data.numero || ""} émise.`.replace("  ", " "), data.avertissementComptable, "Facture émise");
  }

  // Paiements de la facture (lib/paiementsFactures.js) ; un refus revient en
  // texte aux formulaires, qui l'écrivent près du bouton
  async function surFacture(quoi, chemin, methode, corps, fait = "Paiement enregistré") {
    const { data, erreur } = await demander(quoi, chemin.startsWith("/api/") ? chemin : `/api/factures/${f.id}${chemin}`, methode, corps);
    if (erreur) return erreur;
    dire(`${fait}.`, data.avertissementComptable, fait);
    return null;
  }
  const ouRefus = (promesse) => promesse.then((erreur) => { if (erreur) setRefus(erreur); });

  return {
    enCours, message, refus, pret, aviser, facturer, relire: onRafraichir, oublier: () => { setRefus(""); setMessage(null); },
    encaisser: (paiements) => surFacture("encaisser", "/paiements", "POST", { paiements, excedentEnCredit: true }),
    reglerRetour: (corps) => surFacture("regler", "/regler-retour", "POST", corps, "Règlement enregistré"),
    appliquerCredit: () => ouRefus(surFacture("credit", "/appliquer-credit", "POST", undefined, "Crédit appliqué")),
    appliquerDepots: () => ouRefus(surFacture("depots", "/appliquer-depots", "POST", undefined, "Dépôts appliqués")),
    retirerTropPaye: (c) => {
      if (window.confirm(`Retirer le crédit de ${argent(c.montant)} gardé sur cette facture ? Son écriture comptable sera supprimée (excédent entré par erreur).`)) ouRefus(surFacture("retirer", `/api/credits/${c.id}`, "DELETE", undefined, "Crédit retiré"));
    },
    marquerImpayee: () => {
      if (window.confirm("Remettre cette facture impayée ? Ses paiements et leurs écritures comptables seront retirés (les dépôts restent appliqués).")) ouRefus(surFacture("impayee", "", "PATCH", { statut: "IMPAYEE" }, "Facture remise impayée"));
    },
    retirerPaiement: (p) => {
      const texte = p.depot
        ? `Retirer le dépôt de ${argent(p.montant)} de la facture ? Le montant redeviendra dû ; le dépôt reste au bon, non appliqué (bouton « Appliquer à la facture »).`
        : p.montant < 0
        ? `Annuler ce règlement de ${argent(-p.montant)} (retour) ? ${p.modePaiement === "CREDIT_CLIENT" ? "Le crédit sera retiré au client" : "Son écriture comptable sera supprimée"} et le montant sera de nouveau à remettre.`
        : p.modePaiement === "CREDIT_CLIENT"
        ? `Retirer le crédit client de ${argent(p.montant)} de la facture ? Le montant redeviendra dû et retournera au crédit du client.`
        : `Retirer le paiement de ${argent(p.montant)} ? Son écriture comptable sera supprimée et le montant redeviendra dû.`;
      if (window.confirm(texte)) ouRefus(surFacture("retirer", `/paiements/${p.id}`, "DELETE", undefined, "Paiement retiré"));
    },
    annulerFacture: () => {
      if (window.confirm("Annuler cette facture pour débloquer le bon ? Le bon redevient modifiable et repasse à « En cours ». La facture et ses écritures comptables sont retirées définitivement — si tu dois garder une trace du montant, imprime-la avant.")) ouRefus(surFacture("annuler", "", "DELETE", undefined, "Facture annulée, le bon est de nouveau modifiable"));
    },
  };
}
