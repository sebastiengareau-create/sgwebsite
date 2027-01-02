// Recherche : un clavier à l'écran, et les résultats qui suivent chaque lettre
import { esc, borner, chercher, maintenant, accorder, fenetre } from "../outils.js";
import { emissionA } from "../guide.js";
import { logo, affiche } from "./commun.js";

const TOUCHES = "abcdefghijklmnopqrstuvwxyz0123456789".split("").concat(["espace", "effacer", "vider"]);
const COLS = 6;

export function ecranRecherche(A, racine) {
  let texte = "", k = 0, zone = "clavier", i = 0, deb = 0, res = [], films = null, series = null, pret = false;
  const q = (s) => racine.querySelector(s);
  const rang = (n) => (n < 36 ? Math.floor(n / COLS) : 6);

  // Toute la liste des films et des séries n'est demandée qu'ici, une fois
  function charger() {
    if (films) return;
    films = []; series = [];
    A.source.films().then((l) => { films = l; trouver(); }, () => { films = null; });
    A.source.series().then((l) => { series = l; trouver(); }, () => {});
  }
  function trouver() {
    const m = A.perso.masquees;
    res = [];
    const ajouter = (titre, l, genre) => { if (l.length) { res.push({ section: titre }); l.forEach((x) => res.push({ genre, x })); } };
    ajouter("Chaînes", chercher(A.chaines.filter((c) => m.indexOf(c.cat) < 0 && !A.estCachee(c)), texte, 20), "chaine");
    ajouter("Films", chercher(films || [], texte, 20), "video");
    ajouter("Séries", chercher(series || [], texte, 20), "video");
    i = res.length ? 1 : 0; deb = 0;
    if (!res.length && zone === "res") zone = "clavier";
    dessiner();
  }
  function dessiner() {
    if (!pret) return;
    const actif = !A.dansMenu, t = maintenant();
    q(".r-champ").innerHTML = texte ? esc(texte) + "<i></i>" : "<i></i><span>Chaîne, film ou série</span>";
    const l = racine.querySelectorAll(".r-t");
    for (let n = 0; n < l.length; n++) l[n].classList.toggle("vise", actif && zone === "clavier" && n === k);
    deb = fenetre(i, 10, res.length, deb);
    if (deb === 1) deb = 0;
    accorder(q(".r-res"), res.slice(deb, deb + 11).map((r, n) => {
      if (r.section) return { cle: "s" + r.section, classe: "p-section", data: "", html: r.section };
      const x = r.x, ch = r.genre === "chaine", p = ch && emissionA(A.emissions(x.id), t);
      return { cle: r.genre + (x.type || "") + x.id, data: "res:" + (deb + n), classe: "l-ch" + (actif && zone === "res" && deb + n === i ? " vise" : ""), html: (ch ? '<span class="num">' + x.num + "</span>" + logo(x) : affiche(x)) + "<span><b>" + esc(x.nom) + "</b><small>" + esc(ch ? (p ? p.titre : A.nomCategorie(x.cat)) : x.type === "film" ? "Film" : "Série") + "</small></span>" };
    }));
    q(".r-vide").textContent = texte && !res.length ? "Rien trouvé pour « " + texte + " »." : "";
    A.guide.demander(res.slice(deb, deb + 11).filter((r) => r.genre === "chaine").map((r) => r.x));
  }
  function taper(c) { texte = c === "effacer" ? texte.slice(0, -1) : c === "vider" ? "" : texte + (c === "espace" ? " " : c); trouver(); }
  function ouvrir(r) {
    if (!r || r.section) return;
    if (r.genre === "chaine") { A.jouerChaine(r.x, A.categoriesVues().some((c) => c.id === r.x.cat) ? r.x.cat : "toutes"); return A.aller("lecture"); }
    A.aller(r.x.type === "film" ? "films" : "series", { fiche: r.x });
  }
  return {
    dessiner,
    ouvrir() {
      if (A.lecteur.media) A.lecteur.arreter();
      racine.innerHTML = '<div class="r-gauche"><div class="r-champ"></div><div class="r-clavier">' + TOUCHES.map((t, n) => '<div class="r-t' + (t.length > 1 ? " large" : "") + '" data-a="t:' + n + '">' + t + '</div>').join("") + '</div></div><div class="r-droite"><div class="r-res"></div><p class="r-vide"></p></div>';
      pret = true;
      charger();
      dessiner();
    },
    fermer() { pret = false; },
    guideRecu: () => dessiner(),
    touche(t, c) {
      if (t === "lettre" || t === "chiffre") { taper(c); return true; }
      if (t === "lecture") { taper("espace"); return true; }
      if (zone === "clavier") {
        const r = rang(k), col = r === 6 ? (k - 36) * 2 : k % COLS;
        if (t === "gauche") { if (!col) return false; k--; }
        else if (t === "droite") { if (r === 6 ? k === 38 : col === COLS - 1) { if (res.length) zone = "res"; } else k++; }
        else if (t === "haut") { if (r) k = (r - 1) * COLS + col; }
        else if (t === "bas") { if (r < 6) k = r === 5 ? 36 + Math.floor(col / 2) : k + COLS; }
        else if (t === "ok") { taper(TOUCHES[k]); return true; }
        else if (t === "retour") { if (!texte) return false; taper("effacer"); return true; }
        else return false;
      } else if (t === "haut" || t === "bas") {
        const pas = t === "haut" ? -1 : 1;
        let n = i + pas;
        if (res[n] && res[n].section) n += pas;
        if (res[n]) i = borner(n, 0, res.length - 1);
      } else if (t === "gauche" || t === "retour") zone = "clavier";
      else if (t === "ok") { ouvrir(res[i]); return true; }
      dessiner();
      return true;
    },
    clic(a) {
      if (!a) return;
      const m = a.split(":"), n = Number(m[1]);
      if (m[0] === "t") { zone = "clavier"; k = n; taper(TOUCHES[n]); } else { zone = "res"; i = n; ouvrir(res[n]); }
    },
  };
}
