// Paiement par virement Interac — calculs purs, communs au serveur
// (lib/interac.js) et aux écrans. Vérifiés par npm run test:copropriete.
//
// Sans fournisseur de paiement, l'appli ne voit pas les dépôts de la
// banque : le copropriétaire ou le locataire envoie le virement de sa banque
// au courriel indiqué, puis le déclare à son portail ; le gestionnaire le
// confirme quand l'argent est déposé (le paiement s'inscrit alors au compte)
// ou le refuse avec un motif.

export const STATUTS_INTERAC = [
  { code: "EN_ATTENTE", label: "À confirmer", couleur: "#C98A1B" },
  { code: "CONFIRMEE", label: "Reçu", couleur: "#3E8E5A" },
  { code: "REFUSEE", label: "Non reçu", couleur: "#C2453B" },
];

export const REGLAGES_INTERAC_DEFAUT = { actif: false, courriel: "", beneficiaire: "", instructions: "" };
export const MONTANT_MAX_INTERAC = 25000; // au-delà, la limite usuelle d'un virement est dépassée
export const EN_ATTENTE_MAX = 5; // déclarations à confirmer par unité ou par bail

const COURRIEL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Réglages saisis → { reglages } ou { erreur }
export function validerReglagesInterac(entree, avant = REGLAGES_INTERAC_DEFAUT) {
  const r = { ...REGLAGES_INTERAC_DEFAUT, ...avant };
  if (entree.courriel !== undefined) r.courriel = String(entree.courriel || "").trim().toLowerCase().slice(0, 160);
  if (entree.beneficiaire !== undefined) r.beneficiaire = String(entree.beneficiaire || "").trim().slice(0, 120);
  if (entree.instructions !== undefined) r.instructions = String(entree.instructions || "").trim().slice(0, 1000);
  if (entree.actif !== undefined) r.actif = entree.actif === true;
  if (r.courriel && !COURRIEL.test(r.courriel)) return { erreur: "Le courriel où envoyer les virements n'est pas valide." };
  if (r.actif && !r.courriel) return { erreur: "Indique le courriel où les virements Interac doivent être envoyés." };
  return { reglages: r };
}

// Déclaration saisie au portail → { data } ou { erreur }
//   solde : ce qui est dû, pour signaler un montant plus élevé (permis : paiement d'avance)
export function validerDeclaration(entree, { maintenant = new Date() } = {}) {
  const montant = Math.round(Number(String(entree?.montant ?? "").replace(/\s/g, "").replace(",", ".").replace("$", "")) * 100) / 100;
  if (!(montant > 0)) return { erreur: "Indiquez le montant du virement." };
  if (montant > MONTANT_MAX_INTERAC) return { erreur: `Un virement Interac ne dépasse pas ${MONTANT_MAX_INTERAC.toLocaleString("fr-CA")} $.` };
  const texte = String(entree?.dateEnvoi || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texte)) return { erreur: "Indiquez la date de l'envoi." };
  const dateEnvoi = new Date(`${texte}T12:00:00Z`);
  if (Number.isNaN(dateEnvoi.getTime())) return { erreur: "Date invalide." };
  const ecart = (dateEnvoi - maintenant) / 86400000;
  if (ecart > 1) return { erreur: "La date de l'envoi ne peut pas être dans l'avenir." };
  if (ecart < -60) return { erreur: "Un virement de plus de 60 jours : écrivez plutôt au gestionnaire." };
  const reference = String(entree?.reference || "").trim().slice(0, 60) || null;
  const message = String(entree?.message || "").trim().slice(0, 500) || null;
  return { data: { montant, dateEnvoi, reference, message } };
}

// Une déclaration semblable (même montant, envoyé à moins de 3 jours) déjà
// à confirmer ou reçue → elle n'est pas refaite (double clic, doublon)
export function doublonDeclaration(data, existantes) {
  return existantes.find((d) => d.statut !== "REFUSEE"
    && Math.abs(d.montant - data.montant) < 0.005
    && Math.abs(new Date(d.dateEnvoi) - data.dateEnvoi) < 3 * 86400000) || null;
}

// Banques offertes par « Ouvrir ma banque » au portail : aucun lien ne
// prépare un virement Interac d'une banque à l'autre (ni l'appli ni Interac
// ne le permettent) ; on ouvre donc la page de connexion de la banque
// (sinon son site), où la personne se connecte — au téléphone, son appli s'ouvre souvent d'elle-même —, avec
// le courriel déjà copié. Choix retenu sur l'appareil.
export const BANQUES_INTERAC = [
  { id: "desjardins", nom: "Desjardins", url: "https://accweb.mouv.desjardins.com/identifiantunique/securite-garantie/authentification/auth/manuel?domaineVirtuel=desjardins&langueCible=fr&navigMW=mm" },
  { id: "bnc", nom: "Banque Nationale", url: "https://connexion.bnc.ca/" },
  { id: "rbc", nom: "RBC Banque Royale", url: "https://secure.royalbank.com/statics/login-service-ui/index#/full/signin?LANGUAGE=FRENCH" },
  { id: "td", nom: "TD", url: "https://authentication.td.com/uap-ui/?consumer=easyweb&locale=fr_CA#/uap/login" },
  { id: "bmo", nom: "BMO", url: "https://www.bmo.com/fr-ca/principal/particuliers/" },
  { id: "scotia", nom: "Banque Scotia", url: "https://www.scotiabank.com/ca/fr/particuliers.html" },
  { id: "cibc", nom: "CIBC", url: "https://secure.cibc.com/etc/designs/cibcsecure/client/index.html?entryPointId=2411&ui_locales=fr-CA" },
  { id: "tangerine", nom: "Tangerine", url: "https://www.tangerine.ca/fr" },
  { id: "laurentienne", nom: "Banque Laurentienne", url: "https://www.banquelaurentienne.ca/" },
  { id: "simplii", nom: "Simplii", url: "https://www.simplii.com/fr/accueil.html" },
];

// Montant à copier dans la banque : « 1234.50 » (point, sans espace ni $,
// accepté par tous les champs de montant)
export function montantACopier(montant) {
  const n = Number(String(montant ?? "").replace(/\s/g, "").replace(",", ".").replace("$", ""));
  return n > 0 ? n.toFixed(2) : "";
}

// Message suggéré du virement, pour que le gestionnaire sache à quoi il sert :
// « Cotisation — Unité 101 · Le Pavillon du Canal », « Loyer — 220 Richelieu,
// app. 3 » ; 100 caractères au plus (toutes les banques l'acceptent)
export function messageVirement(quoi, libelle) {
  return [quoi, libelle].map((x) => String(x || "").replace(/\s+/g, " ").trim()).filter(Boolean).join(" — ").slice(0, 100);
}

// Tout le nécessaire en un seul texte (« Tout copier »)
export function texteVirement({ courriel, beneficiaire, montant, message }) {
  return [
    `Destinataire : ${courriel}`,
    beneficiaire ? `Nom : ${beneficiaire}` : "",
    montantACopier(montant) ? `Montant : ${montantACopier(montant)} $` : "",
    message ? `Message : ${message}` : "",
  ].filter(Boolean).join("\n");
}
