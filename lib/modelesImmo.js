// Modèles de lettres de l'Immobilier : lettres types du propriétaire (entente
// de paiement, attestation de loyer, avis de travaux…) dont les champs entre
// accolades — {locataires}, {adresse_logement}, {loyer}… — se remplissent avec
// la fiche du bail. Offertes dans « Générer un document » de la fiche du bail :
// le texte rempli reste modifiable, puis devient un PDF à l'en-tête de
// l'entreprise (lib/pdfImmobilier.js, lettreModele), rangé dans les documents
// du bail, à imprimer, envoyer par courriel ou faire signer en ligne.
//
// Gardés dans le réglage immo_modeles (lib/immobilier.js) ; tant qu'il
// n'existe pas, les modèles de départ ci-dessous sont offerts. Aucune
// dépendance serveur ici : le remplissage se fait dans le navigateur.

import { etatCompte, nomLogement, adresseLogement } from "./immobilierCalculs";
import { argent } from "./format";

// Qui signe une lettre faite d'un modèle
export const SIGNATURES_MODELE = [
  { code: "AUCUNE", label: "Signée par le locateur seulement (lettre, avis)" },
  { code: "LOCATAIRES", label: "À faire signer par les locataires" },
  { code: "PARTIES", label: "À faire signer par le locateur et les locataires (entente)" },
];

// Où ranger le document généré (CATEGORIES_DOCUMENTS)
export const CATEGORIES_MODELE = ["AVIS", "BAIL", "LOCATAIRE", "AUTRE"];

export const CHAMPS_MODELE = {
  date: "Date du document",
  locataires: "Nom des locataires",
  adresse_logement: "Adresse du logement",
  logement: "Logement (n°)",
  immeuble: "Nom de l'immeuble",
  loyer: "Loyer mensuel",
  jour_paiement: "Jour du paiement (1er…)",
  date_debut: "Début du bail",
  date_fin: "Fin du bail",
  solde: "Solde du compte",
  en_retard: "Montant en retard",
  entreprise: "Nom de l'entreprise (locateur)",
  adresse_entreprise: "Adresse de l'entreprise",
  telephone_entreprise: "Téléphone de l'entreprise",
  courriel_entreprise: "Courriel de l'entreprise",
  signataire: "Signataire (personne responsable)",
};

export const MAX_MODELE = { nom: 120, note: 600, contenu: 20000 };

const dateLongue = (d) => new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(d)).replace(/^1 /, "1er ");

// Valeurs des champs pour un bail. bail : logement.immeuble, locataires,
// charges, paiements ; entreprise : obtenirInfosEntreprise() ; date :
// « AAAA-MM-JJ » (date du document)
export function valeursModele(bail, entreprise = {}, date) {
  const compte = etatCompte(bail);
  const noms = bail.locataires.map((l) => l.nom);
  const jour = bail.jourPaiement || 1;
  return {
    date: date ? dateLongue(`${date.slice(0, 10)}T12:00:00Z`) : "",
    locataires: noms.length > 1 ? `${noms.slice(0, -1).join(", ")} et ${noms.at(-1)}` : noms[0] || "",
    adresse_logement: adresseLogement(bail.logement),
    logement: nomLogement(bail.logement),
    immeuble: bail.logement?.immeuble?.nom || "",
    loyer: argent(bail.loyer),
    jour_paiement: jour === 1 ? "1er" : String(jour),
    date_debut: bail.dateDebut ? dateLongue(bail.dateDebut) : "",
    date_fin: bail.dateFin ? dateLongue(bail.dateFin) : "",
    solde: argent(Math.max(compte.solde ?? 0, 0)),
    en_retard: argent(compte.enRetard || 0),
    entreprise: entreprise.nomEntreprise || "",
    adresse_entreprise: [entreprise.adresseLigne1, [entreprise.ville, entreprise.province, entreprise.codePostal].filter(Boolean).join(" ")].filter(Boolean).join(", "),
    telephone_entreprise: entreprise.telephone || "",
    courriel_entreprise: entreprise.courriel || "",
    signataire: entreprise.personneResponsable || entreprise.nomEntreprise || "",
  };
}

// Remplace chaque {champ} connu ; un champ vide devient « [Fin du bail ?] »,
// bien visible, à compléter. Un {texte} inconnu reste tel quel.
export function remplirModeleImmo(contenu, valeurs) {
  return String(contenu || "").replace(/\{([a-z_]+)\}/g, (tout, cle) => {
    if (!Object.hasOwn(CHAMPS_MODELE, cle)) return tout;
    return valeurs[cle] ? String(valeurs[cle]) : `[${CHAMPS_MODELE[cle]} ?]`;
  });
}

// Passages encore à compléter : [ … ] laissés par le modèle ou par un champ vide
export const aCompleter = (texte) => String(texte || "").match(/\[[^\]\n]+\]/g) || [];

// Modèle reçu de l'écran → modèle propre, ou { erreur }
export function validerModele(m = {}) {
  const nom = String(m.nom || "").replace(/\s+/g, " ").trim().slice(0, MAX_MODELE.nom);
  const contenu = String(m.contenu || "").replace(/\r\n?/g, "\n").replace(/\s+$/, "").slice(0, MAX_MODELE.contenu);
  if (!nom) return { erreur: "Donne un nom au modèle." };
  if (!contenu.trim()) return { erreur: "Le texte du modèle est vide." };
  return {
    modele: {
      id: /^[a-z0-9-]{1,60}$/.test(m.id || "") ? m.id : `m-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      nom,
      contenu,
      note: String(m.note || "").trim().slice(0, MAX_MODELE.note),
      signature: SIGNATURES_MODELE.some((s) => s.code === m.signature) ? m.signature : "AUCUNE",
      categorie: CATEGORIES_MODELE.includes(m.categorie) ? m.categorie : "AVIS",
    },
  };
}

// Le texte suit l'en-tête de l'entreprise, la date, les locataires et leur
// adresse, et le titre (nom du modèle, modifiable) : il commence donc à la
// formule d'appel. Les crochets [ … ] marquent ce qu'il reste à écrire.
export const MODELES_DEPART = [
  {
    id: "depart-entente-paiement",
    nom: "Entente de paiement",
    signature: "PARTIES",
    categorie: "BAIL",
    note: "Pour un loyer en retard : à faire signer en ligne par les deux parties. En cas de défaut, l'entente signée sert de preuve au TAL.",
    contenu: `Le présent document constate l'entente intervenue entre {entreprise}, locateur, et {locataires}, locataire(s) du logement situé au {adresse_logement}, au sujet du loyer en retard.

Montant dû à ce jour : {en_retard}

Ce montant sera remboursé en [nombre] versements de [montant] $, payables le [date du premier versement], puis [chaque semaine / chaque mois], en plus du loyer courant de {loyer}, payable le {jour_paiement} de chaque mois.

Tant que les versements et le loyer courant sont payés aux dates prévues, le locateur s'abstient de toute démarche de recouvrement pour ce montant. Si un versement ou un loyer n'est pas payé à sa date, le solde entier devient exigible et le locateur pourra exercer ses recours, notamment devant le Tribunal administratif du logement.

Cette entente ne modifie pas les autres conditions du bail.`,
  },
  {
    id: "depart-attestation-loyer",
    nom: "Attestation de résidence et de loyer",
    signature: "AUCUNE",
    categorie: "LOCATAIRE",
    note: "Remise à la demande du locataire (banque, garderie, aide sociale, changement d'adresse…).",
    contenu: `À qui de droit,

{entreprise} atteste que {locataires} habite(nt) le logement situé au {adresse_logement}, en vertu d'un bail en vigueur depuis le {date_debut}.

Le loyer mensuel est de {loyer}, payable le {jour_paiement} de chaque mois.

[Facultatif : le loyer est payé régulièrement et le compte est à jour.]

Cette attestation est remise à la demande du locataire, pour servir à ses démarches. Pour toute vérification, communiquez avec nous au {telephone_entreprise}.`,
  },
  {
    id: "depart-avis-travaux",
    nom: "Avis de travaux et d'interruption de service",
    signature: "AUCUNE",
    categorie: "AVIS",
    note: "Travaux courants, coupure d'eau ou d'électricité. Des travaux majeurs qui exigent d'évacuer le logement demandent l'avis prévu à l'article 1922 du Code civil (délais et mentions propres). Pour entrer dans le logement : l'avis d'accès de 24 h.",
    contenu: `Madame, Monsieur,

Nous vous avisons que des travaux seront effectués à l'immeuble {immeuble}.

Nature des travaux : [décrire les travaux]
Date : [date], de [heure] à [heure]
Effet pour vous : [coupure d'eau, d'électricité, accès au stationnement…]

Nous ferons notre possible pour limiter les inconvénients. Pour toute question, communiquez avec nous au {telephone_entreprise}.

Merci de votre compréhension.`,
  },
  {
    id: "depart-trouble-jouissance",
    nom: "Avis — trouble de voisinage",
    signature: "AUCUNE",
    categorie: "AVIS",
    note: "Premier avis écrit après des plaintes (bruit, odeurs, espaces communs…). Garde une copie : il sert de preuve si les troubles continuent.",
    contenu: `Madame, Monsieur,

Des plaintes nous ont été rapportées au sujet de [bruit excessif / odeurs / encombrement des espaces communs…] provenant de votre logement, notamment le [date].

Nous vous rappelons que le locataire doit se conduire de manière à ne pas troubler la jouissance normale des autres locataires (article 1860 du Code civil du Québec) et respecter le règlement de l'immeuble.

Nous vous demandons de prendre les mesures nécessaires pour que la situation ne se reproduise pas. Si les troubles persistent, nous pourrions devoir nous adresser au Tribunal administratif du logement.

Nous comptons sur votre collaboration.`,
  },
  {
    id: "depart-sous-location",
    nom: "Réponse à une demande de sous-location ou de cession",
    signature: "AUCUNE",
    categorie: "AVIS",
    note: "Réponds dans les 15 jours de la réception de l'avis du locataire, sinon tu es réputé consentir ; un refus doit reposer sur un motif sérieux (articles 1870 et 1871 du Code civil). Garde la version qui convient et efface l'autre.",
    contenu: `Madame, Monsieur,

Nous avons reçu le [date de réception] votre avis de [sous-location / cession de bail] du logement situé au {adresse_logement} en faveur de [nom de la personne].

[Nous y consentons. La personne pourra communiquer avec nous au {telephone_entreprise} pour les clés et l'accès à l'immeuble.]

[Nous refusons d'y consentir, pour le motif sérieux suivant : …]

Veuillez agréer, Madame, Monsieur, nos salutations distinguées.`,
  },
  {
    id: "depart-fin-bail",
    nom: "Accusé de réception — départ du locataire",
    signature: "AUCUNE",
    categorie: "AVIS",
    note: "Quand le locataire avise qu'il ne renouvelle pas son bail.",
    contenu: `Madame, Monsieur,

Nous accusons réception de votre avis de non-reconduction du bail du logement situé au {adresse_logement}, reçu le [date de réception].

Votre bail prendra donc fin le {date_fin}. Le logement devra être libéré et les clés remises au plus tard à cette date, à [heure].

Nous communiquerons avec vous pour convenir de l'état des lieux de sortie et des visites du logement par des locataires éventuels, avec un préavis de 24 heures.

Merci de nous laisser votre nouvelle adresse, pour vous faire parvenir votre relevé 31 et tout autre document.`,
  },
  {
    id: "depart-remise-cles",
    nom: "Remise des clés",
    signature: "PARTIES",
    categorie: "BAIL",
    note: "À l'arrivée ou au départ du locataire : signée par les deux parties.",
    contenu: `Le locateur, {entreprise}, et le(s) locataire(s), {locataires}, confirment la remise des clés et accès suivants pour le logement situé au {adresse_logement} :

Clés du logement : [nombre]
Clés de l'entrée de l'immeuble : [nombre]
Clé de la boîte aux lettres : [nombre]
Télécommande, carte ou puce d'accès : [nombre]
Autres : [rangement, buanderie…]

Date de la remise : {date}

Les clés remises restent la propriété du locateur et lui seront rendues à la fin du bail. Toute clé perdue doit lui être signalée sans délai.`,
  },
];
