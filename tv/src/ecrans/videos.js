// Films et séries : catégories à gauche, affiches à droite, puis la fiche.
import { esc, duree, borner, fenetre, accorder } from "../outils.js";
import { IC } from "../icones.js";
import { affiche } from "./commun.js";

const COLS = 6, RANGS = 3, CATS = 13, EPISODES = 6;

export function ecranVideos(A, racine, type) {
  const serie = type === "serie";
  let cats = null, iCat = 0, debCat = 0, videos = null, i = 0, debR = 0, zone = "cats", erreur = "", tour = 0, minuterie = null, pret = false;
  let fiche = null, iBtn = 0, iSaison = 0, iEp = 0, debEp = 0, zoneF = "btn", venuDe = null;
  const gardees = {};
  const q = (s) => racine.querySelector(s);
  const position = (v) => A.perso.positions[A.cleVideo(v)];
  const estFav = (v) => A.perso.videos.some((x) => x.id === v.id && x.type === v.type);

  function chargerVideos(tarde) {
    const c = cats[iCat], moi = ++tour;
    clearTimeout(minuterie);
    erreur = ""; i = 0; debR = 0;
    if (c.id === "favoris") { videos = A.perso.videos.filter((v) => v.type === type); return dessiner(); }
    if (gardees[c.id]) { videos = gardees[c.id]; return dessiner(); }
    videos = null;
    dessiner();
    minuterie = setTimeout(() => A.source[serie ? "series" : "films"](c.id).then((l) => {
      const cles = Object.keys(gardees);
      if (cles.length > 12) delete gardees[cles[0]];
      gardees[c.id] = l;
      if (moi === tour) { videos = l; dessiner(); }
    }, () => { if (moi === tour) { videos = []; erreur = "Cette catégorie n’a pas pu être chargée. Appuie sur OK pour réessayer."; dessiner(); } }), tarde ? 350 : 0);
  }
  async function charger() {
    try {
      const l = await A.source.categories(type);
      cats = (A.perso.videos.some((v) => v.type === type) ? [{ id: "favoris", nom: "Ma liste" }] : []).concat(l);
      if (!cats.length) erreur = serie ? "Ton abonnement n’a pas de séries." : "Ton abonnement n’a pas de films.";
      else return chargerVideos();
    } catch (e) { cats = []; erreur = "Le fournisseur ne répond pas. Appuie sur OK pour réessayer."; }
    dessiner();
  }
  function dessinerListe() {
    const actif = !A.dansMenu;
    racine.querySelector(".v-titre").textContent = serie ? "Séries" : "Films";
    debCat = fenetre(iCat, CATS, (cats || []).length, debCat);
    accorder(q(".v-cats"), (cats || []).slice(debCat, debCat + CATS).map((c, k) => ({
      cle: c.id, data: "cat:" + (debCat + k), classe: "rangee" + (debCat + k === iCat ? (zone === "cats" && actif ? " vise" : " ici") : ""), html: "<span>" + esc(c.nom) + "</span>",
    })));
    const g = q(".v-grille"), m = q(".v-message");
    m.innerHTML = erreur ? esc(erreur) : !cats || !videos ? '<div class="cadran"></div>' : !videos.length ? "Rien dans cette catégorie." : "";
    const l = videos || [], r = Math.floor(i / COLS);
    debR = fenetre(r, 2, Math.ceil(l.length / COLS), debR);
    accorder(g, l.slice(debR * COLS, (debR + RANGS) * COLS).map((v, k) => {
      const n = debR * COLS + k, p = position(v);
      return {
        cle: v.id, data: "video:" + n, classe: "v-carte" + (zone === "grille" && n === i && actif ? " vise" : ""), style: "left:" + (k % COLS) * 14.6 + "rem;top:" + Math.floor(k / COLS) * 25.5 + "rem",
        html: affiche(v) + (p && p.d ? '<div class="jauge"><i style="width:' + p.s / p.d * 100 + '%"></i></div>' : "") + "<span>" + esc(v.nom) + "</span>" + (v.note ? "<small>★ " + v.note.toFixed(1).replace(".", ",") + "</small>" : "<small></small>"),
      };
    }));
  }

  // --- Fiche ---
  function episodeSuivre() { // le premier pas encore vu
    for (let s = 0; s < fiche.saisons.length; s++) for (let e = 0; e < fiche.saisons[s].episodes.length; e++) { const p = position(fiche.saisons[s].episodes[e]); if (!p || !p.vu) return [s, e]; }
    return [0, 0];
  }
  async function ouvrirFiche(v) {
    fiche = Object.assign({ charge: false }, v);
    zoneF = "btn"; iBtn = 0; iSaison = 0; iEp = 0; debEp = 0;
    dessiner();
    let d;
    try { d = await A.source[serie ? "detailSerie" : "detailFilm"](v); } catch (e) { d = Object.assign({ erreur: serie }, v, { saisons: [] }); }
    if (!fiche || fiche.id !== v.id) return;
    fiche = Object.assign({ charge: true }, d);
    if (serie && fiche.saisons.length) { const s = episodeSuivre(); iSaison = s[0]; iEp = s[1]; }
    dessiner();
  }
  function boutons() {
    const b = [];
    if (serie) {
      const ep = fiche.saisons && fiche.saisons.length && fiche.saisons[iSaison].episodes[iEp];
      if (ep) { const s = episodeSuivre(), e = fiche.saisons[s[0]].episodes[s[1]], p = position(e); b.push({ nom: (p && p.s ? "Reprendre S" : "Regarder S") + fiche.saisons[s[0]].num + " É" + e.num, icone: IC.lecture, agir: () => jouer(e, p && p.s) }); }
    } else {
      const p = position(fiche);
      if (p && p.s) { b.push({ nom: "Reprendre à " + duree(p.s), icone: IC.lecture, agir: () => jouer(fiche, p.s) }); b.push({ nom: "Depuis le début", icone: IC.debut, agir: () => jouer(fiche, 0) }); }
      else b.push({ nom: "Regarder", icone: IC.lecture, agir: () => jouer(fiche, 0) });
    }
    b.push({ nom: estFav(fiche) ? "Dans ma liste" : "Ma liste", icone: estFav(fiche) ? IC.coche : IC.plus, agir() {
      if (estFav(fiche)) A.perso.videos = A.perso.videos.filter((x) => !(x.id === fiche.id && x.type === type));
      else A.perso.videos.push({ id: fiche.id, type, nom: fiche.nom, image: fiche.image, cat: fiche.cat, note: fiche.note, ext: fiche.ext });
      A.sauver(); dessiner();
    } });
    return b;
  }
  function jouer(v, pos) { A.jouerVideo(v, pos || 0, serie ? fiche : null); A.aller("lecture"); }
  function dessinerFiche() {
    const n = q(".v-fiche");
    n.className = "v-fiche" + (fiche ? " ouverte" : "");
    if (!fiche) { n.innerHTML = ""; return; }
    const f = fiche, s = serie && f.saisons && f.saisons[iSaison];
    const faits = [f.annee, f.duree && duree(f.duree), f.genre, f.note && "★ " + f.note.toFixed(1).replace(".", ","), s && f.saisons.length + (f.saisons.length > 1 ? " saisons" : " saison")].filter(Boolean).map(esc).join(" · ");
    let h = (f.fond ? '<img class="v-fond" src="' + esc(f.fond) + '" alt="">' : "") + '<div class="v-fiche-h">' + affiche(f) + "<div><h1>" + esc(f.nom) + '</h1><p class="v-faits">' + faits + '</p><p class="v-resume">' + esc(f.charge ? f.resume : "Chargement…") + "</p>" + (f.acteurs ? '<p class="v-acteurs">Avec ' + esc(f.acteurs) + "</p>" : "")
      + '<div class="l-boutons">' + (f.charge ? boutons() : []).map((b, k) => '<div class="bouton' + (zoneF === "btn" && k === iBtn ? " vise" : "") + '" data-a="btn:' + k + '">' + b.icone + "<span>" + b.nom + "</span></div>").join("") + "</div></div></div>";
    if (s) {
      debEp = fenetre(iEp, EPISODES, s.episodes.length, debEp);
      h += '<div class="v-saisons">' + f.saisons.map((x, k) => '<div class="puce' + (k === iSaison ? " ici" : "") + (zoneF === "saisons" && k === iSaison ? " vise" : "") + '" data-a="saison:' + k + '">Saison ' + x.num + "</div>").join("") + '</div><div class="v-episodes">'
        + s.episodes.slice(debEp, debEp + EPISODES).map((e, k) => { const p = position(e); return '<div class="v-ep' + (zoneF === "eps" && debEp + k === iEp ? " vise" : "") + '" data-a="ep:' + (debEp + k) + '"><b>' + e.num + "</b><span>" + esc(e.nom) + "</span>" + (p && p.vu ? IC.coche : p && p.d ? '<span class="jauge"><i style="width:' + p.s / p.d * 100 + '%"></i></span>' : "") + "<small>" + (e.duree ? duree(e.duree) : "") + "</small></div>"; }).join("") + "</div>";
    } else if (serie && f.charge) h += '<div class="v-vide">' + (f.erreur ? "Les épisodes n’ont pas pu être chargés." : "Aucun épisode offert pour le moment.") + "</div>";
    n.innerHTML = h;
  }
  function toucheFiche(t) {
    const b = fiche.charge ? boutons() : [], s = serie && fiche.saisons && fiche.saisons[iSaison];
    if (t === "retour") { fiche = null; if (venuDe) { const d = venuDe; venuDe = null; A.aller(d); return; } }
    else if (zoneF === "btn") {
      if (t === "gauche" || t === "droite") iBtn = borner(iBtn + (t === "gauche" ? -1 : 1), 0, b.length - 1);
      else if (t === "ok" || t === "lecture") { if (b[iBtn]) b[iBtn].agir(); return; }
      else if (t === "bas" && s) zoneF = "saisons";
    } else if (zoneF === "saisons") {
      if (t === "gauche" || t === "droite") { const n = borner(iSaison + (t === "gauche" ? -1 : 1), 0, fiche.saisons.length - 1); if (n !== iSaison) { iSaison = n; iEp = 0; debEp = 0; } }
      else if (t === "haut") zoneF = "btn";
      else if (t === "bas" || t === "ok") zoneF = "eps";
    } else if (t === "haut") { if (iEp > 0) iEp--; else zoneF = "saisons"; }
    else if (t === "bas") iEp = Math.min(iEp + 1, s.episodes.length - 1);
    else if (t === "gauche") zoneF = "saisons";
    else if (t === "ok" || t === "lecture") { const e = s.episodes[iEp], p = position(e); jouer(e, p && p.s); return; }
    dessiner();
  }
  function dessiner() { if (!pret) return; dessinerListe(); dessinerFiche(); }

  return {
    dessiner,
    ouvrir(p) {
      racine.innerHTML = '<div class="v-gauche"><h2 class="v-titre"></h2><div class="v-cats"></div></div><div class="v-grille"></div><div class="v-message"></div><div class="v-fiche"></div>';
      pret = true;
      if (p.revenir) { if (!fiche || fiche.id !== p.revenir.id) fiche = Object.assign({ charge: true }, p.revenir); }
      else if (p.fiche) { venuDe = "recherche"; ouvrirFiche(p.fiche); }
      else { fiche = null; venuDe = null; }
      if (!cats || (!cats.length && erreur)) { cats = null; erreur = ""; charger(); }
      dessiner();
    },
    fermer() { pret = false; },
    touche(t) {
      if (t === "chiffre" || t === "lettre") return true;
      if (fiche) { toucheFiche(t); return true; }
      if (t === "ok" && erreur) { erreur = ""; if (cats && cats.length) chargerVideos(); else { cats = null; charger(); dessiner(); } return true; }
      if (!cats || !cats.length) return false;
      if (zone === "cats") {
        if (t === "haut" || t === "bas") { const n = borner(iCat + (t === "haut" ? -1 : 1), 0, cats.length - 1); if (n !== iCat) { iCat = n; chargerVideos(true); } }
        else if ((t === "droite" || t === "ok") && videos && videos.length) zone = "grille";
        else if (t === "gauche" || t === "retour" || t === "guide") return false;
      } else {
        const l = videos.length;
        if (t === "gauche") { if (i % COLS) i--; else zone = "cats"; }
        else if (t === "droite") { if (i % COLS < COLS - 1 && i < l - 1) i++; }
        else if (t === "haut") { if (i >= COLS) i -= COLS; }
        else if (t === "bas") { if (Math.floor(i / COLS) < Math.floor((l - 1) / COLS)) i = Math.min(i + COLS, l - 1); }
        else if (t === "chaine+" || t === "chaine-") i = borner(i + (t === "chaine+" ? -2 : 2) * COLS, 0, l - 1);
        else if (t === "ok") { ouvrirFiche(videos[i]); return true; }
        else if (t === "retour") zone = "cats";
        else if (t === "guide") return false;
      }
      dessiner();
      return true;
    },
    clic(a) {
      if (!a) return;
      const m = a.split(":"), n = Number(m[1]);
      if (m[0] === "cat") { iCat = n; zone = "cats"; chargerVideos(); }
      else if (m[0] === "video") { zone = "grille"; i = n; ouvrirFiche(videos[n]); }
      else if (m[0] === "btn") { const b = boutons()[n]; if (b) b.agir(); }
      else if (m[0] === "saison") { iSaison = n; iEp = 0; debEp = 0; dessiner(); }
      else if (m[0] === "ep") { const e = fiche.saisons[iSaison].episodes[n], p = position(e); jouer(e, p && p.s); }
    },
  };
}
