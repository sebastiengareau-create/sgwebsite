// kontrolshop tv — lecteur pour abonnement IPTV. Point d'entrée : charge
// l'abonnement, tient l'écran ouvert, le menu et les panneaux de côté.
import { preparerPlateforme, lireJson, quitter, PLATEFORME } from "./plateforme.js";
import { ecouterTouches } from "./touches.js";
import { stockage, cache } from "./stockage.js";
import { creerXtream } from "./xtream.js";
import { creerDemo } from "./demo.js";
import { creerGuide, emissionA } from "./guide.js";
import { creerLecteur, formatsAEssayer } from "./lecteur.js";
import { esc, maintenant, borner, heure, accorder, fenetre } from "./outils.js";
import { classer, reporter } from "./classement.js";
import { creerRayon } from "./rayon.js";
import { creerSuivi } from "./suivi.js";
import { creerMaj } from "./maj.js";
import { IC, MARQUE } from "./icones.js";
import { ecranConnexion } from "./ecrans/connexion.js";
import { ecranGuide } from "./ecrans/grille.js";
import { ecranLecture } from "./ecrans/lecture.js";
import { ecranVideos } from "./ecrans/videos.js";
import { ecranRecherche } from "./ecrans/recherche.js";
import { ecranReglages } from "./ecrans/reglages.js";

const $ = (id) => document.getElementById(id);
const scene = $("scene"), couches = $("couches"), menu = $("menu");
const MENU = [["recherche", "Recherche"], ["guide", "Télé en direct"], ["films", "Films"], ["series", "Séries"], ["reglages", "Réglages"]];

const A = {
  compte: null, source: null, chaines: [], parId: {}, categories: [], perso: null, guide: null,
  reglages: stockage.reglages(), nom: null, ecran: null, dansMenu: false, iMenu: 1, couche: null,
};
A.lecteur = creerLecteur((type) => { if (A.ecran && A.ecran.lecteurChange) A.ecran.lecteurChange(type); });

// --- Écrans ---
const ECRANS = {
  connexion: ecranConnexion, guide: ecranGuide, lecture: ecranLecture, recherche: ecranRecherche, reglages: ecranReglages,
  films: (a, r) => ecranVideos(a, r, "film"), series: (a, r) => ecranVideos(a, r, "serie"),
};
const AVEC_MENU = ["guide", "films", "series", "recherche", "reglages"];
const ouverts = {};
A.aller = (nom, params) => {
  if (A.ecran && A.ecran.fermer) A.ecran.fermer();
  A.fermerCouche();
  A.dansMenu = false;
  const racine = $("ecran");
  racine.innerHTML = "";
  racine.className = "e-" + nom;
  racine._lignes = null;
  // La place dans le guide, les films et les séries est gardée d'une visite à l'autre
  A.ecran = ouverts[nom] || (ouverts[nom] = ECRANS[nom](A, racine));
  A.avant = A.nom;
  A.nom = nom;
  if (nom === "films" || nom === "series") { if (A.lecteur.media) A.lecteur.arreter(); }
  A.ecran.ouvrir(params || {});
  dessinerMenu();
};
A.oublierEcrans = () => Object.keys(ouverts).forEach((k) => { if (k !== "connexion") delete ouverts[k]; });

function dessinerMenu() {
  const montre = AVEC_MENU.indexOf(A.nom) >= 0;
  menu.className = (montre ? "" : "cache") + (A.dansMenu ? " ouvert" : "");
  if (!montre) return;
  menu.innerHTML = '<div class="m-marque">' + MARQUE + "</div>" + MENU.map((m, i) =>
    '<div class="m-lien' + (m[0] === A.nom ? " ici" : "") + (A.dansMenu && i === A.iMenu ? " vise" : "") + '" data-a="menu:' + i + '">' + IC[m[0]] + (m[0] === "reglages" && A.maj.prete ? '<i class="m-point"></i>' : "") + "<span>" + m[1] + "</span></div>").join("");
}
A.dessinerMenu = dessinerMenu;
A.maj = creerMaj(A);
A.entrerMenu = () => { A.dansMenu = true; A.iMenu = Math.max(0, MENU.map((m) => m[0]).indexOf(A.nom)); dessinerMenu(); if (A.ecran.dessiner) A.ecran.dessiner(); };
const quitterMenu = () => { A.dansMenu = false; dessinerMenu(); if (A.ecran.dessiner) A.ecran.dessiner(); };

// --- Panneau de côté : options, pistes, émissions à revoir, confirmations ---
// { titre, sousTitre, lignes: [{ nom, detail, icone, coche, section, texte, agir }], choisi, fermer }
// section et texte : lignes à lire, que les flèches sautent
A.panneau = (p) => {
  A.fermerCouche();
  const visibles = 11;
  let i = p.choisi || 0, debut = 0;
  const fixe = (l) => l && (l.section || l.texte);
  while (fixe(p.lignes[i])) i++;
  const noeud = document.createElement("div");
  noeud.className = "panneau";
  noeud.innerHTML = '<div class="p-tete"><h2>' + esc(p.titre) + "</h2>" + (p.sousTitre ? "<p>" + esc(p.sousTitre) + "</p>" : "") + '</div><div class="p-lignes"></div>';
  const liste = noeud.lastChild;
  const dessiner = () => {
    debut = fenetre(i, visibles, p.lignes.length, debut);
    accorder(liste, p.lignes.slice(debut, debut + visibles).map((l, n) => ({
      cle: debut + n, data: fixe(l) ? "" : "couche:" + (debut + n), classe: l.section ? "p-section" : l.texte ? "p-texte" : "p-ligne" + (debut + n === i ? " vise" : ""),
      html: l.section || l.texte ? esc(l.section || l.nom) : (l.icone || "") + "<span><b>" + esc(l.nom) + "</b>" + (l.detail ? "<small>" + esc(l.detail) + "</small>" : "") + "</span>" + (l.coche ? IC.coche : ""),
    })));
  };
  const choisir = (n) => { const l = p.lignes[n]; A.fermerCouche(); if (l && l.agir) l.agir(); };
  couches.appendChild(noeud);
  scene.className = "avec-panneau";
  A.couche = {
    fermer() { couches.removeChild(noeud); scene.className = ""; if (p.fermer) p.fermer(); },
    clic: (n) => choisir(Number(n)),
    touche(t) {
      if (t === "haut" || t === "bas") {
        const pas = t === "haut" ? -1 : 1;
        let n = i + pas;
        while (fixe(p.lignes[n])) n += pas;
        if (p.lignes[n]) { i = n; dessiner(); } else if (t === "haut") { debut = 0; dessiner(); }
      } else if (t === "chaine+" || t === "chaine-" || t === "avance" || t === "arriere") {
        i = borner(i + (t === "chaine+" || t === "arriere" ? -visibles : visibles), 0, p.lignes.length - 1);
        while (fixe(p.lignes[i]) && i < p.lignes.length - 1) i++;
        while (fixe(p.lignes[i])) i--;
        dessiner();
      } else if (t === "ok") choisir(i);
      else if (t === "retour" || t === "gauche" || t === "options") A.fermerCouche();
    },
  };
  dessiner();
};
A.fermerCouche = () => { const c = A.couche; A.couche = null; if (c) c.fermer(); };

let finAvis = null;
A.avis = (texte, icone, duree) => {
  let n = document.querySelector(".avis");
  if (!n) { n = document.createElement("div"); n.className = "avis"; n.setAttribute("role", "status"); couches.appendChild(n); }
  n.innerHTML = (icone || "") + "<span>" + esc(texte) + "</span>";
  clearTimeout(finAvis);
  finAvis = setTimeout(() => { if (n.parentNode) n.parentNode.removeChild(n); }, duree || 3500);
};
A.demanderQuitter = () => A.panneau({
  titre: "Quitter kontrolshop tv ?",
  lignes: [{ nom: "Rester", agir() {} }, { nom: "Quitter", agir: () => { A.lecteur.arreter(); quitter(); } }],
});

// --- Abonnement ---
A.sauver = () => { if (A.compte) stockage.garderPerso(A.compte.id, A.perso); };
// Après tout changement aux favoris, aux chaînes masquées ou au classement
let listesPretes = {};
A.sauverListes = () => { listesPretes = {}; A.sauver(); };
const creerSource = (c) => (c.demo ? creerDemo() : creerXtream(c, lireJson));
// Vérifie un nouvel abonnement avant de l'enregistrer
A.ajouterCompte = async (c) => {
  c.infos = await creerSource(c).connecter();
  stockage.garderCompte(c);
  await A.ouvrirCompte(c);
};
function poserListes(l) {
  A.chaines = l.chaines;
  A.categories = l.categories;
  A.parId = {};
  l.chaines.forEach((c) => { A.parId[c.id] = c; });
  listesPretes = {};
}
A.ouvrirCompte = async (c) => {
  A.lecteur.arreter();
  A.lecteur.dernier = null;
  A.oublierEcrans();
  A.compte = c;
  A.source = creerSource(c);
  A.perso = stockage.perso(c.id);
  A.ordres = stockage.ordres(c.id);
  listesPretes = {};
  A.suivi = creerSuivi(A, () => { if (A.ecran && A.ecran.suiviRecu) A.ecran.suiviRecu(); });
  A.rayons = { film: creerRayon(A, "film"), serie: creerRayon(A, "serie") };
  A.guide = creerGuide(A.source, (id) => { if (A.ecran && A.ecran.guideRecu) A.ecran.guideRecu(id); });
  stockage.choisirCompte(c.id);
  const garde = c.demo ? null : await cache.lire(c.id);
  if (garde && garde.chaines.length) {
    poserListes(garde);
    A.aller("guide", { depart: true });
    // Mise à jour derrière : les chaînes, puis l'état de l'abonnement
    A.actualiser().catch(() => {});
  } else {
    await A.actualiser();
    A.aller("guide", { depart: true });
  }
};
A.actualiser = async () => {
  const c = A.compte, s = A.source;
  const categories = await s.categories("direct");
  const chaines = await s.chaines();
  if (A.compte !== c) return;
  poserListes({ categories, chaines });
  if (!c.demo) {
    cache.garder(c.id, { categories, chaines });
    try { c.infos = await s.connecter(); stockage.garderCompte(c); } catch (e) { if (A.compte === c && (e.code === "expire" || e.code === "refuse" || e.code === "inactif")) A.avis(e.message); }
  }
  if (A.compte === c && A.ecran && A.ecran.listesRecues) A.ecran.listesRecues();
};

// --- Chaînes ---
A.categoriesTriees = () => classer(A.categories, "perso", A.ordres["cats:direct"]);
A.categoriesVues = () => A.categoriesTriees().filter((c) => A.perso.masquees.indexOf(c.id) < 0);
A.estCachee = (ch) => A.perso.cachees.indexOf(ch.id) >= 0;
A.triDe = (cat) => A.perso.tris[cat] || (cat === "favoris" ? "perso" : A.perso.tri);
// Les chaînes d'une catégorie, classées, sans les masquées (avec : tout = true).
// La liste rendue est gardée : ne pas la modifier.
A.chainesDe = (cat, tout) => {
  if (!tout && listesPretes[cat]) return listesPretes[cat];
  const p = A.perso, m = p.masquees, cachees = {};
  p.cachees.forEach((id) => { cachees[id] = true; });
  let l = cat === "favoris" ? p.favoris.map((id) => A.parId[id]).filter(Boolean)
    : A.chaines.filter((c) => (cat === "toutes" ? m.indexOf(c.cat) < 0 : c.cat === cat));
  if (!tout) l = l.filter((c) => !cachees[c.id]);
  l = classer(l, A.triDe(cat), cat === "favoris" ? null : A.ordres[cat]);
  if (!tout) listesPretes[cat] = l;
  return l;
};
A.trier = (cat, tri) => { A.perso.tris[cat] = tri; A.sauverListes(); };
A.sauverOrdre = (cle, ids) => { if (ids) A.ordres[cle] = ids; else delete A.ordres[cle]; stockage.garderOrdres(A.compte.id, A.ordres); };
// Nouvel ordre des catégories (genre : direct, film ou serie) ; sans liste, celui du fournisseur
A.ordonnerCategories = (genre, vues) => {
  const l = genre === "direct" ? A.categoriesTriees() : A.rayons[genre].triees();
  A.sauverOrdre("cats:" + genre, vues && reporter(l.map((c) => c.id), vues.map((c) => c.id)));
};
// Nouvel ordre d'une catégorie, en identifiants
A.garderOrdre = (cat, ids) => {
  if (cat === "favoris") A.perso.favoris = ids.concat(A.perso.favoris.filter((id) => ids.indexOf(id) < 0));
  else A.sauverOrdre(cat, ids);
  A.trier(cat, "perso");
};
A.cacher = (ch, oui) => {
  const l = A.perso.cachees, i = l.indexOf(ch.id);
  if (oui && i < 0) l.push(ch.id); else if (!oui && i >= 0) l.splice(i, 1);
  A.sauverListes();
};
A.nomCategorie = (id) => (id === "favoris" ? "Favoris" : id === "toutes" ? "Toutes les chaînes" : (A.categories.filter((c) => c.id === id)[0] || {}).nom || "");
A.emissions = (id) => {
  const l = A.guide.lire(id), d = A.reglages.decalageGuide * 3600;
  return l && d ? l.map((p) => Object.assign({}, p, { d: p.d + d, f: p.f + d, vrai: p })) : l;
};
const urls = (f) => formatsAEssayer(A.reglages.format, A.compte.infos && A.compte.infos.formats, PLATEFORME).map(f);
A.jouerChaine = (ch, cat) => {
  const m = A.lecteur.media;
  if (m && m.direct && m.chaine.id === ch.id && A.lecteur.etat !== "erreur") { if (cat) A.catLecture = cat; return; }
  if (A.perso.derniere && A.perso.derniere.id !== ch.id) A.perso.precedente = A.perso.derniere;
  A.catLecture = cat || A.catLecture || "toutes";
  A.perso.derniere = { id: ch.id, cat: A.catLecture };
  A.sauver();
  A.lecteur.jouer({ direct: true, chaine: ch, urls: urls((f) => A.source.urlDirect(ch, f)) });
};
// differe : en regardant la chaîne, on a reculé ou fait pause ; la suite s'enchaîne
A.jouerReprise = (ch, p, position, differe) => {
  const v = p.vrai || p;
  A.lecteur.jouer({
    reprise: true, differe: !!differe, position: position || 0, chaine: ch, emission: p, duree: v.f - v.d,
    depuis: (minute) => urls((f) => A.source.urlReprise(ch, { d: v.d + minute * 60, f: v.f }, f)),
    limite: () => Math.min(p.f, maintenant()) - p.d,
  });
};
// Heure de ce qu'on voit en ce moment, en direct comme en différé
A.instant = () => {
  const L = A.lecteur, m = L.media;
  return m.direct ? (L.etat === "pause" ? L.pauseLe : maintenant()) - L.retard : m.emission.d + L.pos;
};
// L'émission d'une chaîne à une heure donnée ; sans horaire, une demi-heure à son nom
A.emissionDe = (ch, t) => {
  const p = emissionA(A.emissions(ch.id), t), d = Math.floor(t / 1800) * 1800, dec = A.reglages.decalageGuide * 3600;
  return p || { d, f: d + 1800, titre: ch.nom, texte: "", sansHoraire: true, vrai: { d: d - dec, f: d + 1800 - dec } };
};
// Reculer dans le direct : le rattrapage du fournisseur, qui a une ou deux minutes de retard
A.PRES = 90;
A.cibleTele = (ch, t) => { const n = maintenant(), c = Math.max(t, n - ch.reprise * 86400 + 120); return n - c < A.PRES ? n : c; };
A.allerA = (ch, t) => {
  const c = A.cibleTele(ch, t);
  if (maintenant() - c < A.PRES) return A.jouerChaine(ch);
  const p = A.emissionDe(ch, c), minutes = Math.floor((p.f - p.d) / 60);
  A.jouerReprise(ch, p, Math.max(0, Math.min(Math.round((c - p.d) / 60), minutes - 1)) * 60, true);
};
A.jouerVideo = (v, position, parent) => A.lecteur.jouer({ video: v, parent, position, duree: v.duree, urls: [A.source.urlVideo(v)] });
A.cleVideo = (v) => v.type + v.id;
A.favori = (ch) => {
  const f = A.perso.favoris, i = f.indexOf(ch.id);
  if (i >= 0) f.splice(i, 1); else f.push(ch.id);
  A.sauverListes();
  A.avis(i >= 0 ? ch.nom + " retirée des favoris" : ch.nom + " ajoutée aux favoris", i >= 0 ? IC.etoileVide : IC.etoile);
};

// Numéro composé à la télécommande
let numero = "", finNumero = null;
function composer(c) {
  if (!A.ecran.numero) return;
  numero = (numero + c).slice(-5);
  let n = document.querySelector(".numero");
  if (!n) { n = document.createElement("div"); n.className = "numero"; couches.appendChild(n); }
  const trouver = () => A.chaines.filter((x) => x.num === Number(numero) && !A.estCachee(x))[0];
  const ch = trouver();
  n.innerHTML = "<b>" + numero + "</b><span>" + esc(ch ? ch.nom : "") + "</span>";
  clearTimeout(finNumero);
  finNumero = setTimeout(() => {
    const voulu = trouver();
    numero = "";
    if (n.parentNode) n.parentNode.removeChild(n);
    if (voulu && A.ecran.numero) A.ecran.numero(voulu); else if (!voulu) A.avis("Aucune chaîne à ce numéro");
  }, 1600);
}

// Rappels : « Le match commence sur Sport Boréal »
A.rappel = (ch, p) => {
  const l = A.perso.rappels, i = l.map((r) => r.id + r.d).indexOf(ch.id + p.d);
  if (i >= 0) l.splice(i, 1); else l.push({ id: ch.id, d: p.d, titre: p.titre });
  A.sauver();
  A.avis(i >= 0 ? "Rappel retiré" : "Rappel noté pour " + heure(p.d), IC.cloche);
};
A.aRappel = (ch, p) => A.perso.rappels.some((r) => r.id === ch.id && r.d === p.d);
function verifierRappels() {
  if (!A.perso || A.couche) return;
  const t = maintenant();
  const dus = A.perso.rappels.filter((r) => r.d - 60 <= t);
  if (!dus.length) return;
  A.perso.rappels = A.perso.rappels.filter((r) => dus.indexOf(r) < 0);
  A.sauver();
  const r = dus.filter((x) => x.d > t - 900 && A.parId[x.id])[0];
  if (!r) return;
  A.panneau({
    titre: r.titre, sousTitre: (r.d > t ? "Commence dans un instant sur " : "Commencé à " + heure(r.d) + " sur ") + A.parId[r.id].nom,
    lignes: [{ nom: "Regarder", icone: IC.lecture, agir() { A.jouerChaine(A.parId[r.id], "toutes"); A.aller("lecture"); } }, { nom: "Plus tard", agir() {} }],
  });
}

// Retour tenu, de n'importe où : ce qui joue, ou jouait en dernier, en plein écran
A.pleinEcran = () => {
  const m = A.lecteur.media || A.lecteur.dernier;
  if (!m) return;
  A.fermerCouche();
  if (A.nom === "lecture") return A.ecran.degager();
  if (!A.lecteur.media) {
    const p = m.video && (A.perso.positions[A.cleVideo(m.video)] || {}), d = A.perso.derniere;
    if (m.video && !(p.vu && !p.s)) A.jouerVideo(m.video, p.s || 0, m.parent);
    else if (m.chaine) A.jouerChaine(m.chaine);
    else if (d && A.parId[d.id]) A.jouerChaine(A.parId[d.id], d.cat); // film fini : la dernière chaîne
    else return;
  }
  A.aller("lecture");
};

// --- Télécommande, souris et toucher ---
function touche(t, e, c) {
  if (t === "plein") return A.pleinEcran();
  if (A.couche) { if (t !== "chiffre" && t !== "lettre") A.couche.touche(t); return; }
  if (A.dansMenu) {
    if (t === "haut" || t === "bas") { A.iMenu = borner(A.iMenu + (t === "haut" ? -1 : 1), 0, MENU.length - 1); dessinerMenu(); }
    else if (t === "ok" && MENU[A.iMenu][0] !== A.nom) A.aller(MENU[A.iMenu][0]);
    else if (t === "ok" || t === "droite") quitterMenu();
    else if (t === "retour") A.demanderQuitter();
    return;
  }
  if (A.ecran.touche(t, c)) return;
  if (t === "chiffre") return composer(c);
  if (AVEC_MENU.indexOf(A.nom) >= 0) {
    if (t === "gauche" || t === "retour") A.entrerMenu();
    else if (t === "guide" && A.nom !== "guide") A.aller("guide");
  }
}
A.touche = touche;
document.addEventListener("click", (e) => {
  let n = e.target;
  while (n && n !== document && !(n.getAttribute && n.getAttribute("data-a"))) n = n.parentNode;
  if (!scene.contains(e.target)) return;
  const a = n && n !== document ? n.getAttribute("data-a") : null;
  if (A.couche) { if (a && a.indexOf("couche:") === 0) A.couche.clic(a.slice(7)); else A.fermerCouche(); return; }
  if (a && a.indexOf("menu:") === 0) { const m = MENU[Number(a.slice(5))][0]; if (m === A.nom) { if (A.dansMenu) quitterMenu(); } else A.aller(m); return; }
  if (A.dansMenu) return quitterMenu();
  if (A.ecran.clic) A.ecran.clic(a, e);
});
// Roulette et télécommande Magic de LG
let roule = 0;
document.addEventListener("wheel", (e) => { const t = Date.now(); if (t - roule < 70 || !scene.contains(e.target)) return; roule = t; touche(e.deltaY > 0 ? "bas" : "haut"); });
// Logo ou affiche introuvable : les initiales ou le titre, dessous, prennent la place
document.addEventListener("error", (e) => { if (e.target.tagName === "IMG") e.target.style.display = "none"; }, true);

// Tout se mesure en rem : 120 rem de large, peu importe la télé
const mesurer = () => { document.documentElement.style.fontSize = scene.clientWidth / 120 + "px"; };
window.addEventListener("resize", mesurer);
// L'appli passe derrière (touche Accueil) : on libère la connexion du fournisseur
let reprendre = null;
document.addEventListener("visibilitychange", () => {
  const m = A.lecteur.media;
  if (document.hidden) { if (m) { reprendre = Object.assign({}, m, { position: A.lecteur.pos, attend: m.direct && m.chaine.reprise && A.lecteur.etat === "pause" ? A.instant() : 0 }); if (A.ecran.garderPosition) A.ecran.garderPosition(); A.lecteur.arreter(); } }
  else if (reprendre) { const r = reprendre; reprendre = null; if (r.attend) A.allerA(r.chaine, r.attend - 30); else A.lecteur.jouer(r); } // télé endormie pendant une pause : on reprend là
});
setInterval(() => { if (A.ecran && A.ecran.minute) A.ecran.minute(); verifierRappels(); if (A.perso) A.suivi.minute(); A.maj.minute(); }, 20000);

mesurer();
preparerPlateforme();
ecouterTouches(touche);
window.KT_APPLI = A;
(async () => {
  // Page d'essai (essai.html) : la démonstration, rien d'autre
  if (window.KT_DEMO) return A.ajouterCompte({ id: "demo", demo: true, nom: "Démonstration", serveur: "" });
  const comptes = stockage.comptes(), actif = stockage.compteActif();
  const c = comptes.filter((x) => x.id === actif)[0] || comptes[0];
  if (!c) return A.aller("connexion");
  $("ecran").innerHTML = '<div class="attente">' + MARQUE + "<p>Ouverture de " + esc(c.nom) + "…</p></div>";
  try { await A.ouvrirCompte(c); } catch (e) { A.aller("connexion", { compte: c, erreur: e.message }); }
})();
