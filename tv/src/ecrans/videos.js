// Films et séries : catégories à gauche, affiches à droite, puis la fiche.
import { esc, duree, dateCourte, borner, fenetre, accorder } from "../outils.js";
import { IC } from "../icones.js";
import { TRIS_VIDEOS, creerPorteur } from "../classement.js";
import { aPlat, prochain } from "../suivi.js";
import { affiche, panneauTri, panneauMontrer, lignesCategorie } from "./commun.js";

const COLS = 6, RANGS = 3, CATS = 12, EPISODES = 6, SAISONS = 9;

export function ecranVideos(A, racine, type) {
  const serie = type === "serie", R = A.rayons[type], TRIS = TRIS_VIDEOS[type], NOMS = serie ? "séries" : "films";
  let cats = null, iCat = 0, debCat = 0, videos = null, i = 0, debR = 0, zone = "cats", erreur = "", tour = 0, minuterie = null, pret = false;
  let invite = false, porte = null, avant = null; // invite : « Tous les films » attend un OK
  let fiche = null, iBtn = 0, iSaison = 0, iEp = 0, debEp = 0, debS = 0, zoneF = "btn", venuDe = null;
  const q = (s) => racine.querySelector(s);
  const position = (v) => A.perso.positions[A.cleVideo(v)];
  const estFav = R.dansMaListe;
  const horsRang = (c) => c.id === "suivre" || c.id === "favoris" || c.id === "toutes";

  const listeCats = () => (serie && A.suivi.toutes().length ? ["suivre"] : []).concat(A.perso.videos.some((v) => v.type === type) ? "favoris" : [], "toutes").map((id) => ({ id, nom: R.nomCategorie(id) })).concat(R.vues());
  // tarde : en parcourant les catégories, on ne demande que celle où on s'arrête
  function chargerVideos(tarde, voulu) {
    const c = cats[iCat], moi = ++tour;
    clearTimeout(minuterie);
    erreur = ""; i = 0; debR = 0; invite = false;
    if (R.fraiche(c.id)) { videos = R.liste(c.id); return dessiner(); }
    videos = null;
    // Tout l'abonnement peut peser lourd : seulement si on le demande
    if (c.id === "toutes" && !voulu) { invite = true; return dessiner(); }
    dessiner();
    minuterie = setTimeout(() => R.lire(c.id).then(() => {
      if (moi !== tour) return;
      videos = R.liste(c.id);
      if (voulu && videos.length && zone === "cats") zone = "grille";
      dessiner();
    }, () => { if (moi === tour) { videos = []; erreur = "Cette catégorie n’a pas pu être chargée. Appuie sur OK pour réessayer."; dessiner(); } }), tarde ? 350 : 0);
  }
  async function charger() {
    try {
      const l = await R.categories();
      if (l.length) { cats = listeCats(); iCat = Math.max(0, cats.map((c) => (c.id === "suivre" ? A.suivi.liste().length > 0 : c.id !== "toutes")).indexOf(true)); return chargerVideos(); }
      cats = []; erreur = serie ? "Ton abonnement n’a pas de séries." : "Ton abonnement n’a pas de films.";
    } catch (e) { cats = []; erreur = "Le fournisseur ne répond pas. Appuie sur OK pour réessayer."; }
    dessiner();
  }
  // Après un changement : même catégorie et même film s'ils sont encore là.
  // haut : revenir au début de la liste (nouveau classement)
  function recharger(haut) {
    if (!cats || !cats.length) return dessiner();
    const vise = cats[iCat].id, id = videos && videos[i] && videos[i].id;
    cats = listeCats();
    const n = cats.map((c) => c.id).indexOf(vise);
    iCat = n < 0 ? Math.min(iCat, cats.length - 1) : n;
    if (n < 0) { zone = "cats"; return chargerVideos(); }
    if (videos && !erreur) {
      videos = R.liste(vise);
      const k = videos.map((v) => v.id).indexOf(id);
      if (haut === true) { i = 0; debR = 0; } else i = k >= 0 ? k : borner(i, 0, Math.max(0, videos.length - 1));
      if (!videos.length && zone === "grille") zone = "cats";
    }
    dessiner();
  }

  // --- Options : OK tenu sur une affiche ou une catégorie ---
  function choisirTri(c) {
    panneauTri(A, {
      titre: "Classer les " + NOMS, sous: c.nom, noms: TRIS, tri: R.triDe(c.id),
      cles: Object.keys(TRIS).filter((t) => (c.id === "favoris" ? t !== "fournisseur" : t !== "perso" || R.aMonOrdre(c.id))),
      aide: c.id === "toutes" ? "" : "Pour faire ton propre ordre, tiens OK sur une affiche, puis choisis Déplacer.",
      choisir(t) {
        R.trier(c.id, t); recharger(true);
        if ((t === "sortie" || t === "ajout") && videos && videos.length && !videos.some((v) => v[t])) A.avis("Ton fournisseur ne donne pas cette date ici : l’ordre ne change pas.", "", 6000);
      },
    });
  }
  const ligneTri = (c) => ({ nom: "Classer les " + NOMS, detail: TRIS[R.triDe(c.id)], icone: IC.trier, agir: () => choisirTri(c) });
  // Toutes les séries suivies, aussi celles où on est à jour
  function seriesSuivies(l, choisi) {
    A.panneau({
      titre: "Séries suivies", sousTitre: "Décoche celles à ne plus suivre", choisi, fermer: recharger,
      lignes: l.map((v, n) => {
        const r = A.suivi.restants(v.id), oui = A.suivi.suit(v.id);
        return { nom: v.nom, detail: r ? r + (r > 1 ? " épisodes à voir" : " épisode à voir") : r === 0 ? "À jour" : "", coche: oui, agir() { A.suivi.suivre(v, !oui); seriesSuivies(l, n); } };
      }),
    });
  }
  function basculerSuivi(v) {
    const oui = !A.suivi.suit(v.id);
    A.suivi.suivre(v, oui);
    A.avis(v.nom + (oui ? " : son prochain épisode paraîtra dans À suivre" : " n’est plus suivie"), oui ? IC.suivre : "", 5000);
  }
  // Toute la série, vue ou non vue
  function lignesVue(v) {
    const marquerSerie = (vu) => () => A.suivi.marquerTout(v, vu).then(() => {
      A.avis(v.nom + (vu ? " : tout est vu" : " : rien de vu"), vu ? IC.coche : IC.revoir);
      if (pret && !porteActive()) { if (fiche && fiche.id === v.id && fiche.saisons) seRendre(episodeSuivre()); recharger(); }
    }, () => A.avis("Le fournisseur ne répond pas"));
    return (A.suivi.restants(v.id) === 0 ? [] : [{ nom: "Marquer la série comme vue", icone: IC.coche, agir: marquerSerie(true) }])
      .concat(A.suivi.entamee(v.id) ? { nom: "Marquer la série comme non vue", icone: IC.revoir, agir: marquerSerie(false) } : []);
  }
  function optionsCategorie() {
    if (cats[iCat].id === "suivre") return seriesSuivies(A.suivi.toutes(), 0);
    const c = cats[iCat], l = [ligneTri(c)];
    if (!horsRang(c)) {
      if (videos && !erreur) l.push({ nom: "Choisir les " + NOMS + " à montrer", icone: IC.coche, agir: () => panneauMontrer(A, { titre: c.nom, sous: "Coche les " + NOMS + " à montrer", liste: R.liste(c.id, true), estCache: R.estCache, cacher: R.cacher, fermer: recharger }, 0) });
      l.push.apply(l, lignesCategorie(A, c, R.perso, () => { avant = cats; porte = creerPorteur(cats, iCat, { page: CATS, min: cats.filter(horsRang).length }); zone = "ranger"; dessiner(); }, recharger));
    }
    A.panneau({ titre: c.nom, lignes: l });
  }
  function optionsVideo() {
    const v = videos[i], c = cats[iCat], dans = estFav(v);
    const l = [{ nom: dans ? "Retirer de ma liste" : "Ajouter à ma liste", icone: dans ? IC.etoileVide : IC.etoile, agir() { R.basculerMaListe(v); recharger(); A.avis(v.nom + (dans ? " : hors de ta liste" : " : dans ta liste"), dans ? IC.etoileVide : IC.etoile); } }];
    if (serie) {
      const suit = A.suivi.suit(v.id);
      l.unshift({ nom: suit ? "Ne plus suivre" : "Suivre cette série", icone: suit ? IC.masquer : IC.suivre, agir() { basculerSuivi(v); recharger(); } });
      l.push.apply(l, lignesVue(v));
    }
    if (c.id === "suivre") return A.panneau({ titre: v.nom, sousTitre: R.nomCategorie(v.cat), lignes: l });
    // Pas dans « Tous les films » : un ordre de 50 000 titres à garder sur la télé
    if (c.id !== "toutes") l.push({ nom: "Déplacer", detail: "Dans " + c.nom, icone: IC.deplacer, agir() { avant = videos; porte = creerPorteur(videos, i, { page: 2 * COLS, colonnes: COLS }); zone = "deplacer"; dessiner(); } });
    if (c.id !== "favoris") l.push({ nom: serie ? "Masquer cette série" : "Masquer ce film", icone: IC.masquer, agir() { R.cacher([v], true); recharger(); A.avis(v.nom + (serie ? " masquée. Pour la revoir : Réglages, Séries masquées" : " masqué. Pour le revoir : Réglages, Films masqués"), IC.masquer, 6000); } });
    A.panneau({ titre: v.nom, sousTitre: R.nomCategorie(v.cat), lignes: l.concat(ligneTri(c)) });
  }
  const porteActive = () => zone === "deplacer" || zone === "ranger";
  function toucherPorte(t) {
    const r = porte.touche(t), id = porte.liste[porte.i].id, film = zone === "deplacer";
    if (r !== "porte") zone = film ? "grille" : "cats";
    const l = r === "annule" ? avant : porte.liste, rang = r === "annule" ? avant.map((x) => x.id).indexOf(id) : porte.i;
    if (film) { videos = l; i = rang; } else { cats = l; iCat = rang; }
    if (r === "depose") {
      if (film) R.garderOrdre(cats[iCat].id, videos); else A.ordonnerCategories(type, cats.filter((c) => !horsRang(c)));
      return recharger();
    }
    dessiner();
  }
  // Sous le titre : la date selon laquelle la liste est classée, sinon la note
  function sousTitre(v) {
    if (cats[iCat].id === "suivre") { const e = A.suivi.prochain(v.id); return e ? "S" + e[1] + " É" + e[2] + (A.suivi.nouveau(v.id) ? " · <b>nouveau</b>" : "") : ""; }
    const t = R.triDe(cats[iCat].id);
    if (t === "ajout" && v.ajout) return dateCourte(v.ajout);
    if (t === "sortie" && v.sortie) return Math.floor(v.sortie / 10000);
    return v.note ? "★ " + v.note.toFixed(1).replace(".", ",") : "";
  }
  // Épisodes pas encore vus, sur la pochette ; en couleur pour une série suivie
  function pastille(v) {
    const n = serie ? A.suivi.restants(v.id) : null;
    return n == null ? "" : '<i class="v-nb' + (A.suivi.suit(v.id) ? " suivie" : "") + '">' + (n || IC.coche) + "</i>";
  }
  function dessinerListe() {
    const actif = !A.dansMenu;
    racine.querySelector(".v-titre").textContent = serie ? "Séries" : "Films";
    debCat = fenetre(iCat, CATS, (cats || []).length, debCat);
    accorder(q(".v-cats"), (cats || []).slice(debCat, debCat + CATS).map((c, k) => ({
      cle: c.id, data: "cat:" + (debCat + k), classe: "rangee" + (debCat + k === iCat ? (zone === "ranger" ? " porte" : zone === "cats" && actif ? " vise" : " ici") : ""), html: "<span>" + esc(c.nom) + "</span>",
    })));
    q(".v-pied").innerHTML = zone === "ranger" ? "<b>Haut et bas pour déplacer.<br>OK dépose, Retour annule.</b>" : zone === "deplacer" ? "<b>Place " + (i + 1) + " sur " + videos.length + "<br>OK dépose, Retour annule.</b>" : cats && cats.length && cats[iCat].id === "suivre" ? "Tiens OK pour voir toutes<br>les séries que tu suis." : cats && cats.length ? "Tiens OK pour classer,<br>déplacer ou masquer." : "";
    const g = q(".v-grille"), m = q(".v-message");
    m.innerHTML = erreur ? esc(erreur) : invite ? "Appuie sur OK pour charger " + (serie ? "toutes les séries." : "tous les films.") : !cats || !videos ? '<div class="cadran"></div>' : !videos.length ? (cats[iCat].id !== "suivre" ? "Rien dans cette catégorie." : A.suivi.aVerifier() ? "Recherche des prochains épisodes…" : "Tu es à jour. Le prochain épisode paraîtra ici dès qu’il sera en ligne.") : "";
    const l = videos || [], r = Math.floor(i / COLS);
    debR = fenetre(r, 2, Math.ceil(l.length / COLS), debR);
    const montrees = l.slice(debR * COLS, (debR + RANGS) * COLS);
    if (serie) A.suivi.demander(montrees);
    accorder(g, montrees.map((v, k) => {
      const n = debR * COLS + k, e = l.length && cats[iCat].id === "suivre" && A.suivi.prochain(v.id), p = e ? A.perso.positions["episode" + e[0]] : position(v);
      return {
        cle: v.id, data: "video:" + n, classe: "v-carte" + (n !== i ? "" : zone === "deplacer" ? " porte" : zone === "grille" && actif ? " vise" : ""), style: "left:" + (k % COLS) * 14.6 + "rem;top:" + Math.floor(k / COLS) * 25.5 + "rem",
        html: affiche(v) + pastille(v) + (p && p.d ? '<div class="jauge"><i style="width:' + p.s / p.d * 100 + '%"></i></div>' : "") + "<span>" + esc(v.nom) + "</span>" + "<small>" + sousTitre(v) + "</small>",
      };
    }));
  }

  // --- Fiche ---
  function placeDe(id) { // [saison, épisode]
    for (let s = 0; s < fiche.saisons.length; s++) { const e = fiche.saisons[s].episodes.map((x) => x.id).indexOf(id); if (e >= 0) return [s, e]; }
    return [0, 0];
  }
  function episodeSuivre() { // le prochain, sinon le premier pas encore vu
    const l = aPlat(fiche.saisons), e = prochain(l, A.perso.positions) || l.filter((x) => { const p = A.perso.positions["episode" + x[0]]; return !p || !p.vu; })[0];
    return e ? placeDe(e[0]) : [0, 0];
  }
  const seRendre = (s) => { iSaison = s[0]; iEp = s[1]; };
  const marquer = (eps, vu) => { A.suivi.marquer(fiche, eps.map((e) => e.id), vu); dessiner(); };
  function optionsEpisode() {
    const s = fiche.saisons[iSaison], e = s.episodes[iEp], vu = (x) => !!(position(x) || {}).vu;
    const avant = [].concat.apply([], fiche.saisons.slice(0, iSaison).map((x) => x.episodes)).concat(s.episodes.slice(0, iEp));
    const l = [{ nom: vu(e) ? "Marquer comme non vu" : "Marquer comme vu", icone: IC.coche, agir: () => marquer([e], !vu(e)) }];
    if (!avant.every(vu)) l.push({ nom: "Vu jusqu’ici", detail: "Celui-ci et tous ceux d’avant", icone: IC.coche, agir: () => marquer(avant.concat(e), true) });
    A.panneau({ titre: "Saison " + s.num + ", épisode " + e.num, sousTitre: e.nom, lignes: l.concat(s.episodes.length > 1 ? lignesSaison(s) : [], lignesVue(fiche)) });
  }
  function lignesSaison(s) {
    const n = s.episodes.filter((x) => (position(x) || {}).vu).length;
    return (n < s.episodes.length ? [{ nom: "Marquer la saison comme vue", icone: IC.coche, agir: () => marquer(s.episodes, true) }] : [])
      .concat(n ? { nom: "Marquer la saison comme non vue", icone: IC.revoir, agir: () => marquer(s.episodes, false) } : []);
  }
  async function ouvrirFiche(v) {
    fiche = Object.assign({ charge: false }, v);
    zoneF = "btn"; iBtn = 0; iSaison = 0; iEp = 0; debEp = 0;
    dessiner();
    let d;
    try { d = await A.source[serie ? "detailSerie" : "detailFilm"](v); } catch (e) { d = Object.assign({ erreur: serie }, v, { saisons: [] }); }
    if (!fiche || fiche.id !== v.id) return;
    fiche = Object.assign({ charge: true }, d);
    if (serie && !d.erreur) A.suivi.apprendre(v, d);
    if (serie && fiche.saisons.length) seRendre(episodeSuivre());
    dessiner();
  }
  function boutons() {
    const b = [];
    if (serie) {
      const ep = fiche.saisons && fiche.saisons.length && fiche.saisons[iSaison].episodes[iEp];
      if (ep) { const s = episodeSuivre(), e = fiche.saisons[s[0]].episodes[s[1]], p = position(e); b.push({ nom: (p && p.s ? "Reprendre S" : p && p.vu ? "Revoir S" : "Regarder S") + fiche.saisons[s[0]].num + " É" + e.num, icone: IC.lecture, agir: () => jouer(e, p && p.s) }); }
    } else {
      const p = position(fiche);
      if (p && p.s) { b.push({ nom: "Reprendre à " + duree(p.s), icone: IC.lecture, agir: () => jouer(fiche, p.s) }); b.push({ nom: "Depuis le début", icone: IC.debut, agir: () => jouer(fiche, 0) }); }
      else b.push({ nom: "Regarder", icone: IC.lecture, agir: () => jouer(fiche, 0) });
    }
    if (serie) { const suit = A.suivi.suit(fiche.id); b.push({ nom: suit ? "Suivie" : "Suivre", icone: suit ? IC.coche : IC.suivre, agir() { basculerSuivi(fiche); dessiner(); } }); }
    b.push({ nom: estFav(fiche) ? "Dans ma liste" : "Ma liste", icone: estFav(fiche) ? IC.coche : IC.plus, agir() { R.basculerMaListe(fiche); dessiner(); } });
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
      debS = fenetre(iSaison, SAISONS, f.saisons.length, debS);
      h += '<div class="v-saisons">' + f.saisons.slice(debS, debS + SAISONS).map((x, n) => [x, debS + n]).map(([x, k]) => '<div class="puce' + (k === iSaison ? " ici" : "") + (zoneF === "saisons" && k === iSaison ? " vise" : "") + '" data-a="saison:' + k + '">Saison ' + x.num + "</div>").join("") + '</div><div class="v-episodes">'
        + s.episodes.slice(debEp, debEp + EPISODES).map((e, k) => { const p = position(e); return '<div class="v-ep' + (zoneF === "eps" && debEp + k === iEp ? " vise" : "") + '" data-a="ep:' + (debEp + k) + '"><b>' + e.num + "</b><span>" + esc(e.nom) + "</span>" + (p && p.vu ? IC.coche : p && p.d ? '<span class="jauge"><i style="width:' + p.s / p.d * 100 + '%"></i></span>' : "") + "<small>" + (e.duree ? duree(e.duree) : "") + "</small></div>"; }).join("") + '</div><div class="v-aide">Tiens OK sur un épisode ou une saison pour marquer comme vu ou non vu.</div>';
    } else if (serie && f.charge) h += '<div class="v-vide">' + (f.erreur ? "Les épisodes n’ont pas pu être chargés." : "Aucun épisode offert pour le moment.") + "</div>";
    n.innerHTML = h;
  }
  function toucheFiche(t) {
    const b = fiche.charge ? boutons() : [], s = serie && fiche.saisons && fiche.saisons[iSaison];
    if (t === "retour") { fiche = null; if (venuDe) { const d = venuDe; venuDe = null; A.aller(d); return; } return recharger(); }
    else if (t === "options" && s) {
      if (zoneF === "eps") optionsEpisode();
      else A.panneau({ titre: fiche.nom, sousTitre: zoneF === "saisons" ? "Saison " + s.num : "", lignes: (zoneF === "saisons" ? lignesSaison(s) : []).concat(lignesVue(fiche)) });
      return;
    }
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
    // Épisodes reçus. Reclasser toute la liste serait lourd : seulement si son contenu change
    suiviRecu() {
      if (!pret || fiche || !cats || porteActive()) return;
      if (cats.length && (cats[iCat].id === "suivre" || listeCats().length !== cats.length)) recharger(); else dessinerListe();
    },
    ouvrir(p) {
      racine.innerHTML = '<div class="v-gauche"><h2 class="v-titre"></h2><div class="v-cats"></div><div class="v-pied"></div></div><div class="v-grille"></div><div class="v-message"></div><div class="v-fiche"></div>';
      pret = true;
      if (p.revenir) { if (!fiche || fiche.id !== p.revenir.id) fiche = Object.assign({ charge: true }, p.revenir);
        // Sur l'épisode qu'on vient d'écouter, ou le suivant s'il est fini
        if (serie && fiche.saisons && p.video) seRendre((position(p.video) || {}).vu ? episodeSuivre() : placeDe(p.video.id)); }
      else if (p.fiche) { venuDe = "recherche"; ouvrirFiche(p.fiche); }
      else { fiche = null; venuDe = null; }
      if (serie) A.suivi.verifier(1800);
      if (!cats || (!cats.length && erreur)) { cats = null; erreur = ""; charger(); dessiner(); }
      else { recharger(); if (videos && !fiche && !R.fraiche(cats[iCat].id)) chargerVideos(); }
    },
    fermer() { pret = false; if (serie && A.suivi) A.suivi.demander([]); if (porte && porteActive()) toucherPorte("retour"); },
    touche(t) {
      if (t === "chiffre" || t === "lettre") return true;
      if (fiche) { toucheFiche(t); return true; }
      if (porteActive()) { toucherPorte(t); return true; }
      if (t === "ok" && erreur) { erreur = ""; if (cats && cats.length) chargerVideos(false, true); else { cats = null; charger(); dessiner(); } return true; }
      if (!cats || !cats.length) return false;
      if (zone === "cats") {
        if (t === "haut" || t === "bas") { const n = borner(iCat + (t === "haut" ? -1 : 1), 0, cats.length - 1); if (n !== iCat) { iCat = n; chargerVideos(true); } }
        else if (t === "chaine+" || t === "chaine-") { const n = borner(iCat + (t === "chaine+" ? -CATS : CATS), 0, cats.length - 1); if (n !== iCat) { iCat = n; chargerVideos(true); } }
        else if (t === "options") { optionsCategorie(); return true; }
        else if (t === "ok" && invite) chargerVideos(false, true);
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
        else if (t === "options" || t === "info") { optionsVideo(); return true; }
        else if (t === "retour") zone = "cats";
        else if (t === "guide") return false;
      }
      dessiner();
      return true;
    },
    clic(a) {
      if (!a) return;
      const m = a.split(":"), n = Number(m[1]);
      if (porteActive()) { if ((m[0] === "cat") === (zone === "ranger")) porte.aller(n); return toucherPorte("ok"); }
      if (m[0] === "cat") { iCat = n; zone = "cats"; chargerVideos(false, true); }
      else if (m[0] === "video") { zone = "grille"; i = n; ouvrirFiche(videos[n]); }
      else if (m[0] === "btn") { const b = boutons()[n]; if (b) b.agir(); }
      else if (m[0] === "saison") { iSaison = n; iEp = 0; debEp = 0; dessiner(); }
      else if (m[0] === "ep") { const e = fiche.saisons[iSaison].episodes[n], p = position(e); jouer(e, p && p.s); }
    },
  };
}
