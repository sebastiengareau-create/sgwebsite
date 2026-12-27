// Horodateur (/mecanicien), sans base de données : les chronos en marche et le
// temps prévu, les travaux dans l'ordre où les prendre, où en est l'équipe, les
// cartes du râtelier, la carte dans l'horloge et la phrase de l'en-tête. Les
// faits viennent de lib/tableauHorodateur.js. Client et serveur. Vérifié par
// npm run test:garage.
//
// Un retard ne regarde que le gérant et celui qui tient le chrono : pour un
// mécanicien, les travaux des autres arrivent sans temps prévu (sansRetard).

import { pluriel } from "./bonsVisuel";
import { heureDecimale } from "./calendrierVisuel";
import { enCours, heureDe, heuresJour, texteHeures } from "./employesVisuel";
import { prenomDe } from "./equipeVisuel";
import { cleJourQuebec, libelleJour } from "./regroupementDates";

const HEURE_MS = 3600000, UNE_MINUTE = 1 / 60;
const N = "\u00a0";
const depuis = (instant, maintenant) => Math.max(0, new Date(maintenant) - new Date(instant)) / HEURE_MS;
const enListe = (noms) => (noms.length > 1 ? `${noms.slice(0, -1).join(", ")} et ${noms[noms.length - 1]}` : noms[0]);
const somme = (liste) => liste.reduce((t, x) => t + x, 0);

// « 35 min », « 1 h 25 » ; un chrono qui vient de partir : « 0 min »
export const dureeChrono = (heures) => (heures * 60 < 1 ? `0${N}min` : texteHeures(Math.floor(heures * 60 + 1e-6) / 60));
// À la seconde : « 0:35:12 »
export function chronoLisible(heures) {
  const s = Math.max(0, Math.floor(heures * 3600 + 1e-6)), deux = (v) => String(v).padStart(2, "0");
  return `${Math.floor(s / 3600)}:${deux(Math.floor((s % 3600) / 60))}:${deux(s % 60)}`;
}

// ---------- Le temps d'un travail ----------
// tache : { fait (heures déjà terminées, tout le monde), mien (les siennes),
// actifs : [{ debut }], prevu (null : inconnu) }. → { fait (chronos compris), prevu, reste (négatif :
// de trop ; null : inconnu), trop, part (en %) }
export function tempsTravail(tache, maintenant = new Date()) {
  const fait = (tache.fait || 0) + somme((tache.actifs || []).map((a) => depuis(a.debut, maintenant))), prevu = tache.prevu || null, reste = prevu && prevu - fait;
  return { fait, prevu, reste, trop: reste !== null && reste <= -UNE_MINUTE, part: prevu ? Math.min(100, (fait / prevu) * 100) : 0 };
}
// Le temps qui reste compte la minute entamée : 35 min faites sur 2 h, 1 h 25
const dureeReste = (heures) => dureeChrono(Math.ceil(heures * 60 - 1e-6) / 60);
// « Reste 1 h 25 », « 32 min de trop », « Temps écoulé » ; vide : inconnu
export function texteReste({ reste, trop }) {
  if (reste === null) return "";
  return trop ? `${dureeChrono(-reste)} de trop` : reste < UNE_MINUTE ? "Temps écoulé" : `Reste ${dureeReste(reste)}`;
}
// « 1 h 30 prévue », « 2 h prévues », « 45 min prévues »
const prevues = (heures) => `${dureeChrono(heures)} prévue${heures >= 2 || (heures < 1 && heures >= 2 * UNE_MINUTE) ? "s" : ""}`;
export const textePrevu = (heures) => (heures ? prevues(heures) : "");
// Le temps prévu d'un bon au complet ; null : au moins un travail inconnu
export const prevuDuBon = (bon) => (bon.taches.length && bon.taches.every((t) => t.prevu) ? somme(bon.taches.map((t) => t.prevu)) : null);

// Le travail d'un autre, montré à un mécanicien : qui y est et depuis quand,
// sans de quoi dire qu'il est en retard
export function sansRetard(tache, moiId) {
  if (tache.actifs.some((a) => a.employeId === moiId)) return tache;
  if (tache.actifs.length) return { ...tache, prevu: null, fait: 0 };
  return tache.prevu && tache.fait > tache.prevu && tache.fait - (tache.mien || 0) >= UNE_MINUTE ? { ...tache, prevu: null } : tache;
}

// ---------- Les chronos en marche ----------
// → [{ id, genre : bon | interne, employeId, nom, debut, travail, vehicule,
// bonId, numero, client, tacheId, vignette, temps (tempsTravail), avant (heures déjà faites sur
// ce travail avant ce chrono, ou par un autre) }], le plus ancien d'abord
export function chronosEnMarche({ bons, internes }, maintenant = new Date()) {
  return [
    ...bons.flatMap((b) => b.taches.flatMap((t) => t.actifs.map((a) => {
      const temps = tempsTravail(t, maintenant);
      return { ...a, genre: "bon", travail: t.nom, vehicule: b.court, bonId: b.id, numero: b.numero, client: b.client, tacheId: t.id, vignette: t.vignette, temps, avant: temps.fait - depuis(a.debut, maintenant) };
    }))),
    ...internes.flatMap((t) => t.actifs.map((a) => ({ ...a, genre: "interne", travail: t.nom, vehicule: "", bonId: null, tacheId: t.id, vignette: null, temps: tempsTravail({ actifs: [a] }, maintenant), avant: 0 }))),
  ].sort((a, b) => new Date(a.debut) - new Date(b.debut));
}
const surUnBon = (c) => c.genre === "bon";
const bonsDabord = (chronos) => [...chronos.filter(surUnBon), ...chronos.filter((c) => !surUnBon(c))];

// Les cartes du râtelier. Le gérant : les temps dépassés, puis les autres ;
// un mécanicien : la sienne d'abord, celles des autres sans leur temps prévu
export function cartesRatelier(chronos, { moiId, gerant, maintenant = new Date() }) {
  const rang = (c) => (gerant ? (c.temps.trop ? 0 : 1) : c.employeId === moiId ? 0 : 1);
  return bonsDabord(chronos).map((c, i) => ({ c, i })).sort((a, b) => rang(a.c) - rang(b.c) || (gerant && a.c.temps.trop && b.c.temps.trop ? a.c.temps.reste - b.c.temps.reste : a.i - b.i)).map(({ c }) => {
    const mien = c.employeId === moiId, { trop, prevu, part, fait } = c.temps, montre = (gerant || mien) && prevu;
    return {
      ...c, mien, prenom: prenomDe(c.nom), ton: montre && trop ? "trop" : mien ? "moi" : "", ecoule: depuis(c.debut, maintenant),
      bande: montre && trop ? texteReste(c.temps) : mien ? "Ton chrono" : montre ? texteReste(c.temps) : `Depuis ${heureDe(c.debut)}`,
      part: montre ? part : null, pied: montre ? (c.avant >= UNE_MINUTE ? `${dureeChrono(fait)} sur ${dureeChrono(prevu)}` : `sur ${prevues(prevu)}`) : c.numero ? c.vehicule : "Sans bon",
    };
  });
}

// ---------- Les travaux, dans l'ordre où les prendre ----------
// Un bon sans chrono ne fait qu'une ligne, celle de son premier travail (ou du
// dernier commencé) ; un chrono en marche fait la sienne.
const ligne = (bon, tache) => ({ cle: `${bon.id}${tache ? `:${tache.id}` : ""}`, bon, tache, n: bon.taches.length });
const enMarche = (b) => b.taches.some((t) => t.actifs.length);
const commence = (b) => b.taches.some((t) => t.fait > 0);
const attente = (b) => new Date(b.datePrevue || b.creeLe);
const premiere = (b) => ligne(b, [...b.taches].reverse().find((t) => t.fait > 0) || b.taches[0] || null);

// moi : { id, prevus, journee } ou null (développeur). → { miens, reprendre
// (son dernier travail du jour, arrêté, s'il n'a pas d'autre chrono), prevus,
// attendus (ses rendez-vous sans bon encore), continuer, commencer, autres,
// prets, avenir : [{ cle, libelle, lignes }] }
export function listeTravaux(bons, moi, aujourdhui) {
  const lignes = bons.flatMap((b) => b.taches.filter((t) => t.actifs.length).map((t) => ligne(b, t))), miens = lignes.filter((l) => l.tache.actifs.some((a) => a.employeId === moi?.id));
  const libres = bons.filter((b) => !enMarche(b)), prets = libres.filter((b) => b.pretLe).sort((a, b) => new Date(b.pretLe) - new Date(a.pretLe));
  const dernier = !miens.length && [...(moi?.journee || [])].reverse().find((s) => s.genre === "bon" && s.fin);
  const repris = dernier && libres.find((b) => !b.pretLe && b.id === dernier.bon?.id), reprendre = repris ? ligne(repris, repris.taches.find((t) => t.id === dernier.tacheId) || repris.taches[0]) : null;
  const reste = libres.filter((b) => !b.pretLe && b !== repris), pourMoi = (b) => !!moi && b.pour?.employeId === moi.id;
  const prevus = reste.filter(pourMoi).sort((a, b) => new Date(a.pour.debut) - new Date(b.pour.debut)), autres = reste.filter((b) => !pourMoi(b)).sort((a, b) => attente(a) - attente(b));
  const plusTard = autres.filter((b) => b.avenir), ici = autres.filter((b) => !b.avenir), jours = [...new Set(plusTard.map((b) => cleJourQuebec(b.datePrevue)))].sort();
  return {
    miens, reprendre, prevus: prevus.map(premiere), attendus: (moi?.prevus || []).filter((p) => !p.bonId),
    continuer: ici.filter(commence).map(premiere), commencer: ici.filter((b) => !commence(b)).map(premiere), autres: lignes.filter((l) => !miens.includes(l)), prets: prets.map(premiere),
    avenir: jours.map((cle) => ({ cle, libelle: libelleJour(cle, aujourdhui), lignes: plusTard.filter((b) => cleJourQuebec(b.datePrevue) === cle).map(premiere) })),
  };
}

// Où en est un travail, pour l'étiquette de l'aperçu
export const ETATS_TRAVAIL = {
  TROP: { nom: "Dépassé", icone: "alerte", classe: "retard", couleur: "#d64545" },
  MARCHE: { nom: "En marche", icone: "horloge", classe: "payee", couleur: "#2f8f4f" },
  PRET: { nom: "Prêt", icone: "crochet", classe: "payee", couleur: "#2f8f4f" },
  COMMENCE: { nom: "Commencé", icone: "horloge", classe: "retour", couleur: "#2f6fbf" },
  PREVU: { nom: "Prévu", icone: "calendrier", classe: "retour", couleur: "#2f6fbf" },
  FAIRE: { nom: "À faire", icone: "horloge", classe: "attente", couleur: "#7b8494" },
};
export function etatTravail(bon, tache, maintenant = new Date()) {
  if (tache?.actifs.length) return tempsTravail(tache, maintenant).trop ? "TROP" : "MARCHE";
  if (bon.pretLe) return "PRET";
  if (tache?.fait > 0) return "COMMENCE";
  return bon.pour || bon.avenir ? "PREVU" : "FAIRE";
}

// ---------- L'équipe (gérant) ----------
export const GROUPES_EQUIPE = {
  TROP: { nom: "Temps dépassé", couleur: "#d64545" },
  BON: { nom: "Sur un bon", couleur: "#2f8f4f" },
  INTERNE: { nom: "Tâche interne", couleur: "#8a6bbd" },
  SANS: { nom: "Sans chrono", couleur: "#c98a0c" },
  BUREAU: { nom: "Au poste", couleur: "#3f9b86" },
  ATTENDU: { nom: "Pas encore au poste", couleur: "#7b8494" },
  FINI: { nom: "Journée finie", couleur: "#3b74c9" },
};
export const ORDRE_EQUIPE = Object.keys(GROUPES_EQUIPE);
// Depuis quand il n'a plus de chrono : la fin de son dernier, sinon son arrivée
const sansChronoDepuis = (e) => { const fins = e.journee.filter((s) => s.genre !== "poste" && s.fin).map((s) => s.fin).sort(); return fins[fins.length - 1] || e.journee[0].debut; };

// Le bureau n'a pas de chrono à tenir : seuls les mécaniciens, et ceux qui ont
// travaillé sur un bon ou une tâche interne cette semaine, sont « sans chrono »
const tientUnChrono = (e) => e.role === "MECANICIEN" || e.journee.some((s) => s.genre === "bon" || s.genre === "interne") || Object.values(e.jours || {}).some((j) => j.b > 0);

// Où en est chacun. → { groupes : [{ cle, membres : [{ e, chrono, autres,
// fait : { titre, sous, icone }, droite }] }], absents }
export function equipeEnCe(equipe, chronos, { quarts, aujourdhui, temps }) {
  const { maintenant } = temps, membres = [], absents = [];
  for (const e of equipe) {
    const siens = bonsDabord(chronos.filter((c) => c.employeId === e.id)), trop = siens.filter((c) => c.temps.trop).sort((a, b) => a.temps.reste - b.temps.reste)[0], chrono = trop || siens[0] || null, segment = enCours(e);
    const base = { e, chrono, autres: Math.max(0, siens.length - 1) };
    if (chrono) membres.push({ ...base, cle: trop ? "TROP" : surUnBon(chrono) ? "BON" : "INTERNE", fait: { titre: chrono.travail, sous: surUnBon(chrono) ? chrono.vehicule : `Depuis ${heureDe(chrono.debut)}`, icone: "outils" }, droite: "" });
    else if (segment?.genre === "pause") membres.push({ ...base, cle: tientUnChrono(e) ? "SANS" : "BUREAU", fait: { titre: segment.diner ? "Au dîner" : "En pause", sous: `Depuis ${heureDe(segment.debut)}`, icone: segment.diner ? "diner" : "tasse" }, droite: `${dureeChrono(depuis(segment.debut, maintenant))} de ${segment.diner ? "dîner" : "pause"}` });
    else if (segment && !tientUnChrono(e)) membres.push({ ...base, cle: "BUREAU", fait: { titre: "Au poste", sous: e.nomRole || "Sans bon", icone: "crochet" }, droite: "" });
    else if (segment) { const des = sansChronoDepuis(e); membres.push({ ...base, cle: "SANS", fait: { titre: "Aucun chrono", sous: `Depuis ${heureDe(des)}`, icone: "horloge" }, droite: `${dureeChrono(depuis(des, maintenant))} sans chrono` }); }
    else if (e.journee.length) {
      const fin = e.journee.reduce((t, s) => Math.max(t, +new Date(s.fin)), 0), heures = heuresJour(e, aujourdhui, temps);
      membres.push({ ...base, cle: quarts ? "FINI" : tientUnChrono(e) ? "SANS" : "BUREAU", fait: quarts ? { titre: "Journée finie", sous: `Sortie à ${heureDe(fin)}`, icone: "sortie" } : { titre: "Aucun chrono", sous: `Depuis ${heureDe(fin)}`, icone: "horloge" }, droite: heures ? `${texteHeures(heures)} aujourd'hui` : "" });
    } else if (e.prevus.length) membres.push({ ...base, cle: "ATTENDU", fait: { titre: "Attendu", sous: `Un travail prévu à ${heureDe(e.prevus[0].debut)}`, icone: "horloge" }, droite: new Date(e.prevus[0].debut) < new Date(maintenant) ? "En retard" : e.prevus.length > 1 ? `${e.prevus.length} travaux prévus` : "" });
    else absents.push(e);
  }
  const rang = (a, b) => (a.cle === "TROP" ? a.chrono.temps.reste - b.chrono.temps.reste : a.e.nom.localeCompare(b.e.nom, "fr"));
  return { groupes: ORDRE_EQUIPE.map((cle) => ({ cle, membres: membres.filter((m) => m.cle === cle).sort(rang) })).filter((g) => g.membres.length), absents };
}

// ---------- La carte dans l'horloge ----------
// L'état de son quart. quart : { travail : { debut } | null, coupure : { type,
// debut } | null }, ou null (module inactif)
export const etatQuartMoi = (quart) => (!quart ? "SANS" : !quart.travail ? "DEHORS" : quart.coupure ? "COUPURE" : "LA");
// Les trois lignes imprimées sur sa carte de temps ; ni quart ni heures à
// montrer : l'heure qu'il est
export function carteHorloge(moi, quart, { aujourdhui, temps }) {
  const heures = moi ? heuresJour(moi, aujourdhui, temps) : 0;
  if (!moi || (!quart && !heures)) return ["Aujourd'hui", heureDe(temps.maintenant), ""];
  const travail = heures ? `Travail ${texteHeures(heures)}` : "", etat = etatQuartMoi(quart);
  if (etat === "COUPURE") return [quart.coupure.type === "DINER" ? "Dîner depuis" : "Pause depuis", heureDe(quart.coupure.debut), travail];
  if (etat === "LA") return ["Arrivée", heureDe(quart.travail.debut), travail];
  if (etat === "SANS") return ["Aujourd'hui", texteHeures(heures), "de travail"];
  const sorties = moi.journee.filter((s) => s.genre === "poste" && s.fin).map((s) => s.fin).sort();
  return sorties.length ? ["Départ", heureDe(sorties[sorties.length - 1]), travail] : ["Arrivée", "—", "à pointer"];
}
// La même en une ligne, au téléphone : « Arrivée 7 h 52, travail 2 h 20 »
export const ligneHorloge = ([titre, heure, suite]) => (suite.startsWith("Travail") ? `${titre} ${heure}, t${suite.slice(1)}` : [titre, heure === "—" ? "" : heure, suite].filter(Boolean).join(" "));

// ---------- La phrase de l'en-tête ----------
const suivant = ({ prevus, attendus }, maintenant) => {
  const l = [...prevus.map((x) => ({ nom: x.bon.court || x.tache?.nom, debut: x.bon.pour.debut })), ...attendus.map((p) => ({ nom: p.vehicule || p.travail, debut: p.debut }))].sort((a, b) => new Date(a.debut) - new Date(b.debut))[0];
  return l && { ...l, passe: new Date(l.debut) < new Date(maintenant) };
};
const attendent = (n) => (n ? `${pluriel(n, "bon")} ${n > 1 ? "attendent" : "attend"} quelqu'un.` : "Aucun bon n'attend.");

export function phraseMecanicien({ moi, quart, chronos, travaux, aujourdhui, temps }) {
  const miens = bonsDabord(chronos.filter((c) => c.employeId === moi.id)), apres = suivant(travaux, temps.maintenant), libres = travaux.commencer.length + travaux.continuer.length, etat = etatQuartMoi(quart);
  const quand = !apres ? "" : apres.passe ? `Prévu depuis ${heureDe(apres.debut)} : ${apres.nom}.` : `${apres.nom} à ${heureDe(apres.debut)}.`, ensuite = apres && !apres.passe ? `Ensuite, ${quand}` : quand;
  if (miens.length > 1) return `Tu as ${miens.length} chronos en marche : ${enListe(miens.map((c) => c.travail))}.`;
  if (miens.length) {
    const [c] = miens, { reste, trop } = c.temps, quoi = [c.travail, c.vehicule].filter(Boolean).join(", ");
    return `${quoi} : ${reste === null ? `en marche depuis ${heureDe(c.debut)}` : trop ? `${dureeChrono(-reste)} de plus que prévu` : reste < UNE_MINUTE ? "le temps prévu est écoulé" : `il te reste ${dureeReste(reste)}`}. ${ensuite}`.trim();
  }
  if (etat === "COUPURE") return `${quart.coupure.type === "DINER" ? "Bon dîner" : "Bonne pause"}. ${travaux.reprendre ? `Au retour : ${[travaux.reprendre.tache?.nom, travaux.reprendre.bon.court].filter(Boolean).join(", ")}.` : ensuite}`.trim();
  if (etat === "DEHORS" && moi.journee.length) return `Ta journée est finie : ${texteHeures(heuresJour(moi, aujourdhui, temps))} de travail.`;
  const debut = etat === "DEHORS" ? "Pointe ton arrivée pour commencer ta journée." : "Tu n'as aucun chrono en marche.";
  return `${debut} ${!apres ? attendent(libres) : apres.passe ? quand : `Prochain travail : ${quand}`}`;
}

// equipe : equipeEnCe(…).groupes
export function phraseGerant({ groupes, travaux }) {
  const de = (cle) => groupes.find((g) => g.cle === cle)?.membres || [], surBon = [...de("TROP"), ...de("BON")], prenoms = (l) => l.map((m) => prenomDe(m.e.nom));
  const pause = de("SANS").filter((m) => m.fait.icone === "tasse" || m.fait.icone === "diner"), dit = (l, quoi) => `${l.length > 3 ? `${l.length} personnes` : enListe(prenoms(l))} ${l.length > 1 ? "sont" : "est"} ${quoi}`;
  const present = [surBon.length && dit(surBon, "sur un bon"), pause.length && dit(pause, "en pause")].filter(Boolean).join(" et "), [pire, ...autres] = de("TROP");
  const libres = travaux.commencer.length + travaux.continuer.length;
  const suite = !pire ? (libres ? attendent(libres) : "") : autres.length ? `${autres.length + 1} travaux dépassent le temps prévu.` : `${prenomDe(pire.e.nom)} dépasse de ${dureeChrono(-pire.chrono.temps.reste)} sur ${pire.chrono.vehicule || pire.chrono.travail}.`;
  return `${present ? `${present}.` : "Personne n'est sur un bon en ce moment."} ${suite}`.trim();
}

// ---------- Ma journée, dans l'ordre ----------
// → [{ cle, heure, genre : arrivee | depart | bon | interne | pause | prevu,
// titre, sous, numero et client du bon, travail (pour sa vignette), heures (null : rien à compter), vif }]
export function filJournee(e, maintenant = new Date()) {
  const NOMS = { bon: "Travail sur un bon", interne: "Tâche interne" };
  const faits = e.journee.flatMap((s) => {
    if (s.genre === "poste") return [{ cle: `a${s.id}`, instant: s.debut, genre: "arrivee", titre: "Arrivée", sous: "", heures: null }, ...(s.fin ? [{ cle: `d${s.id}`, instant: s.fin, genre: "depart", titre: "Départ", sous: "", heures: null }] : [])];
    const pause = s.genre === "pause";
    return [{ cle: s.id, instant: s.debut, genre: s.genre, titre: pause ? (s.diner ? "Dîner" : "Pause") : s.travail || NOMS[s.genre], sous: pause ? (s.fin ? `Retour à ${heureDe(s.fin)}` : "En cours") : s.vehicule || "", diner: s.diner, travail: s.genre === "bon" ? s.travail : null, numero: s.bon?.numero, client: s.bon?.client, heures: depuis(s.debut, s.fin || maintenant), vif: !s.fin }];
  });
  // À la même minute : l'arrivée d'abord, le départ en dernier
  const rang = (x) => ({ arrivee: 0, depart: 2 })[x.genre] ?? 1, minute = (x) => Math.floor(heureDecimale(x.instant) * 60 + 1e-6);
  faits.sort((a, b) => minute(a) - minute(b) || rang(a) - rang(b) || new Date(a.instant) - new Date(b.instant));
  return [...faits, ...e.prevus.map((p) => ({ cle: p.id, instant: p.debut, genre: "prevu", titre: p.travail, sous: p.vehicule, travail: p.travail, numero: p.numero, client: p.client, heures: p.duree }))].map(({ instant, ...x }) => ({ ...x, heure: heureDe(instant) }));
}
