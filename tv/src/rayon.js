// Un rayon : tous les films, ou toutes les séries. Listes demandées au
// fournisseur, gardées un moment, classées, et sans ce qui est masqué.
// Préférences dans A.perso.film et A.perso.serie : { masquees, cachees, tri, tris }
import { classer, reporter } from "./classement.js";

const FRAIS = 3600000; // les nouveautés reviennent sans fermer l'appli
const GARDEES = 12;

export function creerRayon(A, type) {
  const serie = type === "serie", source = A.source, perso = A.perso;
  const gardees = {}, enCours = {};
  let demandees = null;
  const R = { type, cats: null, perso: perso[type] };
  const maListe = () => perso.videos.filter((v) => v.type === type);
  const ids = (l) => { const r = {}; l.forEach((x) => { r[x.id || x] = true; }); return r; };

  R.categories = () => demandees || (demandees = source.categories(type).then((l) => { R.cats = l; return l; }, (e) => { demandees = null; throw e; }));
  R.triees = () => classer(R.cats || [], "perso", A.ordres["cats:" + type]);
  R.vues = () => R.triees().filter((c) => R.perso.masquees.indexOf(c.id) < 0);
  R.nomCategorie = (id) => (id === "suivre" ? "À suivre" : id === "favoris" ? "Ma liste" : id === "toutes" ? (serie ? "Toutes les séries" : "Tous les films") : ((R.cats || []).filter((c) => c.id === id)[0] || {}).nom || "");

  // « toutes » : tout l'abonnement d'un coup, seulement quand on le demande
  R.fraiche = (cat) => cat === "favoris" || cat === "suivre" || (!!gardees[cat] && Date.now() - gardees[cat].quand < FRAIS);
  R.lire = (cat) => enCours[cat] || (enCours[cat] = source[serie ? "series" : "films"](cat === "toutes" ? "" : cat).then((l) => {
    delete enCours[cat];
    delete gardees[cat];
    const cles = Object.keys(gardees).filter((c) => c !== "toutes").sort((a, b) => gardees[a].quand - gardees[b].quand);
    if (cles.length >= GARDEES) delete gardees[cles[0]];
    gardees[cat] = { l, quand: Date.now() };
    rafraichirMaListe(l);
    if (serie) A.suivi.listeLue(l);
  }, (e) => { delete enCours[cat]; throw e; }));
  // Dates de « Ma liste » : un nouvel épisode la fait remonter elle aussi
  function rafraichirMaListe(l) {
    const miens = {};
    maListe().forEach((v) => { miens[v.id] = v; });
    let change = false;
    l.forEach((v) => { const m = miens[v.id]; if (m && (m.ajout !== v.ajout || m.sortie !== v.sortie)) { m.ajout = v.ajout; m.sortie = v.sortie; change = true; } });
    if (change) A.sauver();
  }
  R.vider = () => { demandees = null; Object.keys(gardees).forEach((c) => delete gardees[c]); };
  // Sans ce qui est masqué, dans l'ordre reçu
  R.brute = (cat, tout) => {
    const l = cat === "favoris" ? maListe() : gardees[cat] ? gardees[cat].l : [];
    const m = ids(cat === "toutes" ? R.perso.masquees : []), c = ids(tout || cat === "favoris" ? [] : R.perso.cachees);
    return l.filter((v) => !m[v.cat] && !c[v.id]);
  };
  R.liste = (cat, tout) => (cat === "suivre" ? A.suivi.liste() : classer(R.brute(cat, tout), R.triDe(cat), cat === "favoris" ? null : A.ordres[type + ":" + cat]));

  R.triDe = (cat) => R.perso.tris[cat] || (cat === "favoris" ? "perso" : R.perso.tri);
  R.trier = (cat, tri) => { R.perso.tris[cat] = tri; A.sauver(); };
  R.aMonOrdre = (cat) => cat === "favoris" || !!A.ordres[type + ":" + cat];
  R.garderOrdre = (cat, l) => {
    if (cat === "favoris") perso.videos = perso.videos.filter((v) => v.type !== type).concat(l);
    else A.sauverOrdre(type + ":" + cat, reporter(R.liste(cat, true).map((v) => v.id), l.map((v) => v.id)));
    R.trier(cat, "perso");
  };
  // Le nom est gardé avec l'identifiant, pour les retrouver dans les Réglages
  R.estCache = (v) => R.perso.cachees.some((x) => x.id === v.id);
  R.cacher = (l, oui) => {
    const n = ids(l);
    R.perso.cachees = R.perso.cachees.filter((x) => !n[x.id]).concat(oui ? l.map((v) => ({ id: v.id, nom: v.nom })) : []);
    A.sauver();
  };
  R.dansMaListe = (v) => perso.videos.some((x) => x.id === v.id && x.type === type);
  R.basculerMaListe = (v) => {
    if (R.dansMaListe(v)) perso.videos = perso.videos.filter((x) => !(x.id === v.id && x.type === type));
    else perso.videos.push({ id: v.id, type, nom: v.nom, image: v.image, cat: v.cat, note: v.note, ext: v.ext, sortie: v.sortie, ajout: v.ajout });
    A.sauver();
  };
  return R;
}
