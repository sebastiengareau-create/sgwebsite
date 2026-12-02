// Automatisations programmables de l'Immobilier : déclencheurs, actions et
// phrase d'une règle — sans base de données, pour l'écran Automatisations
// comme pour le moteur (lib/immobilierRegles.js).

export const DECLENCHEURS = [
  { code: "BAIL_SIGNE", label: "un bail signé est déposé, ou ses signatures en ligne sont complètes", court: "Bail signé", bail: true },
  { code: "BAIL_CREE", label: "un nouveau bail est créé", court: "Nouveau bail", bail: true },
  { code: "PAIEMENT_RECU", label: "un paiement de loyer est inscrit", court: "Paiement reçu" },
];

// ordre : les actions d'un même événement se font dans cet ordre (l'accès à
// l'espace locataire avant la lettre de bienvenue, qui le mentionne alors)
export const ACTIONS = [
  { code: "LIEN_PORTAIL", label: "ouvrir l'espace locataire en ligne et en envoyer le lien par courriel", court: "Espace locataire", pour: ["BAIL_SIGNE", "BAIL_CREE"], courriel: "requis", ordre: 1 },
  { code: "LETTRE_BIENVENUE", label: "préparer la lettre de bienvenue", court: "Lettre de bienvenue", pour: ["BAIL_SIGNE", "BAIL_CREE"], courriel: "choix", ordre: 2 },
  { code: "RECU_PAIEMENT", label: "envoyer le reçu de loyer par courriel", court: "Reçu de loyer", pour: ["PAIEMENT_RECU"], courriel: "requis", ordre: 3 },
  { code: "AVISER", label: "m'aviser dans la cloche", court: "M'aviser", pour: ["BAIL_SIGNE", "BAIL_CREE", "PAIEMENT_RECU"], ordre: 4 },
];

// Règles proposées d'un clic (Automatisations → Suggestions)
export const SUGGESTIONS = [
  { declencheur: "BAIL_SIGNE", action: "LETTRE_BIENVENUE", moment: "TOUT_DE_SUITE", jours: 0, envoyer: true },
  { declencheur: "BAIL_SIGNE", action: "LIEN_PORTAIL", moment: "TOUT_DE_SUITE", jours: 0, envoyer: true },
  { declencheur: "PAIEMENT_RECU", action: "RECU_PAIEMENT", moment: "TOUT_DE_SUITE", jours: 0, envoyer: true },
];

const trouver = (liste, code) => liste.find((x) => x.code === code);

// « Quand un bail signé est déposé, préparer la lettre de bienvenue et
// l'envoyer par courriel aux locataires, 7 jours avant le début du bail. »
export function phraseRegle(r) {
  const d = trouver(DECLENCHEURS, r.declencheur);
  const a = trouver(ACTIONS, r.action);
  if (!d || !a) return "Règle inconnue";
  const envoi = a.courriel === "choix" && r.envoyer ? " et l'envoyer par courriel aux locataires" : "";
  const quand = d.bail && r.moment === "AVANT_DEBUT" ? `, ${r.jours} jour${r.jours > 1 ? "s" : ""} avant le début du bail (tout de suite si la date est passée)` : "";
  return `Quand ${d.label}, ${a.label}${envoi}${quand}.`;
}

// Règle reçue du navigateur → { regle } ou { erreur }
export function verifierRegle(entree = {}) {
  const d = trouver(DECLENCHEURS, entree.declencheur);
  if (!d) return { erreur: "Choisis quand l'automatisation se déclenche." };
  const a = trouver(ACTIONS, entree.action);
  if (!a || !a.pour.includes(d.code)) return { erreur: "Choisis ce qu'elle fait." };
  const moment = d.bail && entree.moment === "AVANT_DEBUT" ? "AVANT_DEBUT" : "TOUT_DE_SUITE";
  const jours = moment === "AVANT_DEBUT" ? Math.round(Number(entree.jours)) : 0;
  if (moment === "AVANT_DEBUT" && !(jours >= 1 && jours <= 90)) return { erreur: "Le moment va de 1 à 90 jours avant le début du bail." };
  const envoyer = a.courriel === "requis" ? true : a.courriel === "choix" ? entree.envoyer === true : false;
  return { regle: { declencheur: d.code, action: a.code, moment, jours, envoyer } };
}

