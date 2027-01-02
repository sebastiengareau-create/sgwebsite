// Télé en direct : la grille horaire, l'émission choisie en haut à gauche et
// la chaîne qui joue en haut à droite. Les catégories s'ouvrent à gauche.
import { esc, heure, jourRelatif, duree, maintenant, fenetre, accorder, borner, MIN, HEURE } from "../outils.js";
import { casesGrille, caseA, avancement } from "../guide.js";
import { IC } from "../icones.js";
import { TRIS, creerPorteur, reporter } from "../classement.js";
import { logo, optionsChaine, choisirTri, panneauMontrer, lignesCategorie, ouvrirReprises } from "./commun.js";

const LARGE = 2 * HEURE, REM = 94 / LARGE, LIGNES = 9, CATS = 13;
const demie = (t) => Math.floor(t / (30 * MIN)) * 30 * MIN;
// Coin de la vidéo, en fractions d'écran (42,667 × 24 rem sur 120 × 67,5)
const COIN = [1 - 42.667 / 120, 0, 42.667 / 120, 24 / 67.5];

export function ecranGuide(A, racine) {
  let zone = "grille", porte = null, avant = null, cats = [], iCat = 0, debCat = 0, cat = null;
  let chaines = [], iCh = 0, debCh = 0;
  let t0 = demie(maintenant()), curseur = 0; // curseur 0 : suit l'heure qu'il est
  let pret = false, attente = null;
  const q = (s) => racine.querySelector(s);
  const ici = () => curseur || maintenant();
  const cases = (ch) => casesGrille(A.emissions(ch.id), t0, t0 + LARGE);
  const choisie = () => { const ch = chaines[iCh]; if (!ch) return null; const c = cases(ch); return c[caseA(c, ici())]; };

  function chargerCats() {
    cats = [{ id: "favoris", nom: "Favoris" }, { id: "toutes", nom: "Toutes les chaînes" }].concat(A.categoriesVues());
    const nb = {}, cachees = {};
    A.perso.cachees.forEach((id) => { cachees[id] = true; });
    A.chaines.forEach((c) => { if (!cachees[c.id]) nb[c.cat] = (nb[c.cat] || 0) + 1; });
    cats.forEach((c) => { c.nb = c.id === "favoris" || c.id === "toutes" ? A.chainesDe(c.id).length : nb[c.id] || 0; });
    cats = cats.filter((c) => c.nb || c.id === "favoris");
  }
  function choisirCat(id, idChaine) {
    cat = id;
    iCat = Math.max(0, cats.map((c) => c.id).indexOf(id));
    chaines = A.chainesDe(id);
    iCh = Math.max(0, chaines.map((c) => c.id).indexOf(idChaine));
    debCh = 0;
  }
  // Chaîne masquée, favori retiré, autre classement : même chaîne si elle est encore là
  function recharger() {
    const id = chaines[iCh] && chaines[iCh].id, rang = iCh, vise = cats[iCat].id, deb = debCh;
    chargerCats();
    choisirCat(cats.some((c) => c.id === cat) ? cat : "toutes", id);
    if (chaines[iCh] && chaines[iCh].id !== id) { iCh = borner(rang, 0, chaines.length - 1); debCh = deb; }
    if (zone === "cats") iCat = Math.max(0, cats.map((c) => c.id).indexOf(vise));
    dessiner();
  }
  // Déplacer une chaîne (zone deplacer) ou une catégorie (zone ranger)
  const deplacerChaine = () => { avant = chaines; porte = creerPorteur(chaines, iCh, { page: LIGNES }); zone = "deplacer"; maintenantDirect(); dessiner(); };
  const deplacerCategorie = () => { avant = cats; porte = creerPorteur(cats, iCat, { page: CATS, min: cats.filter(horsRang).length }); zone = "ranger"; dessiner(); };
  const horsRang = (c) => c.id === "favoris" || c.id === "toutes";
  function toucherPorte(t) {
    const r = porte.touche(t), id = porte.liste[porte.i].id, chaine = zone === "deplacer";
    if (r !== "porte") zone = chaine ? "grille" : "cats";
    const l = r === "annule" ? avant : porte.liste, rang = r === "annule" ? avant.map((x) => x.id).indexOf(id) : porte.i;
    if (chaine) { chaines = l; iCh = rang; } else { cats = l; iCat = rang; }
    if (r === "depose") {
      if (chaine) A.garderOrdre(cat, reporter(A.chainesDe(cat, true).map((c) => c.id), chaines.map((c) => c.id)));
      else A.ordonnerCategories("direct", cats.filter((c) => !horsRang(c)));
      return recharger();
    }
    dessiner();
  }
  const options = () => optionsChaine(A, chaines[iCh], cat, deplacerChaine, recharger);
  const cacherChaines = (l, oui) => {
    const ids = {}; l.forEach((x) => { ids[x.id] = true; });
    A.perso.cachees = A.perso.cachees.filter((id) => !ids[id]).concat(oui ? l.map((x) => x.id) : []);
    A.sauverListes();
  };
  function optionsCategorie(c) {
    const l = [{ nom: "Classer les chaînes", detail: TRIS[A.triDe(c.id)], icone: IC.trier, agir: () => choisirTri(A, c.id, recharger) }];
    if (c.id !== "favoris") l.push({ nom: "Choisir les chaînes à montrer", icone: IC.coche, agir: () => panneauMontrer(A, { titre: c.nom, sous: "Coche les chaînes à montrer", liste: A.chainesDe(c.id, true), nom: (x) => x.num + " " + x.nom, estCache: A.estCachee, cacher: cacherChaines, fermer: recharger }, 0) });
    A.panneau({ titre: c.nom, lignes: horsRang(c) ? l : l.concat(lignesCategorie(A, c, A.perso, deplacerCategorie, recharger)) });
  }
  function demander() {
    clearTimeout(attente);
    // En défilant vite, on ne demande l'horaire que là où on s'arrête
    attente = setTimeout(() => { if (A.nom !== "guide") return; const v = chaines.slice(debCh, debCh + LIGNES + 3); if (chaines[iCh]) v.unshift(chaines[iCh]); A.guide.demander(v); }, 120);
  }

  function dessinerInfo() {
    const ch = chaines[iCh], n = q(".g-info");
    if (zone === "ranger") {
      n.innerHTML = '<div class="g-chaine">Déplacer la catégorie</div><h1>' + esc(cats[iCat].nom) + "</h1><p>Haut et bas pour la déplacer, gauche pour la mettre en premier.</p><p><b>OK la dépose. Retour annule.</b></p>";
      return;
    }
    if (zone === "cats") {
      const c = cats[iCat];
      n.innerHTML = '<div class="g-chaine">Catégories</div><h1>' + esc(c.nom) + "</h1><p class=\"g-quand\">" + c.nb + (c.nb > 1 ? " chaînes" : " chaîne") + "</p>"
        + (c.id === "favoris" && !c.nb ? "<p>Pour ajouter une chaîne, tiens OK sur son nom dans le guide.</p>" : "");
      return;
    }
    if (zone === "deplacer") {
      n.innerHTML = '<div class="g-chaine">' + logo(ch) + "<span>" + esc(ch.nom) + '</span></div><h1>Place ' + (iCh + 1) + " sur " + chaines.length + '</h1><p class="g-quand">Dans ' + esc(A.nomCategorie(cat)) + "</p>"
        + "<p>Haut et bas pour la déplacer, gauche pour la mettre en premier. Avance et recul sautent une page.</p><p><b>OK la dépose. Retour annule.</b></p>";
      return;
    }
    if (!ch) { n.innerHTML = "<h1>Aucune chaîne ici</h1><p>" + (cat === "favoris" ? "Tiens OK sur une chaîne pour l’ajouter à tes favoris." : "Choisis une autre catégorie.") + "</p>"; return; }
    const c = choisie(), p = c && c.p, t = maintenant();
    const direct = p && p.d <= t && p.f > t;
    n.innerHTML = '<div class="g-chaine">' + logo(ch) + "<span>" + esc(ch.nom) + "</span></div>"
      + "<h1>" + esc(p ? p.titre : A.emissions(ch.id) ? "Horaire non disponible" : "Chargement de l’horaire…") + "</h1>"
      + (p ? '<p class="g-quand">' + (direct ? '<b class="direct">En direct</b>' : "<b>" + jourRelatif(p.d) + "</b>") + heure(p.d) + " à " + heure(p.f) + " · " + duree(p.f - p.d)
        + (direct ? " · reste " + duree(p.f - t) : "") + (A.aRappel(ch, p) ? " · " + IC.cloche : "") + "</p>" : "")
      + (direct ? '<div class="jauge"><i style="width:' + avancement(p, t) * 100 + '%"></i></div>' : "")
      + (p && p.texte ? '<p class="g-texte">' + esc(p.texte) + "</p>" : "");
  }
  function dessinerGrille() {
    const t = maintenant(), actif = zone === "grille" && !A.dansMenu;
    debCh = fenetre(iCh, LIGNES, chaines.length, debCh);
    const vues = chaines.slice(debCh, debCh + LIGNES);
    const joue = A.lecteur.media && A.lecteur.media.direct ? A.lecteur.media.chaine.id : null;
    accorder(q(".g-chaines"), vues.map((ch, n) => ({
      cle: ch.id, data: "chaine:" + (debCh + n), style: "top:" + n * 4.5 + "rem", classe: "g-ch" + (debCh + n === iCh ? (zone === "deplacer" ? " porte" : " ligne") : "") + (joue === ch.id ? " joue" : ""),
      html: '<span class="num">' + ch.num + "</span>" + logo(ch) + '<span class="nom">' + esc(ch.nom) + "</span>" + (zone === "deplacer" && debCh + n === iCh ? IC.deplacer : "") + (A.perso.favoris.indexOf(ch.id) >= 0 ? IC.etoile : "") + (ch.reprise ? IC.revoir : ""),
    })));
    accorder(q(".g-rangs"), vues.map((ch, n) => {
      const rang = debCh + n, cs = cases(ch), vise = actif && rang === iCh ? caseA(cs, ici()) : -1, recu = A.emissions(ch.id);
      return {
        cle: ch.id, style: "top:" + n * 4.5 + "rem", classe: "g-rang",
        html: cs.map((c, k) => {
          const l = (c.f - c.d) * REM;
          const classe = "case" + (k === vise ? " vise" : "") + (!c.p ? " vide" : c.p.f <= t ? " passe" : c.p.d <= t ? " encours" : "");
          return '<div class="' + classe + '" data-a="case:' + rang + ":" + c.d + '" style="left:' + ((c.d - t0) * REM).toFixed(2) + "rem;width:" + (l - 0.2).toFixed(2) + 'rem">'
            + (l < 3 ? "" : "<span>" + (c.p ? (c.p.d < t0 ? "‹ " : "") + esc(c.p.titre) : recu ? (cs.length === 1 ? "Pas d’horaire pour cette chaîne" : "") : "…") + "</span>") + (c.p && A.aRappel(ch, c.p) ? IC.cloche : "") + "</div>";
        }).join(""),
      };
    }));
    let h = "";
    for (let x = t0; x < t0 + LARGE; x += 30 * MIN) h += '<span style="left:' + (x - t0) * REM + 'rem">' + heure(x) + "</span>";
    q(".g-heures").innerHTML = h;
    q(".g-jour").textContent = jourRelatif(ici());
    const trait = q(".g-trait"), pos = (t - t0) * REM;
    trait.style.display = pos >= 0 && pos <= 94 && chaines.length ? "block" : "none";
    trait.style.left = 26 + pos + "rem";
    trait.style.height = Math.min(LIGNES, vues.length) * 4.5 + "rem";
  }
  function dessinerCats() {
    const n = q(".g-cats");
    const ouvert = (zone === "cats" || zone === "ranger") && !A.dansMenu;
    n.className = "g-cats" + (ouvert ? " ouvert" : "");
    if (!ouvert) return;
    debCat = fenetre(iCat, CATS, cats.length, debCat);
    accorder(n, cats.slice(debCat, debCat + CATS).map((c, k) => ({
      cle: c.id, data: "cat:" + (debCat + k), classe: "rangee" + (debCat + k === iCat ? (zone === "ranger" ? " porte" : " vise") : "") + (c.id === cat ? " ici" : ""), html: "<span>" + esc(c.nom) + "</span><small>" + c.nb + "</small>",
    })));
  }
  function dessinerCoin() {
    const L = A.lecteur, n = q(".g-coin");
    n.innerHTML = !L.media ? "<p>Choisis une chaîne et appuie sur OK</p>" : L.etat === "erreur" ? "<p>" + esc(L.erreur) + "</p>" : L.etat === "chargement" ? '<div class="cadran"></div>' : "";
    n.className = "g-coin" + (L.media && L.etat !== "erreur" ? "" : " noir");
  }
  function dessiner() { if (!pret) return; dessinerInfo(); dessinerGrille(); dessinerCats(); dessinerCoin(); demander(); }

  const regarder = () => { const ch = chaines[iCh]; if (ch) { A.jouerChaine(ch, cat); A.aller("lecture"); } };
  function ok() {
    const ch = chaines[iCh], c = choisie(), t = maintenant();
    if (!ch) return;
    if (c && c.p && c.p.d > t) return optionsEmission(ch, c.p);
    if (c && c.p && c.p.f <= t) {
      if (!A.source.revoyable(ch, c.p.vrai || c.p, t)) return A.avis("Cette émission n’est plus offerte en reprise");
      A.jouerReprise(ch, c.p);
      return A.aller("lecture");
    }
    regarder();
  }
  const optionsEmission = (ch, p) => A.panneau({
    titre: p.titre, sousTitre: jourRelatif(p.d) + ", " + heure(p.d) + " à " + heure(p.f) + " · " + ch.nom,
    lignes: [
      { nom: A.aRappel(ch, p) ? "Retirer le rappel" : "Me le rappeler", icone: IC.cloche, agir() { A.rappel(ch, p); dessiner(); } },
      { nom: "Regarder " + ch.nom + " maintenant", icone: IC.lecture, agir: regarder },
    ],
  });
  function versDroite() {
    const c = choisie();
    if (!c) return;
    const l = A.emissions(chaines[iCh].id), fin = l && l.length ? l[l.length - 1].f : 0;
    if (c.f >= Math.max(fin, t0 + LARGE) && !(c.p && c.p.f > c.f)) return;
    const suite = c.p ? c.p.f : c.f;
    curseur = suite;
    if (suite >= t0 + LARGE - 30 * MIN) t0 = demie(suite);
    if (curseur <= maintenant()) curseur = 0;
  }
  function versGauche() {
    const c = choisie(), t = maintenant(), ch = chaines[iCh];
    if (!c || (c.d <= t && c.f > t)) return false; // sur le direct : les catégories
    const avant = (c.p ? c.p.d : c.d) - 1;
    if (avant < t && !(ch.reprise && avant > t - ch.reprise * 86400)) { if (c.d > t) { curseur = 0; t0 = demie(t); return true; } return false; }
    const e = (A.emissions(ch.id) || []).filter((p) => p.d <= avant && p.f > avant)[0];
    curseur = e ? e.d : avant - 29 * MIN;
    if (curseur < t0) t0 = demie(curseur);
    if (e && e.d <= t && e.f > t) { curseur = 0; t0 = demie(t); }
    return true;
  }
  const maintenantDirect = () => { curseur = 0; t0 = demie(maintenant()); };
  const entrerCat = () => { if (cats[iCat].id !== cat) choisirCat(cats[iCat].id); maintenantDirect(); zone = "grille"; };

  return {
    dessiner,
    ouvrir(p) {
      chargerCats();
      const d = A.perso.derniere;
      if (p.depart || !cat) {
        const ch = d && A.parId[d.id], c = ch && cats.some((x) => x.id === d.cat) ? d.cat : "toutes";
        choisirCat(A.reglages.demarrage === "favoris" && A.perso.favoris.length ? "favoris" : c, ch && ch.id);
      } else if (p.chaine) { choisirCat(cats.some((x) => x.id === p.chaine.cat) ? p.chaine.cat : "toutes", p.chaine.id); }
      else if (A.lecteur.media && A.lecteur.media.direct) choisirCat(cats.some((x) => x.id === A.catLecture) ? A.catLecture : "toutes", A.lecteur.media.chaine.id);
      else choisirCat(cats.some((x) => x.id === cat) ? cat : "toutes", chaines[iCh] && chaines[iCh].id);
      zone = "grille";
      maintenantDirect();
      racine.innerHTML = '<div class="g-haut"><div class="g-info"></div></div><div class="g-coin"></div><div class="g-bas"><div class="g-jour"></div><div class="g-heures"></div><div class="g-chaines"></div><div class="g-rangs"></div></div><div class="g-trait"></div><div class="g-cats"></div>';
      pret = true;
      A.lecteur.cadre(COIN[0], COIN[1], COIN[2], COIN[3]);
      const media = A.lecteur.media;
      if (media && !media.direct) A.lecteur.arreter();
      // La dernière chaîne joue dans le coin dès l'ouverture
      if (!A.lecteur.media && chaines[iCh]) A.jouerChaine(chaines[iCh], cat);
      dessiner();
      if (p.depart && A.reglages.demarrage === "chaine" && d && A.parId[d.id]) A.aller("lecture");
    },
    fermer() { pret = false; clearTimeout(attente); },
    listesRecues() { if (zone === "deplacer" || zone === "ranger") return; const id = chaines[iCh] && chaines[iCh].id; chargerCats(); choisirCat(cats.some((c) => c.id === cat) ? cat : "toutes", id); dessiner(); },
    guideRecu(id) { if (pret && chaines.slice(debCh, debCh + LIGNES).some((c) => c.id === id)) { dessinerInfo(); dessinerGrille(); } },
    lecteurChange(t) { if (pret && t === "etat") { dessinerCoin(); dessinerGrille(); } },
    minute() { if (!curseur) t0 = demie(maintenant()); dessiner(); },
    numero(ch) { chargerCats(); choisirCat("toutes", ch.id); if (chaines[iCh] !== ch) return; regarder(); },
    touche(t) {
      if (zone === "deplacer" || zone === "ranger") { toucherPorte(t); return true; }
      if (zone === "cats") {
        if (t === "haut" || t === "bas") iCat = borner(iCat + (t === "haut" ? -1 : 1), 0, cats.length - 1);
        else if (t === "chaine+" || t === "chaine-") iCat = borner(iCat + (t === "chaine+" ? -CATS : CATS), 0, cats.length - 1);
        else if (t === "ok" || t === "droite") entrerCat();
        else if (t === "options") { optionsCategorie(cats[iCat]); return true; }
        else if (t === "gauche" || t === "retour") return false;
        else return t !== "chiffre";
        dessiner();
        return true;
      }
      if (t === "haut") { if (iCh > 0) iCh--; }
      else if (t === "bas") { if (iCh < chaines.length - 1) iCh++; }
      else if (t === "chaine+") iCh = Math.max(0, iCh - LIGNES);
      else if (t === "chaine-") iCh = borner(iCh + LIGNES, 0, Math.max(0, chaines.length - 1));
      else if (t === "droite") versDroite();
      else if (t === "gauche") { if (!versGauche()) zone = "cats"; }
      else if (t === "avance") { curseur = t0 + 24 * HEURE; t0 = demie(curseur); }
      else if (t === "arriere") { curseur = Math.max(ici() - 24 * HEURE, maintenant() - 7 * 24 * HEURE); t0 = demie(curseur); }
      else if (t === "ok" || t === "lecture") { ok(); return true; }
      else if (t === "options" || t === "info") { if (chaines[iCh]) options(); return true; }
      else if (t === "retour") { if (curseur) maintenantDirect(); else zone = "cats"; }
      else if (t === "guide") maintenantDirect();
      else return t !== "chiffre";
      dessiner();
      return true;
    },
    clic(a) {
      if (zone === "deplacer" || zone === "ranger") { const x = a && a.split(":"); if (x && (x[0] === "cat") === (zone === "ranger")) porte.aller(Number(x[1])); return toucherPorte("ok"); }
      if (!a) { if (zone === "cats") { zone = "grille"; dessiner(); } else if (A.lecteur.media && A.lecteur.media.direct) A.aller("lecture"); return; }
      const m = a.split(":"), n = Number(m[1]);
      if (m[0] === "cat") { iCat = n; entrerCat(); return dessiner(); }
      const deja = zone === "grille" && n === iCh;
      zone = "grille";
      iCh = n;
      if (m[0] === "chaine") { maintenantDirect(); if (deja) return options(); return dessiner(); }
      const avant = deja && choisie();
      curseur = Number(m[2]);
      const c = choisie(), t = maintenant();
      if (c.d <= t && c.f > t) curseur = 0;
      if (avant && avant.d === c.d) return ok();
      dessiner();
    },
    reprises: () => ouvrirReprises(A, chaines[iCh]),
  };
}
