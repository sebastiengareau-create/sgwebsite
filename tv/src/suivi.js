// Suivi des séries : épisodes pas encore vus, et « À suivre », où une série
// paraît toute seule tant qu'il lui reste un prochain épisode, puis revient quand
// le fournisseur en ajoute un. Les listes du fournisseur ne disent pas combien
// d'épisodes a une série : il faut la demander une à une. Seulement celles à
// l'écran et celles qu'on suit, deux à la fois, gardées ensuite sur la télé.
import { cache } from "./stockage.js";
import { maintenant, HEURE, JOUR } from "./outils.js";

const GARDEES = 800, REPOS = 600;
const cle = (e) => "episode" + e[0];
// Les épisodes en ordre : [id, saison, numéro]
export const aPlat = (saisons) => [].concat.apply([], (saisons || []).map((s) => s.episodes.map((e) => [e.id, e.saison, e.num])));
export const restants = (l, positions) => l.filter((e) => !(positions[cle(e)] || {}).vu).length;
// Après le dernier écouté, pas après le premier oublié : on peut commencer une
// série à la saison 3. null : rien de plus en ligne pour le moment.
export function prochain(l, positions) {
  let k = -1, le = -1;
  l.forEach((e, i) => { const p = positions[cle(e)]; if (p && (p.le || 0) >= le) { le = p.le || 0; k = i; } });
  if (k >= 0 && positions[cle(l[k])].s) return l[k]; // commencé, pas fini
  return l.slice(k + 1).filter((e) => !(positions[cle(e)] || {}).vu)[0] || null;
}

export function creerSuivi(A, change) {
  const source = A.source, compte = A.compte, perso = A.perso;
  // { id: { v : sa carte, oui, bouge, attend, nouveau } } ; oui = false : retirée exprès
  const suivies = perso.serie.suivies || (perso.serie.suivies = {});
  let connues = {}, visibles = [], fond = [], enCours = {}, rates = {}, nb = 0, deSuite = 0, repos = 0, depart = null, ecrire = null;
  const S = {}, range = "series:" + compte.id, vivant = () => A.suivi === S;
  const carte = (v) => ({ id: v.id, type: "serie", nom: v.nom, image: v.image, cat: v.cat, note: v.note, sortie: v.sortie, ajout: v.ajout });
  const liste = (id) => (connues[id] ? connues[id].l : []);

  if (!compte.demo) cache.lire(range).then((l) => { if (l && vivant()) { connues = Object.assign({}, l, connues); change(); } });
  function garder() {
    clearTimeout(ecrire);
    if (compte.demo) return;
    ecrire = setTimeout(() => {
      const ids = Object.keys(connues);
      if (ids.length > GARDEES) ids.filter((id) => !S.suit(id)).sort((a, b) => connues[a].le - connues[b].le).slice(0, ids.length - GARDEES).forEach((id) => delete connues[id]);
      cache.garder(range, connues);
    }, 2000);
  }

  S.suit = (id) => !!(suivies[id] && suivies[id].oui);
  S.prochain = (id) => prochain(liste(id), perso.positions);
  // null : pas encore demandé, ou aucun épisode
  S.restants = (id) => (liste(id).length ? restants(liste(id), perso.positions) : null);
  S.entamee = (id) => liste(id).some((e) => (perso.positions[cle(e)] || {}).vu);
  S.nouveau = (id) => !!(suivies[id] && suivies[id].nouveau);
  S.toutes = () => Object.keys(suivies).filter(S.suit).map((id) => suivies[id].v);
  S.aVerifier = () => S.toutes().some((v) => !connues[v.id]);
  S.liste = () => S.toutes().filter((v) => S.prochain(v.id)).sort((a, b) => suivies[b.id].bouge - suivies[a.id].bouge);

  // À jour, ou un nouvel épisode vient d'arriver ? La série remonte alors en tête
  function situer(id) {
    const f = suivies[id];
    if (!f || !f.oui || !liste(id).length) return;
    const attend = !S.prochain(id);
    if (f.attend && !attend) { f.bouge = maintenant(); f.nouveau = true; }
    f.attend = attend;
  }
  S.suivre = (v, oui) => {
    const f = suivies[v.id] = suivies[v.id] || {};
    f.v = carte(v); f.oui = oui; f.bouge = maintenant(); f.nouveau = false; f.attend = false;
    situer(v.id);
    A.sauver();
    if (oui && !connues[v.id]) { fond.push(v); tirer(); }
  };
  // Écouter un épisode, c'est suivre la série
  S.regarde = (v) => { if (v.saisons) noter(v, v.saisons); S.suivre(v, true); };
  // ids : les épisodes, en ordre. Marquer comme vu suit aussi la série, sauf si elle a été retirée
  S.marquer = (v, ids, vu) => {
    const t = maintenant(), f = suivies[v.id];
    ids.forEach((id) => { if (vu) perso.positions["episode" + id] = { vu: true, le: t }; else delete perso.positions["episode" + id]; });
    if (vu && !f) S.suivre(v, true);
    else { if (f) { f.nouveau = false; f.attend = false; situer(v.id); } A.sauver(); }
  };
  S.marquerTout = (v, vu) => (liste(v.id).length ? Promise.resolve() : S.lire(v)).then(() => S.marquer(v, liste(v.id).map((e) => e[0]), vu));

  function noter(v, saisons) {
    const l = aPlat(saisons), avant = connues[v.id];
    // Réponse vide d'un fournisseur en panne : ce qu'on savait reste
    connues[v.id] = { a: Math.max(v.ajout || 0, avant ? avant.a : 0), le: maintenant(), l: l.length || !avant ? l : avant.l };
    garder();
  }
  S.apprendre = (v, detail) => {
    if (!vivant()) return;
    noter(v, detail.saisons);
    // Écoutée avant que le suivi existe
    const vues = suivies[v.id] ? [] : liste(v.id).map((e) => perso.positions[cle(e)]).filter(Boolean);
    if (vues.length) { S.suivre(v, true); suivies[v.id].bouge = Math.max.apply(null, vues.map((p) => p.le || 0)); }
    situer(v.id);
    if (S.suit(v.id)) A.sauver();
    change();
  };
  S.lire = (v) => source.detailSerie(v).then((d) => { S.apprendre(v, d); return d; });

  // --- Demandes au fournisseur ---
  function tirer() {
    while (vivant() && nb < 2 && maintenant() >= repos) {
      const v = visibles.shift() || fond.shift();
      if (!v) return;
      if (enCours[v.id] || maintenant() - (rates[v.id] || 0) < REPOS) continue;
      demanderUne(v);
    }
  }
  function demanderUne(v) {
    nb++; enCours[v.id] = true;
    const fin = () => { nb--; delete enCours[v.id]; tirer(); };
    S.lire(v).then(() => { deSuite = 0; fin(); }, () => {
      rates[v.id] = maintenant();
      if (++deSuite >= 4) { deSuite = 0; repos = maintenant() + REPOS / 2; } // il n'en veut plus : on le laisse souffler
      fin();
    });
  }
  // ajout bouge quand le fournisseur ajoute un épisode ; certains ne le donnent pas
  const perimee = (v, age) => { const c = connues[v.id]; return !c || (v.ajout || 0) > c.a || maintenant() - c.le > age; };
  // Les séries à l'écran, une fois qu'on s'y arrête
  S.demander = (l) => {
    visibles = l.filter((v) => !enCours[v.id] && perimee(v, v.ajout ? 7 * JOUR : JOUR / 2));
    clearTimeout(depart);
    if (visibles.length) depart = setTimeout(tirer, 400);
  };
  // Les séries suivies : du nouveau ?
  S.verifier = (age) => { fond = S.toutes().filter((v) => perimee(v, age)); tirer(); };
  S.minute = () => { if (!document.hidden) S.verifier(3 * HEURE); };
  // Une liste du fournisseur vient d'arriver : ses dates sont à jour
  S.listeLue = (l) => {
    l.forEach((v) => { if (S.suit(v.id) && suivies[v.id].v.ajout !== v.ajout) suivies[v.id].v = carte(v); });
    S.verifier(3 * HEURE);
  };
  return S;
}
