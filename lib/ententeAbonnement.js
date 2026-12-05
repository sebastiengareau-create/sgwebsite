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
//   {modalites} {avance} {date}
//
// {avance} : le paragraphe des premiers mois payés d'avance d'un nouveau
// contrat (Abonnement.moisAvance), vide sinon — sa ligne disparaît alors.
// Un modèle modifié qui ne l'a pas le reçoit tout de même, avant
// l'article 5 (sinon avant « Fait le »).

import { FREQUENCES, trouver, montantLigne, montantPeriode, dateLongue, jourISO, aujourdhuiQuebec, periodeAvance, arrondi } from "./abonnementsCalculs";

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
  ["{avance}", "les mois payés d'avance d'un nouveau contrat (rien sinon)"],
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
{avance}

5. Retard de paiement
Si une facture demeure impayée 30 jours après son échéance, le fournisseur peut, après un avis écrit au client, suspendre le service jusqu'au paiement complet du solde.

6. Modification du forfait
Toute modification du forfait (ajout ou retrait d'une option, changement de prix) est convenue par écrit entre les parties, par courriel au besoin, et s'applique à la facture suivante.

7. Fin de l'entente
Chaque partie peut mettre fin à l'entente par un avis écrit de 30 jours. Les périodes déjà facturées demeurent payables ; une période commencée n'est pas remboursée.

8. Renseignements et données
Les renseignements et les données que le client confie au fournisseur demeurent sa propriété. Le fournisseur les garde confidentiels et ne les utilise que pour rendre le service. À la fin de l'entente, il en remet une copie au client sur demande, dans les 30 jours.
Le logiciel offre une sauvegarde manuelle des données en tout temps et une sauvegarde automatique quotidienne envoyée par courriel, à régler dans Administrateur → Sauvegarde des données. Le client est responsable de faire ses sauvegardes, de régler la sauvegarde automatique et de conserver ses copies en lieu sûr ; le fournisseur n'est pas responsable d'une perte de données que ces sauvegardes auraient permis d'éviter.

9. Entente complète
La présente entente, avec les factures émises en vertu de celle-ci, constitue l'entente complète des parties au sujet du service.

Fait le {date}.`;

const argent = (n) => new Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD" }).format(Number(n) || 0).replace(/[  ]/g, " ");
const quantite = (q) => String(Number(q) || 0).replace(".", ",");

// Texte de la lettre. v : { entreprise, client, abonnement (avec lignes),
// reglages ({ taxes, modalites }), aujourdhui }
// Paragraphe des mois payés d'avance d'un nouveau contrat, ou ""
export function texteAvance(a = {}, reglages = {}) {
  const p = a.dateDebut ? periodeAvance(a.dateDebut, a) : null;
  if (!p) return "";
  const lignes = (a.lignes || []).filter((l) => String(l.description || "").trim());
  const parMois = montantPeriode(lignes);
  return `Nouveau contrat — coûts de création : pour défrayer les coûts de création et de mise en place du service, les ${p.mois} premiers mois sont payables d'avance, sur la première facture émise au début du service : ${argent(arrondi(parMois * p.mois))} (${argent(parMois)} × ${p.mois} mois)${reglages.taxes ? ", plus la TPS et la TVQ" : ""}. Ils couvrent le service du ${dateLongue(p.debut)} au ${dateLongue(p.fin)}. La facturation mensuelle reprend ensuite au ${p.mois + 1}e mois, le ${dateLongue(p.prochaine)}. Ces mois payés d'avance ne sont pas remboursables, même si l'entente prend fin avant leur terme.`;
}

// Le paragraphe {avance} dans le modèle : retiré s'il est vide, ajouté
// avant l'article 5 (ou « Fait le ») si le modèle ne l'a pas
function placerAvance(modele, avance) {
  if (modele.includes("{avance}")) return avance ? modele : modele.replace(/\n[ \t]*\{avance\}[ \t]*(?=\n|$)/g, "").replace(/\{avance\}/g, "");
  if (!avance) return modele;
  for (const re of [/\n\s*\n(?=5\.\s)/, /\n\s*\n(?=Fait le)/]) {
    const m = modele.match(re);
    if (m) return `${modele.slice(0, m.index)}\n{avance}${modele.slice(m.index)}`;
  }
  return `${modele}\n\n{avance}`;
}

export function texteEntente(modele, v) {
  const { entreprise = {}, client = {}, abonnement: a = {}, reglages = {} } = v;
  const annuel = a.frequence === "ANNUEL";
  const lignes = (a.lignes || []).filter((l) => String(l.description || "").trim());
  const total = montantPeriode(lignes);
  const jour = Number(a.jourFacturation) || 1;
  const avance = texteAvance(a, reglages);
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
      : `le ${jour === 1 ? "1er" : jour} de chaque mois, pour le mois qui commence${a.proratiser !== false && !avance ? " (la première facture au prorata des jours si le service commence un autre jour)" : ""}`,
    debut: a.dateDebut ? dateLongue(jourISO(a.dateDebut)) : "",
    fin: a.dateFin ? dateLongue(jourISO(a.dateFin)) : "",
    delai: String(a.delaiPaiement ?? 15),
    taxes: reglages.taxes
      ? "La TPS et la TVQ s'ajoutent à ce montant."
      : "Aucune taxe n'est facturée : le fournisseur n'est pas inscrit aux fichiers de la TPS et de la TVQ (petit fournisseur). Si cela change, les taxes s'ajouteront aux factures suivantes, avec un avis au client.",
    // Sur une ligne, sans le point final : le modèle met le sien
    modalites: String(reglages.modalites || "").replace(/\s*\n\s*/g, " ").trim().replace(/[\s.;]+$/, "") || "virement bancaire ou comptant",
    date: dateLongue(v.aujourdhui || aujourdhuiQuebec()),
    avance,
  };
  return placerAvance(String(modele || MODELE_ENTENTE), valeurs.avance).replace(/\{([a-z]+)\}/g, (tout, nom) => (nom in valeurs ? valeurs[nom] : tout));
}

// Libellé de la fréquence pour l'écran : « 175,00 $ par mois »
export const parPeriode = (abo) => `${argent(montantPeriode(abo.lignes))} par ${trouver(FREQUENCES, abo.frequence)?.court || "mois"}`;

// ---------- Lettre de bienvenue ----------
//
// Envoyée par courriel au client quand son entente revient signée (au
// choix, sur la fiche de l'abonnement) ou quand on la demande : merci, et
// ses accès à son appli. Texte type à adapter dans Réglages. Une ligne
// « Objet : … » en tête devient le sujet du courriel.

export const CHAMPS_BIENVENUE = [
  ["{contact}", "la personne-ressource du client (sinon le client)"],
  ["{client}", "le client"],
  ["{service}", "le titre de l'abonnement"],
  ["{adresse}", "l'adresse web de son appli"],
  ["{utilisateur}", "son nom d'utilisateur"],
  ["{motdepasse}", "son mot de passe"],
  ["{entreprise}", "votre entreprise"],
  ["{responsable}", "la personne qui signe pour votre entreprise"],
  ["{telephone}", "votre téléphone"],
  ["{courriel}", "votre courriel"],
];

export const MODELE_BIENVENUE = `Objet : Bienvenue ! Votre accès à notre logiciel

Bonjour {contact},

Merci de nous faire confiance ! Votre entente de service est signée et nous sommes très heureux de vous compter parmi nos clients.

Votre accès à notre logiciel est prêt. Voici vos accès :

Adresse web : {adresse}
Nom d'utilisateur : {utilisateur}
Mot de passe : {motdepasse}

Notre logiciel fonctionne à l'ordinateur, sur la tablette et sur le téléphone. Ajoutez-le à votre écran d'accueil : il s'ouvrira d'un toucher, en plein écran, comme une application.

Sur iPhone ou iPad :
1. Ouvrez l'adresse web dans Safari.
2. Touchez le bouton Partager (le carré avec une flèche vers le haut), en bas de l'écran.
3. Faites défiler et touchez « Sur l'écran d'accueil », puis « Ajouter ».

Sur Android :
1. Ouvrez l'adresse web dans Chrome.
2. Touchez le menu ⋮, en haut à droite.
3. Touchez « Ajouter à l'écran d'accueil » (ou « Installer l'application »), puis « Installer ».

Sur l'ordinateur (Windows ou Mac) :
1. Ouvrez l'adresse web dans Chrome ou Edge.
2. Cliquez sur l'icône d'installation à droite de la barre d'adresse (un écran avec une flèche), puis sur « Installer ». Sinon, dans le menu ⋮ ou …, choisissez « Installer ».
3. Le logiciel s'ouvre dans sa propre fenêtre, avec son icône sur le bureau et dans la barre des tâches. Avec Safari ou un autre navigateur, ajoutez simplement l'adresse à vos favoris.

Une fois connecté, nous vous suggérons de changer ce mot de passe pour un mot de passe de votre choix. Vous pouvez aussi, dans la section Employés, créer les accès de vos employés et modifier leurs mots de passe vous-même.

Nous sommes là pour vous accompagner dans vos débuts. Pour toute question, répondez simplement à ce courriel ou appelez-nous au {telephone}.

Au plaisir de travailler avec vous,

{responsable}
{entreprise}`;

// → { sujet, corps }. v : { entreprise, client, abonnement, acces:
// { adresse, utilisateur }, motDePasse }. Un champ vide devient
// « [mot de passe ?] » : bien visible à l'aperçu ; l'envoi l'exige.
export function texteBienvenue(modele, v) {
  const { entreprise = {}, client = {}, abonnement: a = {}, acces = {} } = v;
  const valeurs = {
    contact: String(a.contactNom || "").trim() || client.nom || "",
    client: client.nom || "",
    service: a.titre || "",
    adresse: acces.adresse || "",
    utilisateur: acces.utilisateur || "",
    motdepasse: v.motDePasse || "",
    entreprise: entreprise.nomEntreprise || "",
    responsable: String(entreprise.personneResponsable || "").trim() || entreprise.nomEntreprise || "",
    telephone: entreprise.telephone || "",
    courriel: entreprise.courriel || "",
  };
  const libelles = Object.fromEntries(CHAMPS_BIENVENUE.map(([c, l]) => [c.slice(1, -1), l]));
  const rempli = String(modele || MODELE_BIENVENUE).replace(/\r\n?/g, "\n").replace(/\{([a-z]+)\}/g, (tout, nom) => (nom in valeurs ? valeurs[nom] || `[${libelles[nom]} ?]` : tout));
  const objet = rempli.match(/^\s*Objet\s*:\s*(.+)\n*/);
  return {
    sujet: objet ? objet[1].trim() : `Bienvenue chez ${valeurs.entreprise}`,
    corps: (objet ? rempli.slice(objet[0].length) : rempli).trim(),
  };
}

// Adresse web inscrite → https://… ou null si illisible
export function adresseAppli(texte) {
  const t = String(texte || "").trim();
  if (!t) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
    if (!u.hostname.includes(".")) return null;
    return u.href.replace(/\/$/, "");
  } catch {
    return null;
  }
}
