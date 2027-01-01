// Textos (/textos) : où en est chaque conversation, les téléphones du bandeau,
// la phrase et les chiffres. Calculs et textes seulement, vérifiés par
// npm run test:garage ; données : lib/textosAuto.js (listerConversations).
import { pluriel } from "./bonsVisuel";
import { quandCourt, recusParJour } from "./notificationsVisuel";
import { numeroLisible } from "./textos";

const VERT = "#2f8f4f", AMBRE = "#d98b1c", ROUGE = "#c0392b", BLEU = "#2563a8", GRIS = "#8a94a3";
export const COULEURS_TEXTOS = { VERT, AMBRE, ROUGE, BLEU, GRIS };

export const ETATS_CONVERSATION = {
  A_LIRE: { nom: "À lire", couleur: AMBRE },
  ECHEC: { nom: "Non livré", couleur: ROUGE },
  RECU: { nom: "Lu", couleur: GRIS },
  ENVOYE: { nom: "Envoyé", couleur: BLEU },
  LIVRE: { nom: "Livré", couleur: VERT },
};
export const VUES_TEXTOS = {
  TOUTES: { nom: "Toutes", vide: "Aucun texto pour l'instant." },
  A_LIRE: { nom: "À lire", vide: "Toutes les réponses sont lues." },
  ECHEC: { nom: "Non livrés", vide: "Tous les derniers textos sont bien partis." },
};

// Le dernier texto décide ; une réponse pas lue passe avant
export function etatConversation(c) {
  if (c.nonLus > 0) return "A_LIRE";
  if (c.dernier.direction === "ENTRANT") return "RECU";
  return ["ECHEC", "LIVRE"].includes(c.dernier.statut) ? c.dernier.statut : "ENVOYE";
}
export const nomConversation = (c) => c.clientNom || numeroLisible(c.telephone);

// Sur les téléphones du bandeau : les réponses à lire, les textos qui ne sont
// pas partis, puis les plus récents (l'ordre reçu)
export function conversationsPressantes(conversations) {
  const rang = (c) => ["A_LIRE", "ECHEC"].indexOf(etatConversation(c)) >>> 0;
  return [...conversations].sort((a, b) => rang(a) - rang(b));
}

// nonLus : toutes les réponses à lire ; echecs : conversations dont le dernier
// texto n'est pas parti
export function phraseTextos(conversations, { nonLus, maintenant = new Date() }) {
  if (!conversations.length) return "Aucun texto encore. Les réponses des clients arriveront ici.";
  const aLire = conversations.filter((c) => c.nonLus > 0), echecs = conversations.filter((c) => etatConversation(c) === "ECHEC");
  const suite = echecs.length === 1 ? ` Le texto à ${nomConversation(echecs[0])} n'est pas parti.` : echecs.length ? ` ${echecs.length} textos ne sont pas partis.` : "";
  if (nonLus && aLire.length) {
    const quand = quandCourt(aLire[0].dernier.creeLe, maintenant), de = nomConversation(aLire[0]);
    return `${nonLus === 1 ? "Une réponse à lire," : `${nonLus} réponses à lire, la dernière`} de ${de} (${quand}).${suite}`;
  }
  return `Toutes les réponses sont lues.${suite}`;
}

// Sept derniers jours : recus et envoyes { total, jours }, tousSeuls (partis
// sans personne) ; textos : { direction, creeLe, type, employeNom }
export function semaineTextos(textos, maintenant = new Date()) {
  const compte = (liste) => { const jours = recusParJour(liste, maintenant); return { total: jours.reduce((s, j) => s + j.total, 0), jours }; };
  const envoyes = textos.filter((t) => t.direction === "SORTANT"), seuls = envoyes.filter((t) => !t.employeNom);
  return { recus: compte(textos.filter((t) => t.direction === "ENTRANT")), envoyes: { ...compte(envoyes), tousSeuls: compte(seuls).total } };
}
export const noteEnvoyes = ({ total, tousSeuls }) => (!total ? "aucun" : !tousSeuls ? "tous écrits à la main" : tousSeuls === total ? "tous partis tout seuls" : `dont ${pluriel(tousSeuls, "automatique")}`);

// Ce qu'est un texto, et s'il s'est rendu : la conversation et le journal
export const LIBELLES_TYPES = {
  MESSAGE: "Message", VEHICULE_PRET: "Véhicule prêt", RAPPEL_RDV: "Rappel de rendez-vous", LIEN: "Lien au client",
  RAPPEL: "Rappel", ESSAI: "Essai", AUTO_REPONSE: "Réponse automatique", REPONSE: "Réponse du client",
  FACTURE_ABO: "Facture d'abonnement", RAPPEL_ABO: "Rappel de facture d'abonnement",
};
export const STATUTS_TEXTO = {
  ENVOYE: { libelle: "Envoyé", couleur: "var(--text-muted)", fond: "var(--surface-alt)" },
  LIVRE: { libelle: "Livré", couleur: "var(--success)", fond: "var(--success-fond)" },
  ECHEC: { libelle: "Échec", couleur: "var(--danger)", fond: "var(--danger-fond)" },
  RECU: { libelle: "Reçu", couleur: "var(--info, var(--text))", fond: "var(--surface-alt)" },
};
