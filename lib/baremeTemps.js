// Barème de temps appris de l'atelier, sans base de données : le temps réel
// des travaux déjà faits (heures poinçonnées des tâches des bons facturés,
// lib/baremeTempsDonnees.js) sert à estimer un travail semblable — sur la
// soumission (temps proposé), sur la fiche du bon (temps habituel de la
// tâche) et dans la page Barème de temps (types de travaux de l'atelier).
// Deux travaux sont semblables quand leurs descriptions partagent assez de
// mots-clés (accents, pluriels et quelques synonymes du métier confondus).
// Vérifié par npm run test:garage.

// Mots sans poids dans une description de travail
const MOTS_VIDES = new Set([
  "le", "la", "les", "l", "un", "une", "des", "de", "du", "d", "et", "ou", "a", "au", "aux", "en", "pour", "sur",
  "avec", "sans", "dans", "par", "the", "of", "and", "client", "svp", "si", "besoin", "necessaire", "verifier",
]);

// Synonymes ramenés à un même mot-clé (après accents et pluriel retirés)
const SYNONYMES = {
  changement: "remplacer", changer: "remplacer", remplacement: "remplacer", remplace: "remplacer", chgt: "remplacer", rempl: "remplacer", replace: "remplacer",
  installation: "installer", install: "installer", pose: "installer", poser: "installer",
  reparation: "reparer", repare: "reparer", rep: "reparer",
  inspection: "inspecter", verification: "inspecter", diagnostic: "diagnostiquer", diag: "diagnostiquer",
  plaquette: "plaquette", pad: "plaquette", pads: "plaquette",
  frein: "frein", freins: "frein", brake: "frein",
  pneu: "pneu", pneus: "pneu", tire: "pneu", roue: "roue",
  av: "avant", ar: "arriere", arr: "arriere",
  hivernisation: "hiverniser", hivernage: "hiverniser", deshivernisation: "deshiverniser", mise: "mise", service: "service",
  huile: "huile", vidange: "huile", oil: "huile",
  batterie: "batterie", battery: "batterie",
};

const sansAccents = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Mots-clés d'une description : sans accents, sans mots vides, pluriel
// retiré, synonymes confondus ; « 4 roues » garde son chiffre
export function motsCles(description) {
  const mots = sansAccents(description).split(/[^a-z0-9]+/).filter(Boolean);
  const out = new Set();
  for (let m of mots) {
    if (MOTS_VIDES.has(m)) continue;
    if (m.length > 3 && /[sx]$/.test(m) && !/(ss|us|is)$/.test(m)) m = m.slice(0, -1);
    m = SYNONYMES[m] || m;
    if (m.length < 2 && !/^\d$/.test(m)) continue;
    out.add(m);
  }
  return out;
}

// Ressemblance de deux ensembles de mots-clés, de 0 à 1 (Dice) — les
// verbes génériques (remplacer, installer…) et le type de véhicule (VR,
// roulotte…) comptent moitié : c'est le travail qui compte d'abord
const GENERIQUES = new Set([
  "remplacer", "installer", "reparer", "inspecter", "avant", "arriere",
  "vr", "roulotte", "motorise", "classe", "vehicule", "auto", "camion", "camper", "caravane", "sellette", "fifth", "wheel", "trailer",
]);
const poids = (m) => (GENERIQUES.has(m) ? 0.5 : 1);
export function ressemblance(a, b) {
  if (!a.size || !b.size) return 0;
  let commun = 0;
  for (const m of a) if (b.has(m)) commun += poids(m);
  const total = [...a].reduce((s, m) => s + poids(m), 0) + [...b].reduce((s, m) => s + poids(m), 0);
  return total ? (2 * commun) / total : 0;
}

export const SEUIL_SEMBLABLE = 0.6;
export const MIN_TRAVAUX = 3; // en dessous, pas assez d'exemples pour proposer un temps
const MAX_TRAVAUX = 30; // les plus récents seulement : l'atelier change
export const HEURES_MIN = 0.05; // un poinçon de 3 minutes n'est pas un travail
export const HEURES_MAX = 60;

// Quantile (0 à 1) d'une liste triée
function quantile(tries, q) {
  if (!tries.length) return 0;
  const pos = (tries.length - 1) * q;
  const bas = Math.floor(pos);
  const haut = Math.ceil(pos);
  return tries[bas] + (tries[haut] - tries[bas]) * (pos - bas);
}
const r2 = (n) => Math.round(n * 100) / 100;
// Au quart d'heure, comme le champ « Temps estimé » de la soumission
export const auQuart = (h) => Math.max(0.25, Math.round(h * 4) / 4);

// Historique prêt à comparer : [{ id, bonId, description, heures, date,
// marque, mots }] — les travaux sans temps ou au temps aberrant écartés
export function preparerHistorique(travaux) {
  return travaux
    .filter((t) => t.heures >= HEURES_MIN && t.heures <= HEURES_MAX && String(t.description || "").trim())
    .map((t) => ({ ...t, mots: motsCles(t.description) }))
    .filter((t) => t.mots.size > 0);
}

// Chiffres d'une série de travaux semblables (les plus récents d'abord)
function chiffres(liste) {
  const recents = [...liste].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, MAX_TRAVAUX);
  const heures = recents.map((t) => t.heures).sort((a, b) => a - b);
  return {
    n: recents.length,
    mediane: r2(quantile(heures, 0.5)),
    bas: r2(quantile(heures, 0.25)),
    haut: r2(quantile(heures, 0.75)),
    propose: auQuart(quantile(heures, 0.5)),
    dernier: recents[0]?.date || null,
    exemples: recents.slice(0, 3).map((t) => ({ description: t.description, heures: r2(t.heures), date: t.date })),
  };
}

// Temps habituel d'un travail d'après ses semblables de l'historique.
// sauf : bonId à écarter (le bon lui-même) ; marque : celle du véhicule,
// pour un second chiffre « sur ce véhicule » quand il y a assez d'exemples.
// → null (rien de semblable), { suffisant: false, n } (trop peu), ou
// { suffisant: true, n, mediane, bas, haut, propose, dernier, exemples,
//   marque: { nom, n, mediane, propose } | null }
export function estimerTemps(description, historique, { sauf = null, marque = null } = {}) {
  const mots = motsCles(description);
  if (!mots.size) return null;
  const semblables = historique.filter((t) => t.bonId !== sauf && ressemblance(mots, t.mots) >= SEUIL_SEMBLABLE);
  if (!semblables.length) return null;
  if (semblables.length < MIN_TRAVAUX) return { suffisant: false, n: semblables.length };
  const base = chiffres(semblables);
  let parMarque = null;
  const cle = sansAccents(marque).trim();
  if (cle) {
    const memes = semblables.filter((t) => sansAccents(t.marque).trim() === cle);
    if (memes.length >= MIN_TRAVAUX && memes.length < semblables.length) {
      const c = chiffres(memes);
      parMarque = { nom: String(marque).trim(), n: c.n, mediane: c.mediane, propose: c.propose };
    }
  }
  return { suffisant: true, ...base, marque: parMarque };
}

// Types de travaux de l'atelier pour la page Barème de temps : les travaux
// semblables regroupés autour du plus fréquent, nommés par la description
// la plus courante du groupe. → [{ cle, libelle, n, mediane, bas, haut,
// propose, dernier, exemples, variantes }], les plus fréquents d'abord
export function typesDeTravaux(historique, { min = MIN_TRAVAUX } = {}) {
  // Même suite de mots-clés = même travail écrit pareil
  const parCle = new Map();
  for (const t of historique) {
    const cle = [...t.mots].sort().join(" ");
    const g = parCle.get(cle) || { cle, mots: t.mots, travaux: [] };
    g.travaux.push(t);
    parCle.set(cle, g);
  }
  // Les plus fréquents attirent les écritures semblables
  const groupes = [];
  for (const g of [...parCle.values()].sort((a, b) => b.travaux.length - a.travaux.length || a.cle.localeCompare(b.cle))) {
    const hote = groupes.find((h) => ressemblance(h.mots, g.mots) >= SEUIL_SEMBLABLE);
    if (hote) hote.travaux.push(...g.travaux);
    else groupes.push({ cle: g.cle, mots: g.mots, travaux: [...g.travaux] });
  }
  return groupes
    .filter((g) => g.travaux.length >= min)
    .map((g) => {
      const compte = new Map();
      for (const t of g.travaux) {
        const d = String(t.description).trim();
        const k = sansAccents(d);
        const c = compte.get(k) || { texte: d, n: 0 };
        c.n += 1;
        compte.set(k, c);
      }
      const variantes = [...compte.values()].sort((a, b) => b.n - a.n);
      return { cle: g.cle, libelle: variantes[0].texte, ...chiffres(g.travaux), variantes: variantes.length };
    })
    .sort((a, b) => b.n - a.n || a.libelle.localeCompare(b.libelle, "fr"));
}

// « 1,25 h », « 45 min » — heures à 0,05 près, minutes à 5 près
const chiffreHeures = (h) => String(Math.round(h * 20) / 20).replace(".", ",");
const minutes = (h) => Math.max(5, Math.round((h * 60) / 5) * 5);
export function heuresLisibles(h) {
  if (h < 1) return `${minutes(h)} min`;
  return `${chiffreHeures(h)} h`;
}

// « de 40 à 55 min », « de 0,9 à 1,1 h » — une seule unité pour les deux
// (« environ 25 min » quand les deux bouts arrondis se rejoignent)
export function fourchetteLisible(bas, haut) {
  if (haut < 1) return minutes(bas) === minutes(haut) ? `environ ${minutes(haut)} min` : `de ${minutes(bas)} à ${minutes(haut)} min`;
  return chiffreHeures(bas) === chiffreHeures(haut) ? `environ ${chiffreHeures(haut)} h` : `de ${chiffreHeures(bas)} à ${chiffreHeures(haut)} h`;
}

// Écart entre le temps saisi et le temps habituel : null s'il n'y a pas
// d'estimation, sinon « proche », « bas » (moins que le quart le plus
// rapide) ou « haut » (plus que le quart le plus lent)
export function ecartEstime(heuresSaisies, estimation) {
  if (!estimation?.suffisant || !(heuresSaisies > 0)) return null;
  if (heuresSaisies < estimation.bas * 0.9) return "bas";
  if (heuresSaisies > estimation.haut * 1.1) return "haut";
  return "proche";
}
