// Jobs en déplacement (/gerant/jobs-deplacement) et Mes tâches (/mes-taches) :
// les panneaux de route du bandeau, la phrase, les chiffres et les étapes d'un
// envoi. Calculs et textes seulement, vérifiés par npm run test:garage.
import { noms, pluriel } from "./bonsVisuel";
import { cleJourQuebec } from "./regroupementDates";
import { heureCourte, quandCourt, recusParJour } from "./notificationsVisuel";
import { STATUTS_ACTIFS, STATUTS_ENVOI } from "./statutsEnvoi";

export const estActif = (e) => STATUTS_ACTIFS.includes(e.statut);
export const enDeplacement = (e) => e.statut === "EN_ROUTE" || e.statut === "SUR_PLACE";
export const estAvise = (e) => e.avisPar.length > 0 || e.smsStatut === "ENVOYE";
// Ce qu'on lit dans la liste : l'étape, et pour un envoi jamais ouvert, s'il a été reçu
export const COULEURS_ENVOI = { ENVOYE: "#d98b1c", VU: "#2563a8", EN_ROUTE: "#7c5cc4", SUR_PLACE: "#17777a", TERMINE: "#2f8f4f", ANNULE: "#8a94a3" };
export const nomVehicule = (v) => (v ? [v.annee, v.marque, v.modele].filter(Boolean).join(" ") : "");
export const nomEtape = (e) => (e.statut === "ENVOYE" ? (estAvise(e) ? "Pas encore vu" : "Pas avisé") : STATUTS_ENVOI[e.statut].label);

const RANG = ["SUR_PLACE", "EN_ROUTE", "ENVOYE", "VU", "TERMINE", "ANNULE"];
// Sur la route d'abord, puis ce qui n'a pas été vu, puis les plus récents
export const ordonnerEnvois = (envois) => [...envois].sort((a, b) => RANG.indexOf(a.statut) - RANG.indexOf(b.statut) || new Date(b.termineLe || b.envoyeLe) - new Date(a.termineLe || a.envoyeLe));

// Un panneau de route par bon en cours : qui y va, et où ils en sont
export function panneauxDeRoute(envois) {
  const bons = new Map();
  for (const e of ordonnerEnvois(envois.filter(estActif))) {
    if (!bons.has(e.bon.id)) bons.set(e.bon.id, { ...e, equipe: [] });
    bons.get(e.bon.id).equipe.push(e.employe?.nom.split(/\s+/)[0]);
  }
  return [...bons.values()];
}

export function phraseDeplacements(envois, maintenant = new Date()) {
  const actifs = envois.filter(estActif), route = actifs.filter(enDeplacement);
  if (!actifs.length) return "Personne en déplacement. Envoie un bon à un employé : il le reçoit sur son téléphone, avec l'adresse.";
  const gens = [...new Set(route.map((e) => e.employe.nom))];
  const debut = gens.length ? `${noms(gens)} ${gens.length > 1 ? "sont" : "est"} en déplacement.` : `${pluriel(actifs.length, "bon")} ${actifs.length > 1 ? "envoyés" : "envoyé"}, personne n'est encore parti.`;
  const oublies = actifs.filter((e) => e.statut === "ENVOYE");
  if (oublies.length === 1) return `${debut} ${oublies[0].employe.nom} n'a pas encore vu le bon envoyé ${quandEnvoye(oublies[0].envoyeLe, maintenant)}.`;
  return oublies.length ? `${debut} ${oublies.length} envois n'ont pas encore été vus.` : debut;
}
// « à 8 h 12 », « hier », « le 28 déc. »
function quandEnvoye(date, maintenant) {
  const q = quandCourt(date, maintenant);
  return q === "hier" ? q : cleJourQuebec(date) === cleJourQuebec(maintenant) ? `à ${q}` : `le ${q}`;
}

export function chiffresDeplacements(envois, maintenant = new Date()) {
  const n = (s) => envois.filter((e) => e.statut === s).length;
  const finis = envois.filter((e) => e.statut === "TERMINE");
  return { pasVus: n("ENVOYE"), vus: n("VU"), enRoute: n("EN_ROUTE"), surPlace: n("SUR_PLACE"), termines: finis.length, annules: n("ANNULE"), parJour: recusParJour(finis.map((e) => ({ creeLe: e.termineLe })), maintenant) };
}

// Les étapes de l'envoi : fait, ici (où il en est) ou à venir, avec l'heure
// quand on la connaît
export function etapesEnvoi(e, maintenant = new Date()) {
  const ordre = ["ENVOYE", "VU", "EN_ROUTE", "SUR_PLACE", "TERMINE"], ici = ordre.indexOf(e.statut);
  const heures = { ENVOYE: e.envoyeLe, VU: e.vuLe, TERMINE: e.statut === "TERMINE" && e.termineLe };
  return ordre.map((s, i) => ({ cle: s, nom: STATUTS_ENVOI[s].label, fait: i < ici || (s === "TERMINE" && i === ici), ici: i === ici && s !== "TERMINE", quand: heures[s] ? quandCourt(heures[s], maintenant) : null }));
}

export const adresseClient = (c) => [c.adresse, c.ville, c.codePostal].filter(Boolean).join(", ");
export const itineraire = (c) => (adresseClient(c) ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(adresseClient(c))}` : null);

// ---------- Mes tâches ----------

// Ce que l'employé fait ensuite, selon où il en est
export const PROCHAINE = {
  ENVOYE: { statut: "EN_ROUTE", nom: "Je pars", icone: "camion" },
  VU: { statut: "EN_ROUTE", nom: "Je pars", icone: "camion" },
  EN_ROUTE: { statut: "SUR_PLACE", nom: "Je suis arrivé", icone: "epingle" },
  SUR_PLACE: { statut: "TERMINE", nom: "C'est terminé", icone: "crochet" },
};
// Celui qu'il fait en premier, puis ceux prévus le plus tôt
export const ordonnerTaches = (envois) => envois.filter((e) => PROCHAINE[e.statut])
  .sort((a, b) => enDeplacement(b) - enDeplacement(a) || (a.bon.datePrevue ? new Date(a.bon.datePrevue) : Infinity) - (b.bon.datePrevue ? new Date(b.bon.datePrevue) : Infinity) || new Date(a.envoyeLe) - new Date(b.envoyeLe));

export function phraseTaches(taches, termines = 0) {
  if (!taches.length) return termines ? `Tout est fait : ${pluriel(termines, "job")} ${termines > 1 ? "terminées" : "terminée"} aujourd'hui.` : "Rien à faire en déplacement pour l'instant. Un bon qu'on t'envoie arrive ici.";
  const [t] = taches, reste = taches.length - 1;
  const debut = t.statut === "SUR_PLACE" ? `Tu es chez ${t.bon.client.nom}.` : t.statut === "EN_ROUTE" ? `En route vers ${t.bon.client.nom}.` : `${reste ? "Commence par" : "À faire :"} ${t.bon.client.nom}${t.bon.datePrevue ? `, ${heurePrevue(t.bon.datePrevue)}` : ""}.`;
  return (reste ? `${debut} ${pluriel(reste, "autre")} ensuite.` : debut).replace("inc..", "inc."); // « … chez Transport Roy inc. »
}
const heurePrevue = (d) => `prévu ${cleJourQuebec(d) === cleJourQuebec(new Date()) ? "aujourd'hui" : `le ${quandCourt(d)}`} à ${heureCourte(d)}`;
