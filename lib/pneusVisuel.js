// Entreposage de pneus (/pneus) : ce qu'il y a à faire avec chaque jeu — sa
// couleur sur le plan de l'entrepôt —, le rendez-vous de la pose, la phrase et
// les étiquettes du bandeau. Sans base de données, client et serveur ; les
// règles (saison, usure, plan) sont dans lib/pneusCalculs.js, les données dans
// lib/tableauPneus.js. Vérifié par npm run test:pneus.

import { SAISONS, compteARebours, dejaRappele, entreLe, estARappeler, estOublie, evaluerJeu, libelleJeu } from "./pneusCalculs";
import { nomVehicule, vehiculeDuRendezVous } from "./clientsVisuel";
import { normaliserRecherche } from "./recherche";

const FUSEAU = "America/Toronto";
const BLEU = "#3b74c9", AMBRE = "#d08a12", VERT = "#2f9e57", ROUGE = "#c23a32", VIOLET = "#7c5cc4", GRIS = "#64748b";

// Un jeu n'a qu'un état : le premier qui s'applique, dans cet ordre.
// classe : .facture-statut ; court : sur l'étiquette du bandeau
export const ETATS_PNEUS = {
  REMPLACER: { nom: "À remplacer", couleur: ROUGE, icone: "alerte", classe: "retard" },
  OUBLIE: { nom: "Oublié", couleur: VIOLET, icone: "horloge", classe: "attente" },
  RDV: { nom: "Rendez-vous pris", court: "Rendez-vous", couleur: VERT, icone: "calendrier", classe: "payee" },
  RAPPELER: { nom: "À rappeler", couleur: AMBRE, icone: "telephone", classe: "attente" },
  RAPPELE: { nom: "Rappelé", couleur: BLEU, icone: "telephone", classe: "retour" },
  RANGE: { nom: "Rangé", couleur: GRIS, icone: "crochet", classe: "annulee" },
  POSE: { nom: "Sur le véhicule", couleur: VERT, icone: "vehicule", classe: "payee" },
  REMIS: { nom: "Remis au client", couleur: GRIS, icone: "crochet", classe: "annulee" },
};
export const SUR_LE_PLAN = ["RAPPELER", "RAPPELE", "RDV", "REMPLACER", "OUBLIE", "RANGE"];

// Est-ce un rendez-vous pour poser des pneus ? Un changement d'huile en janvier
// ou une crevaison ne veut pas dire que la pose de mars est prise.
const POSER = /\b(pos\w*|chang\w*|install\w*|mont\w*|permut\w*|hiver|ete|saison)\b/;
export const parleDePneus = (r) => [r.motif, ...(r.taches || [])].map(normaliserRecherche).some((t) => /changement de saison/.test(t) || (/\bpneus?\b/.test(t) && POSER.test(t)));

// Le prochain rendez-vous d'un jeu : { pose, autre } — pose : celui où l'on
// pose des pneus ; autre : une visite pour autre chose, avant. rdvs : ceux à
// venir de son client, du plus proche au plus loin, { date, motif, taches,
// vehiculeDetails, vehiculeInfo, vehiculeId (celui du bon) } ; un rendez-vous
// qui nomme un autre véhicule du client ne compte pas.
export function rendezVousDuJeu(jeu, rdvs = [], vehicules = []) {
  // Le sien d'abord : un client peut avoir deux fois le même véhicule au dossier
  const autos = [...vehicules].sort((a, b) => (b.id === jeu.vehiculeId) - (a.id === jeu.vehiculeId));
  const siens = rdvs.filter((r) => {
    if (!jeu.vehiculeId) return true;
    if (r.vehiculeId) return r.vehiculeId === jeu.vehiculeId;
    if (!r.vehiculeDetails && !r.vehiculeInfo) return true;
    const reconnu = vehiculeDuRendezVous(r.vehiculeDetails, r.vehiculeInfo, autos);
    return reconnu ? reconnu.id === jeu.vehiculeId : false;
  });
  const pose = siens.find(parleDePneus) || null;
  return { pose, autre: siens.find((r) => r !== pose && !parleDePneus(r)) || null };
}

// → { code, ...evaluerJeu, avis } : l'état du jeu et son usure. contexte :
// { aVenir, seuils, maintenant }
export function etatPneus(jeu, { aVenir, seuils, maintenant = new Date() }) {
  const usure = evaluerJeu(jeu, seuils, maintenant);
  const code = jeu.statut === "REMIS" ? "REMIS"
    : usure.code === "REMPLACER" ? "REMPLACER"
    : jeu.statut === "POSE" ? "POSE"
    : estOublie(jeu, maintenant) ? "OUBLIE"
    : jeu.rdv ? "RDV"
    : !estARappeler(jeu, aVenir) ? "RANGE"
    : dejaRappele(jeu, aVenir) ? "RAPPELE" : "RAPPELER";
  return { ...usure, code, ...ETATS_PNEUS[code] };
}

// « Usure de 5/32 po, pneus de 10 ans »
export const texteRaisons = (etat) => etat.raisons.map((r, i) => (i ? r.charAt(0).toLowerCase() + r.slice(1) : r)).join(", ");

// Reste-t-il à joindre son client pour la saison qui vient ? Un jeu à
// remplacer ou oublié aussi, s'il est de cette saison.
export const resteARappeler = (jeu, aVenir) => estARappeler(jeu, aVenir) && !dejaRappele(jeu, aVenir) && !jeu.rdv;

export const couleurUsurePneu = (usure, seuils) => (usure == null ? "var(--border)" : usure <= seuils.usureRemplacer ? ROUGE : usure <= seuils.usureSurveiller ? AMBRE : VERT);
// Largeur de la barre : un pneu neuf a de 10 à 12/32
export const largeurUsure = (usure) => `${Math.min(100, Math.max(4, (usure || 0) * 10))}%`;
export const texte32 = (usure) => `${String(usure).replace(".", ",")}/32`;

const pluriel = (n, un, plusieurs = `${un}s`) => `${n} ${n > 1 ? plusieurs : un}`;

// « Les pneus d'été reviennent dans 63 jours : 33 rappels à faire, 3 jeux à
// remplacer. »
export function phrasePneus({ aVenir, aujourdhui, rappeler, remplacer, entreposes }) {
  const { jours } = compteARebours(aVenir, aujourdhui);
  const dans = jours === 1 ? "demain" : `dans ${jours} jours`;
  const saison = aVenir.saison === "HIVER"
    ? (jours ? `Les pneus d'hiver sont obligatoires ${dans}` : "Les pneus d'hiver sont obligatoires jusqu'au 15 mars")
    : (jours ? `Les pneus d'été reviennent ${dans}` : "Les pneus d'été se posent depuis le 16 mars");
  if (!entreposes) return `${saison}. Aucun jeu à l'entrepôt pour l'instant.`;
  const suite = [rappeler && `${pluriel(rappeler, "rappel")} à faire`, remplacer && `${pluriel(remplacer, "jeu", "jeux")} à remplacer`].filter(Boolean);
  return `${saison} : ${suite.length ? suite.join(", ") : "tout le monde est rappelé"}.`;
}

const JOUR = new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "short", timeZone: FUSEAU });
const HEURE = new Intl.DateTimeFormat("fr-CA", { hour: "numeric", minute: "2-digit", hourCycle: "h23", timeZone: FUSEAU });
export const jourCourt = (date) => JOUR.format(new Date(date)).replace(/^1 /, "1er "); // « 1er janv. »
export function jourAnnee(date, maintenant = new Date()) {
  const an = (d) => new Date(d).toLocaleDateString("en-CA", { timeZone: FUSEAU }).slice(0, 4);
  return an(date) === an(maintenant) ? jourCourt(date) : `${jourCourt(date)} ${an(date)}`;
}
export const jourHeure = (date) => `${jourCourt(date)}, ${HEURE.format(new Date(date)).replace(/^0?(\d+)\D+(\d+).*$/, (_, h, m) => `${h} h${m === "00" ? "" : ` ${m}`}`)}`;

// Depuis combien de mois un jeu est à l'entrepôt
export const moisEntrepose = (jeu, maintenant = new Date()) => Math.floor((maintenant - new Date(entreLe(jeu) || jeu.creeLe)) / (30.44 * 86400000));

// Ce que dit le bas de l'étiquette d'un jeu, au bandeau
export function piedEtiquette(jeu, etat, maintenant) {
  if (etat.code === "REMPLACER") return etat.raisons[0]?.startsWith("Usure") ? texte32(etat.usureMin) : etat.raisons[0]?.startsWith("Pneus de") ? `${etat.age} ans` : "abîmé";
  if (etat.code === "OUBLIE") return `${moisEntrepose(jeu, maintenant)} mois`;
  if (etat.code === "RDV") return jourCourt(jeu.rdv.date);
  return jeu.dimension || SAISONS[jeu.saison]?.libelle || "";
}

// L'étiquette d'un jeu au bandeau (BandeauPhoto) : sa place, son client, son véhicule
export function etiquetteJeu(j, e, maintenant) {
  const pied = [j.numero, piedEtiquette(j, e, maintenant)], ici = j.statut === "ENTREPOSE";
  return {
    id: j.id, genre: `casier jeu ${e.code.toLowerCase()}${(j.emplacement || "").length > 6 || !ici ? " long" : ""}`, entete: e.court || e.nom, nom: ici ? j.emplacement || "—" : j.statut === "POSE" ? "Posé" : "Remis", detail: j.client.nom, note: texteVehicule(j.vehicule).replace(/^\d{4} /, ""), pied,
    texte: `${e.nom} : ${j.client.nom}, ${ici ? `place ${j.emplacement || "—"}, ` : ""}${pied.join(", ")}`,
  };
}

// Les jeux à montrer au bandeau : au plus deux par genre d'abord, les plus
// pressants en premier. codes : id → état
export function jeuxPressants(jeux, etats, max = 4) {
  const ordre = ["REMPLACER", "RDV", "OUBLIE", "RAPPELER"];
  const file = ordre.map((code) => jeux.filter((j) => j.statut === "ENTREPOSE" && etats.get(j.id).code === code)
    .sort((a, b) => (code === "RDV" ? new Date(a.rdv.date) - new Date(b.rdv.date) : code === "REMPLACER" ? (etats.get(a.id).usureMin ?? 99) - (etats.get(b.id).usureMin ?? 99) : new Date(entreLe(a) || a.creeLe) - new Date(entreLe(b) || b.creeLe))));
  const choisis = new Set(file.flatMap((f, i) => f.slice(0, i === 0 ? 2 : 1)));
  for (const f of file) for (const j of f) if (choisis.size < max) choisis.add(j);
  return ordre.flatMap((_, i) => file[i].filter((j) => choisis.has(j))).slice(0, max);
}

// « 4 pneus d'été 205/55R16 »
export const texteJeu = (jeu) => `${jeu.quantite} ${libelleJeu(jeu).replace(/^Pneus/, jeu.quantite > 1 ? "pneus" : "pneu")}`;
export const texteVehicule = (v) => (v ? [v.annee, nomVehicule(v)].filter(Boolean).join(" ") : "Véhicule non précisé");

// Ce qu'on met d'avance dans un nouveau rendez-vous et dans une soumission
export const motifPose = (jeu) => `Pose des pneus ${SAISONS[jeu.saison]?.deSaison || ""} (${jeu.numero}${jeu.emplacement ? `, place ${jeu.emplacement}` : ""})`;
export const travailNeufs = (jeu) => `Remplacement de ${texteJeu(jeu)}`;
export const adresseRendezVous = (jeu) => `/secretaire/calendrier/nouveau?${new URLSearchParams({ client: jeu.clientId, ...(jeu.vehiculeId && { vehicule: jeu.vehiculeId }), motif: motifPose(jeu) })}`;
export const adresseSoumission = (jeu) => `/secretaire/operations/soumissions/nouvelle?${new URLSearchParams({ client: jeu.clientId, ...(jeu.vehiculeId && { vehicule: jeu.vehiculeId }), travail: travailNeufs(jeu) })}`;

// Le code d'une étiquette lue par la caméra : l'adresse de la fiche d'un jeu,
// ou son numéro tapé (« PN-027 », « 27 ») → le jeu, ou null
export function jeuScanne(texte, jeux) {
  const t = String(texte || "").trim();
  const id = t.match(/\/pneus\/([\w-]+)/)?.[1];
  if (id) return jeux.find((j) => j.id === id) || null;
  const n = t.match(/^(?:PN-?\s*)?0*(\d+)$/i)?.[1];
  return n ? jeux.find((j) => j.numero.replace(/\D/g, "").replace(/^0+/, "") === n) || null : null;
}

// Sous une place du plan, il n'y a que la largeur d'un mot : le nom de famille,
// ou le début du nom d'une entreprise
export function nomPlace(nom) {
  const mots = String(nom || "").trim().split(/\s+/);
  return mots.length === 2 ? mots[1] : mots.join(" ");
}
