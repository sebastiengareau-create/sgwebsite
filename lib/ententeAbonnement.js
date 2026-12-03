// Lettre d'entente d'un abonnement (module Abonnements) : texte type, à
// adapter dans Abonnements → Réglages, rempli avec la fiche de
// l'abonnement — parties, forfait ligne par ligne, total, taxes, début,
// facturation, délai et modes de paiement. Sans base de données (vérifié
// par `npm run test:abonnements`). Le PDF et la signature en ligne :
// lib/abonnements.js et lib/pdfAbonnements.js.
//
// Champs entre accolades, remplacés à la génération :
//   {entreprise} {responsable} {client} {contact} {service} {lignes} {total}
//   {frequence} {periode} {facturation} {debut} {fin} {delai} {taxes}
//   {modalites} {date}

import { FREQUENCES, trouver, montantLigne, montantPeriode, dateLongue, jourISO, aujourdhuiQuebec } from "./abonnementsCalculs";

export const CHAMPS_ENTENTE = [
  ["{entreprise}", "votre entreprise"],
  ["{responsable}", "la personne qui signe pour votre entreprise"],
  ["{client}", "le client"],
  ["{contact}", "la personne-ressource du client"],
  ["{service}", "le titre de l'abonnement"],
  ["{lignes}", "les lignes du forfait"],
  ["{total}", "le total par période"],
  ["{frequence}", "« par mois » ou « par année »"],
  ["{facturation}", "quand la facture est émise"],
  ["{debut}", "la date de début"],
  ["{delai}", "le délai de paiement en jours"],
  ["{taxes}", "les taxes (ou aucune)"],
  ["{modalites}", "les modes de paiement des réglages"],
  ["{date}", "la date du jour"],
];

export const MODELE_ENTENTE = `ENTENTE DE SERVICE

Entre {entreprise}, représentée par {responsable} (le « fournisseur »),
et {client}, représenté par {contact} (le « client »).

1. Objet
Le fournisseur offre au client le service suivant : {service}.

2. Forfait
Le forfait convenu comprend :
{lignes}
Total : {total} {frequence}. {taxes}

3. Début et durée
Le service débute le {debut}. L'entente se renouvelle d'elle-même de {periode} en {periode}, jusqu'à ce que l'une des parties y mette fin selon l'article 7.

4. Facturation et paiement
Une facture est émise {facturation}, payable dans les {delai} jours suivant son émission. Modes de paiement acceptés : {modalites}.

5. Retard de paiement
Si une facture demeure impayée 30 jours après son échéance, le fournisseur peut, après un avis écrit au client, suspendre le service jusqu'au paiement complet du solde.

6. Modification du forfait
Toute modification du forfait (ajout ou retrait d'une option, changement de prix) est convenue par écrit entre les parties, par courriel au besoin, et s'applique à la facture suivante.

7. Fin de l'entente
Chaque partie peut mettre fin à l'entente par un avis écrit de 30 jours. Les périodes déjà facturées demeurent payables ; une période commencée n'est pas remboursée.

8. Renseignements et données
Les renseignements et les données que le client confie au fournisseur demeurent sa propriété. Le fournisseur les garde confidentiels et ne les utilise que pour rendre le service. À la fin de l'entente, il en remet une copie au client sur demande, dans les 30 jours.

9. Entente complète
La présente entente, avec les factures émises en vertu de celle-ci, constitue l'entente complète des parties au sujet du service.

Fait le {date}.`;

const argent = (n) => new Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD" }).format(Number(n) || 0).replace(/[  ]/g, " ");
const quantite = (q) => String(Number(q) || 0).replace(".", ",");

// Texte de la lettre. v : { entreprise, client, abonnement (avec lignes),
// reglages ({ taxes, modalites }), aujourdhui }
export function texteEntente(modele, v) {
  const { entreprise = {}, client = {}, abonnement: a = {}, reglages = {} } = v;
  const annuel = a.frequence === "ANNUEL";
  const lignes = (a.lignes || []).filter((l) => String(l.description || "").trim());
  const total = montantPeriode(lignes);
  const jour = Number(a.jourFacturation) || 1;
  const valeurs = {
    entreprise: entreprise.nomEntreprise || "",
    // Sans nom inscrit : « représentée par son représentant autorisé »
    // plutôt que le nom de l'entreprise répété
    responsable: String(entreprise.personneResponsable || "").trim() || "son représentant autorisé",
    client: client.nom || "",
    contact: String(a.contactNom || "").trim() || "son représentant autorisé",
    service: a.titre || "",
    lignes: lignes.map((l) => `- ${l.description}${Number(l.quantite) !== 1 ? ` (${quantite(l.quantite)} × ${argent(l.prixUnitaire)})` : ""} : ${argent(montantLigne(l))}`).join("\n"),
    total: argent(total),
    frequence: annuel ? "par année" : "par mois",
    periode: annuel ? "année" : "mois",
    facturation: annuel
      ? `au début de chaque année de service, le ${dateLongue(a.dateDebut).replace(/ \d{4}$/, "")}`
      : `le ${jour === 1 ? "1er" : jour} de chaque mois, pour le mois qui commence${a.proratiser !== false ? " (la première facture au prorata des jours si le service commence un autre jour)" : ""}`,
    debut: a.dateDebut ? dateLongue(jourISO(a.dateDebut)) : "",
    fin: a.dateFin ? dateLongue(jourISO(a.dateFin)) : "",
    delai: String(a.delaiPaiement ?? 15),
    taxes: reglages.taxes
      ? "La TPS et la TVQ s'ajoutent à ce montant."
      : "Aucune taxe n'est facturée : le fournisseur n'est pas inscrit aux fichiers de la TPS et de la TVQ (petit fournisseur). Si cela change, les taxes s'ajouteront aux factures suivantes, avec un avis au client.",
    // Sur une ligne, sans le point final : le modèle met le sien
    modalites: String(reglages.modalites || "").replace(/\s*\n\s*/g, " ").trim().replace(/[\s.;]+$/, "") || "virement bancaire ou comptant",
    date: dateLongue(v.aujourdhui || aujourdhuiQuebec()),
  };
  return String(modele || MODELE_ENTENTE).replace(/\{([a-z]+)\}/g, (tout, nom) => (nom in valeurs ? valeurs[nom] : tout));
}

// Libellé de la fréquence pour l'écran : « 175,00 $ par mois »
export const parPeriode = (abo) => `${argent(montantPeriode(abo.lignes))} par ${trouver(FREQUENCES, abo.frequence)?.court || "mois"}`;
