// Calculs du pointage de quart (lib/quarts.js) : heures de présence payées,
// arrondi, comparaison avec le temps passé sur les bons, anomalies.
//
// Fonctions pures (aucune lecture en base) : testées par scripts/tester-quarts.js.
//
// Les heures gardées en base sont toujours celles du pointage réel. L'arrondi
// ne s'applique qu'ici, au calcul — on peut donc changer la règle sans rien
// perdre, et montrer les deux (pointé / payé) sur la feuille de temps.
const { dateQuebecStr } = require("./temps");

const TYPES_QUART = ["TRAVAIL", "DINER", "PAUSE"];
const LIBELLES_TYPE = { TRAVAIL: "Travail", DINER: "Dîner", PAUSE: "Pause" };
const ARRONDIS_OFFERTS = [0, 5, 6, 10, 15]; // minutes ; 0 = à la minute
const DUREES_DINER_OFFERTES = [0, 15, 20, 30, 45, 60]; // minutes ; 0 = seulement le dîner pointé
// Le dîner déduit d'office ne s'applique qu'à une journée de plus de 5 heures
// de travail (période de repas de 30 minutes après 5 heures consécutives,
// art. 79 de la Loi sur les normes du travail) : un court quart garde tout.
const SEUIL_DINER_HEURES = 5;
const SEUIL_QUART_LONG_HEURES = 12;
const TOLERANCE_HORS_QUART_MS = 2 * 60000;
// Temps payé après la dernière tâche : signalé à partir de cet écart (moins,
// c'est l'effet de l'arrondi)
const ECART_APRES_TACHES_MS = 10 * 60000;

const REGLAGES_DEFAUT = {
  arrondiMinutes: 15,
  // Arrivée pointée avant l'ouverture du commerce : le temps payé part de
  // l'ouverture — ou du premier poinçon de tâche, s'il a commencé plus tôt.
  // Ne touche jamais un quart entré ou corrigé par le gérant.
  calerOuverture: true,
  dinerPaye: false,
  // Dîner non payé : durée déduite chaque jour, pointé ou pas. Un dîner
  // pointé plus long est déduit en entier ; plus court (ou absent), la
  // journée perd quand même cette durée. 0 = seulement le dîner pointé.
  dureeDinerMinutes: 30,
};

const ms = (d) => new Date(d).getTime();
const heures = (millis) => millis / 3600000;
const arrondir2 = (h) => Math.round(h * 100) / 100;

// Au plus proche multiple de `minutes` — jamais toujours vers le bas ni
// toujours vers le haut : l'arrondi ne joue pas contre l'employé. (Les
// fuseaux du Québec sont à des heures entières d'UTC : arrondir l'instant
// arrondit aussi l'heure locale.)
function arrondirInstant(instant, minutes) {
  if (!(minutes > 0)) return ms(instant);
  const pas = minutes * 60000;
  return Math.round(ms(instant) / pas) * pas;
}

// Réunit des intervalles [debut, fin] (millisecondes) qui se chevauchent
function unir(intervalles) {
  const tries = intervalles.filter(([d, f]) => f > d).sort((a, b) => a[0] - b[0]);
  const resultat = [];
  for (const [d, f] of tries) {
    const dernier = resultat[resultat.length - 1];
    if (dernier && d <= dernier[1]) dernier[1] = Math.max(dernier[1], f);
    else resultat.push([d, f]);
  }
  return resultat;
}
const duree = (intervalles) => intervalles.reduce((s, [d, f]) => s + (f - d), 0);
// Partie de `intervalles` (réunis) qui n'est couverte par aucun de `couverture` (réunis)
function soustraire(intervalles, couverture) {
  const resultat = [];
  for (const [d, f] of intervalles) {
    let curseur = d;
    for (const [cd, cf] of couverture) {
      if (cf <= curseur || cd >= f) continue;
      if (cd > curseur) resultat.push([curseur, cd]);
      curseur = Math.max(curseur, cf);
    }
    if (curseur < f) resultat.push([curseur, f]);
  }
  return resultat;
}

/**
 * Feuille d'UN employé, jour par jour.
 *
 * `quarts` : ses quarts [{ id, type, debut, fin, ouvertAuto, fermeAuto, modifiePar, debutOriginal, ajoutePar, payeDebut, payeFin }].
 *   `payeDebut` et `payeFin` : temps payé ajusté par le gérant — il remplace le
 *   début et la fin payés du calcul, tel quel (ni arrondi ni calage) ; le
 *   dîner se déduit comme d'habitude.
 * `entreesBons`, `entreesInternes` : ses poinçons de tâche [{ debut, fin }].
 * `reglages` : { arrondiMinutes, calerOuverture, dinerPaye }.
 * `ouvertureDuJour(dateStr)` : instant d'ouverture du commerce ce jour-là, ou null (fermé).
 * `maintenant` : un quart encore ouvert AUJOURD'HUI compte jusqu'à maintenant ;
 *   ouvert depuis un autre jour, il ne compte pas (départ oublié, à corriger).
 *
 * Retourne Map "AAAA-MM-JJ" → {
 *   quarts: [{ ...quart, debutPaye, finPaye, heuresPayees, payeAjuste,
 *     derniereTache (fin de la dernière tâche commencée pendant le quart, ou null),
 *     payeApresTaches (minutes payées après elle, 0 si l'écart est négligeable) }]  (TRAVAIL seulement),
 *   segments: [dîners et pauses du jour],
 *   presence (heures pointées, dîner compris), diner, pauses, payees,
 *   dinerDeduit (heures de dîner retranchées du temps payé : pointé ou d'office),
 *   selonTaches, tranchesTaches [{ debut, fin }] (jour sans quart pointé :
 *   payé selon les poinçons des tâches, réunis, sans arrondi),
 *   bons, internes, nonAttribue, efficacite (bons ÷ payées, ou null), enCours,
 *   anomalies: [{ code, texte, bloquante, id (du pointage en cause, s'il y en a un) }]
 * }
 * Un quart appartient au jour (Québec) de son début.
 */
function calculerJours({ quarts, entreesBons = [], entreesInternes = [], reglages = REGLAGES_DEFAUT, ouvertureDuJour = () => null, maintenant = new Date() }) {
  const { arrondiMinutes, calerOuverture, dinerPaye, dureeDinerMinutes } = { ...REGLAGES_DEFAUT, ...reglages };
  const aujourdhui = dateQuebecStr(maintenant);
  const maintenantMs = ms(maintenant);
  const jours = new Map();
  const jour = (dateStr) => {
    if (!jours.has(dateStr)) {
      jours.set(dateStr, { dateStr, quarts: [], segments: [], presence: 0, diner: 0, pauses: 0, payees: 0, dinerDeduit: 0, bons: 0, internes: 0, nonAttribue: 0, efficacite: null, enCours: false, anomalies: [] });
    }
    return jours.get(dateStr);
  };
  const anomalie = (j, code, texte, bloquante = false, id = null) => j.anomalies.push({ code, texte, bloquante, id });
  const avantDiner = new Map(); // jour → heures payées avant le dîner retranché

  // Fin retenue d'un intervalle : null s'il est ouvert depuis un autre jour
  const finDe = (e) => (e.fin ? ms(e.fin) : dateQuebecStr(e.debut) === aujourdhui ? maintenantMs : null);

  const travail = quarts.filter((q) => q.type === "TRAVAIL").sort((a, b) => ms(a.debut) - ms(b.debut));
  const coupures = quarts.filter((q) => q.type !== "TRAVAIL").sort((a, b) => ms(a.debut) - ms(b.debut));
  const taches = [...entreesBons.map((e) => ({ ...e, bon: true })), ...entreesInternes.map((e) => ({ ...e, bon: false }))];

  // Poinçons de tâche par jour : temps sur les bons, temps interne
  const tachesParJour = new Map();
  for (const t of taches) {
    const fin = finDe(t);
    if (fin == null) continue;
    const d = dateQuebecStr(t.debut);
    if (!tachesParJour.has(d)) tachesParJour.set(d, { bons: [], toutes: [] });
    const groupe = tachesParJour.get(d);
    groupe.toutes.push([ms(t.debut), fin]);
    if (!t.fin) groupe.ouvert = true;
    if (t.bon) groupe.bons.push([ms(t.debut), fin]);
  }

  for (const q of travail) {
    const j = jour(dateQuebecStr(q.debut));
    const debut = ms(q.debut);
    const fin = finDe(q);
    if (!q.fin) {
      if (fin == null) anomalie(j, "DEPART_OUBLIE", "Départ non pointé : le quart est toujours ouvert.", true, q.id);
      else j.enCours = true;
    }
    if (q.fermeAuto) anomalie(j, "FERME_AUTO", "Départ non pointé : quart fermé à la fin du dernier poinçon de tâche. À vérifier.", false, q.id);
    if (fin == null) { j.quarts.push({ ...q, debutPaye: null, finPaye: null, heuresPayees: 0, payeAjuste: false, derniereTache: null, payeApresTaches: 0 }); continue; }
    if (heures(fin - debut) > SEUIL_QUART_LONG_HEURES) anomalie(j, "QUART_LONG", `Quart de plus de ${SEUIL_QUART_LONG_HEURES} heures.`, false, q.id);

    // Début et fin payés : arrondis, et calés sur l'ouverture au besoin
    let debutPaye = arrondirInstant(debut, arrondiMinutes);
    // Quart ajouté ou corrigé par le gérant ; pas celui dont seule la sortie
    // oubliée a été mise (Employés) : l'heure d'arrivée d'origine n'y est pas
    const corrige = !!(q.ajoutePar || (q.modifiePar && q.debutOriginal));
    const ouverture = ouvertureDuJour(j.dateStr);
    if (calerOuverture && !corrige && ouverture && debut < ms(ouverture)) {
      const premiereTache = taches
        .map((t) => ms(t.debut))
        .filter((d) => d >= debut && d < ms(ouverture))
        .sort((a, b) => a - b)[0];
      const depart = premiereTache != null ? arrondirInstant(premiereTache, arrondiMinutes) : ms(ouverture);
      debutPaye = Math.max(debutPaye, Math.min(depart, ms(ouverture)));
    }
    // Quart en cours : pas d'arrondi sur « maintenant »
    let finPaye = q.fin ? arrondirInstant(fin, arrondiMinutes) : fin;
    // Temps payé ajusté par le gérant : il l'emporte sur le calcul
    const payeAjuste = !!(q.fin && q.payeDebut && q.payeFin);
    if (payeAjuste) { debutPaye = ms(q.payeDebut); finPaye = ms(q.payeFin); }
    if (finPaye < debutPaye) finPaye = debutPaye;

    // Fin de la dernière tâche du quart : le gérant voit ce qui est payé après
    const finsTaches = taches.filter((t) => ms(t.debut) >= debut - TOLERANCE_HORS_QUART_MS && ms(t.debut) <= fin).map(finDe).filter((f) => f != null);
    const derniereTache = finsTaches.length ? Math.max(...finsTaches) : null;
    const apres = q.fin && derniereTache != null && derniereTache > debutPaye ? finPaye - derniereTache : 0;

    // Dîners (non payés, sauf réglage) et pauses (toujours payées) du quart
    const dedans = coupures.filter((c) => ms(c.debut) >= debut && ms(c.debut) <= fin);
    let dinerPayeMs = 0;
    for (const c of dedans) {
      const cFin = finDe(c) ?? fin;
      const brut = Math.max(0, Math.min(cFin, fin) - ms(c.debut));
      if (c.type === "DINER") {
        j.diner += heures(brut);
        const d = Math.max(debutPaye, arrondirInstant(c.debut, arrondiMinutes));
        const f = Math.min(finPaye, c.fin ? arrondirInstant(cFin, arrondiMinutes) : cFin);
        dinerPayeMs += Math.max(0, f - d);
      } else {
        j.pauses += heures(brut);
      }
    }
    const heuresPayees = Math.max(0, heures(finPaye - debutPaye - (dinerPaye ? 0 : dinerPayeMs)));
    j.presence += heures(fin - debut);
    j.payees += heuresPayees;
    if (!dinerPaye) j.dinerDeduit += heures(dinerPayeMs);
    avantDiner.set(j.dateStr, (avantDiner.get(j.dateStr) || 0) + heures(Math.max(0, finPaye - debutPaye)));
    j.quarts.push({
      ...q, debutPaye: new Date(debutPaye), finPaye: new Date(finPaye), heuresPayees: arrondir2(heuresPayees), payeAjuste,
      derniereTache: derniereTache == null ? null : new Date(derniereTache), payeApresTaches: apres >= ECART_APRES_TACHES_MS ? Math.round(apres / 60000) : 0,
    });
  }

  // Chevauchement de deux quarts de travail. Une sortie oubliée un autre jour
  // n'en fait pas un : elle est déjà signalée sur sa journée.
  for (let i = 1; i < travail.length; i++) {
    const precedent = travail[i - 1];
    const memeJour = dateQuebecStr(precedent.debut) === dateQuebecStr(travail[i].debut);
    const finPrecedent = precedent.fin ? ms(precedent.fin) : memeJour ? Infinity : -Infinity;
    if (ms(travail[i].debut) < finPrecedent) {
      anomalie(jour(dateQuebecStr(travail[i].debut)), "CHEVAUCHEMENT", "Deux quarts se chevauchent.", true, travail[i].id);
    }
  }

  // Dîners et pauses : rattachés à leur jour ; signalés hors d'un quart ou restés ouverts
  for (const c of coupures) {
    const j = jour(dateQuebecStr(c.debut));
    j.segments.push(c);
    const d = ms(c.debut);
    const dansUnQuart = travail.some((q) => d >= ms(q.debut) && d <= (q.fin ? ms(q.fin) : Infinity));
    const nom = LIBELLES_TYPE[c.type] || c.type;
    if (!dansUnQuart) anomalie(j, "COUPURE_HORS_QUART", `${nom} pointé en dehors d'un quart.`, false, c.id);
    if (!c.fin && j.dateStr !== aujourdhui) anomalie(j, "COUPURE_OUVERTE", `${nom} jamais terminé.`, true, c.id);
    if (c.fermeAuto) anomalie(j, "COUPURE_FERMEE_AUTO", `${nom} non terminé : fermé automatiquement. À vérifier.`, false, c.id);
  }

  // Temps sur les bons, temps interne, temps non attribué
  const quartsBruts = unir(travail.map((q) => [ms(q.debut), q.fin ? ms(q.fin) : maintenantMs]));
  for (const [dateStr, groupe] of tachesParJour) {
    const j = jour(dateStr);
    const bons = unir(groupe.bons);
    const toutes = unir(groupe.toutes);
    j.nbTaches = groupe.toutes.length;
    j.bons = heures(duree(bons));
    j.internes = heures(duree(toutes) - duree(bons));
    if (j.quarts.length === 0) {
      // Jour sans quart pointé : payé selon les poinçons des tâches (bons et
      // tâches internes, faits à l'horodateur ou ajoutés à la main), sans
      // arrondi — le temps entre deux poinçons n'est pas payé
      j.selonTaches = true;
      j.tranchesTaches = toutes.map(([d, f]) => ({ debut: new Date(d), fin: new Date(f) }));
      j.presence += heures(duree(toutes));
      j.payees += heures(duree(toutes));
      avantDiner.set(dateStr, heures(duree(toutes)));
      if (groupe.ouvert) j.enCours = true;
      anomalie(j, "SANS_QUART", "Quart non pointé : heures payées selon les poinçons des tâches.");
      continue;
    }
    const horsQuart = duree(soustraire(toutes, quartsBruts));
    if (horsQuart > TOLERANCE_HORS_QUART_MS) {
      anomalie(j, "TACHE_HORS_QUART", "Temps poinçonné sur des tâches en dehors du quart.");
    }
  }

  // Dîner non payé déduit d'office : la journée perd au moins la durée du
  // dîner réglée, qu'il ait été pointé ou non (le dîner pointé compte)
  const dureeDiner = (Number(dureeDinerMinutes) || 0) / 60;
  if (!dinerPaye && dureeDiner > 0) {
    for (const j of jours.values()) {
      if ((avantDiner.get(j.dateStr) || 0) <= SEUIL_DINER_HEURES) continue;
      // Temps entre deux quarts du même jour (départ au dîner, puis arrivée) :
      // un dîner déjà pris hors du temps payé
      // (jour sans quart : le temps entre deux poinçons de tâche)
      const payes = j.selonTaches
        ? j.tranchesTaches.map((t) => ({ debutPaye: t.debut, finPaye: t.fin }))
        : j.quarts.filter((q) => q.debutPaye && q.finPaye).sort((x, y) => ms(x.debutPaye) - ms(y.debutPaye));
      let entreQuarts = 0;
      for (let i = 1; i < payes.length; i++) entreQuarts += heures(Math.max(0, ms(payes[i].debutPaye) - ms(payes[i - 1].finPaye)));
      const manque = Math.min(j.payees, dureeDiner - j.dinerDeduit - entreQuarts);
      if (manque > 0) {
        j.payees -= manque;
        j.dinerDeduit += manque;
      }
    }
  }

  for (const j of jours.values()) {
    for (const cle of ["presence", "diner", "pauses", "payees", "dinerDeduit", "bons", "internes"]) j[cle] = arrondir2(j[cle]);
    j.nonAttribue = arrondir2(Math.max(0, j.payees - j.bons - j.internes));
    j.efficacite = j.payees > 0 ? j.bons / j.payees : null;
  }
  return jours;
}

// Totaux d'une liste de jours (résultats de calculerJours)
function totaliser(jours) {
  const t = { presence: 0, diner: 0, pauses: 0, payees: 0, bons: 0, internes: 0, nonAttribue: 0 };
  for (const j of jours) for (const cle of Object.keys(t)) t[cle] += j[cle];
  for (const cle of Object.keys(t)) t[cle] = arrondir2(t[cle]);
  return { ...t, efficacite: t.payees > 0 ? t.bons / t.payees : null };
}

// Une journée vérifiée (« C'est correct ») : ce que le journal garde pour
// chaque point à vérifier. L'acceptation tient tant que le point et les heures
// payées restent les mêmes ; si l'un change, la journée revient à vérifier.
const traceAcceptation = (jour, anomalie) => ({ ancienne: anomalie.texte, nouvelle: `${jour.payees.toFixed(2).replace(".", ",")} h payées` });

// Les points à vérifier de ce jour, avec ceux déjà acceptés marqués :
// { …anomalie, verifie: { par, le } }. `acceptations` : les lignes du journal
// de ce jour, pour cet employé, [{ ancienne, nouvelle, parNom, creeLe }]
function marquerVerifiees(jour, acceptations = []) {
  return jour.anomalies.map((a) => {
    if (a.bloquante) return a;
    const trace = traceAcceptation(jour, a);
    const c = acceptations.find((x) => x.ancienne === trace.ancienne && x.nouvelle === trace.nouvelle);
    return c ? { ...a, verifie: { par: c.parNom, le: c.creeLe } } : a;
  });
}

// Feuille à 0 h et sans prime : elle peut être retirée du calcul de la
// période. Pas pendant que l'employé est au travail.
const feuilleVide = (f) => !(f.total.payees > 0 || f.heuresFeries > 0 || f.heuresSupplementaires > 0 || f.prime > 0) && !f.jours.some((j) => j.enCours);
const nombrePointages = (jours) => jours.reduce((n, j) => n + j.quarts.length + j.segments.length + (j.nbTaches || 0), 0);
// Retirée, elle le reste jusqu'à ce qu'on lui attribue des heures ou une
// prime, ou qu'un autre pointage s'ajoute. `retires` : PeriodeTemps.retires
const estRetiree = (f, retires) => retires?.[f.employe.id] != null && feuilleVide(f) && nombrePointages(f.jours) <= retires[f.employe.id];

module.exports = {
  TYPES_QUART, LIBELLES_TYPE, ARRONDIS_OFFERTS, DUREES_DINER_OFFERTES, SEUIL_DINER_HEURES, REGLAGES_DEFAUT, SEUIL_QUART_LONG_HEURES,
  arrondirInstant, calculerJours, totaliser, traceAcceptation, marquerVerifiees, feuilleVide, nombrePointages, estRetiree,
};
