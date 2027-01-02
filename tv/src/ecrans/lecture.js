// Plein écran : la vidéo seule, la barre d'infos en bas au besoin, et la
// liste des chaînes à gauche.
import { esc, heure, duree, chrono, qualite, maintenant, borner, fenetre, accorder } from "../outils.js";
import { emissionA, suivante, avancement } from "../guide.js";
import { IC } from "../icones.js";
import { logo, numero, enLecture, ouvrirReprises } from "./commun.js";

const IMAGES = [["ajuste", "Image d’origine"], ["zoom", "Agrandie (coupe les bords)"], ["etire", "Étirée à l’écran"]];
const LIGNES = 11;

export function ecranLecture(A, racine) {
  const L = A.lecteur;
  let barre = false, iBtn = -1, cacher = null, liste = false, iCh = 0, debCh = 0, chaines = [];
  let saut = 0, finSaut = null, garde = 0, pret = false;
  const q = (s) => racine.querySelector(s);

  function boutons() {
    const m = L.media, b = [];
    if (!m.direct) b.push({ nom: L.etat === "pause" ? "Lecture" : "Pause", icone: L.etat === "pause" ? IC.lecture : IC.pause, agir: () => L.basculer() });
    if (m.direct) {
      const p = emissionA(A.emissions(m.chaine.id), maintenant());
      if (p && m.chaine.reprise) b.push({ nom: "Depuis le début", icone: IC.debut, agir() { A.jouerReprise(m.chaine, p); montrer(); } });
      if (m.chaine.reprise) b.push({ nom: "Revoir", icone: IC.revoir, agir: () => ouvrirReprises(A, m.chaine) });
      const f = A.perso.favoris.indexOf(m.chaine.id) >= 0;
      b.push({ nom: f ? "Favorite" : "Favoris", icone: f ? IC.etoile : IC.etoileVide, agir() { A.favori(m.chaine); dessiner(); } });
    } else if (m.reprise) b.push({ nom: "Revenir au direct", icone: IC.lecture, agir() { A.jouerChaine(m.chaine); montrer(); } });
    else if (suivantEpisode()) b.push({ nom: "Épisode suivant", icone: IC.debut, agir: () => passerAuSuivant() });
    const p = L.pistes();
    if (p.audio.length > 1) b.push({ nom: "Langue", icone: IC.audio, agir: () => choisirPiste("audio", "Langue", p.audio) });
    if (p.texte.length) b.push({ nom: "Sous-titres", icone: IC.texte, agir: () => choisirPiste("texte", "Sous-titres", [{ id: -1, nom: "Aucun", active: !p.texte.some((x) => x.active) }].concat(p.texte)) });
    b.push({ nom: "Image", icone: IC.image, agir: () => A.panneau({ titre: "Format de l’image", choisi: IMAGES.map((x) => x[0]).indexOf(L.mode), lignes: IMAGES.map((x) => ({ nom: x[1], coche: x[0] === L.mode, agir: () => L.image(x[0]) })) }) });
    return b;
  }
  const choisirPiste = (genre, titre, l) => A.panneau({ titre, choisi: Math.max(0, l.map((x) => x.active).indexOf(true)), lignes: l.map((x) => ({ nom: x.nom, coche: x.active, agir: () => L.piste(genre, x.id) })) });
  function suivantEpisode() {
    const m = L.media, s = m.parent && m.parent.saisons;
    if (!s) return null;
    const tous = [].concat.apply([], s.map((x) => x.episodes));
    return tous[tous.map((e) => e.id).indexOf(m.video.id) + 1] || null;
  }
  function passerAuSuivant() { const m = L.media, e = suivantEpisode(); garderPosition(true); A.jouerVideo(e, 0, m.parent); montrer(); }

  function dessinerEtat() {
    const n = q(".l-etat");
    n.innerHTML = L.etat === "erreur" ? '<div class="l-erreur"><h2>' + esc(L.erreur) + "</h2><p>OK pour réessayer" + (L.media && L.media.direct ? " · Haut ou bas pour changer de chaîne" : " · Retour pour sortir") + "</p></div>"
      : L.etat === "chargement" ? '<div class="cadran"></div>' : L.etat === "pause" && !barre ? '<div class="l-pause">' + IC.pause + "</div>" : "";
  }
  function dessinerBarre() {
    const n = q(".l-barre"), m = L.media;
    n.className = "l-barre" + (barre && m ? " ouverte" : "");
    // L'heure en haut à droite, le temps que la barre est à l'écran
    q(".l-horloge").innerHTML = barre && m ? "<span>" + heure(maintenant()) + "</span>" : "";
    if (!barre || !m) return;
    let tete, sous, jauge, gauche, droite;
    const t = maintenant();
    if (m.direct) {
      const l = A.emissions(m.chaine.id), p = emissionA(l, t), s = suivante(l, t);
      tete = p ? p.titre : m.chaine.nom;
      sous = '<b class="direct">En direct</b>' + (s ? "Ensuite à " + heure(s.d) + " : " + esc(s.titre) : "");
      jauge = avancement(p, t); gauche = p ? heure(p.d) : ""; droite = p ? heure(p.f) : "";
    } else {
      const pos = saut ? L.cible(L.pos + saut) : L.pos;
      tete = m.reprise ? m.emission.titre : m.parent ? m.parent.nom : m.video.nom;
      sous = m.reprise ? "Reprise · " + heure(m.emission.d) : m.parent ? "Saison " + m.video.saison + ", épisode " + m.video.num + " · " + esc(m.video.nom) : m.video.duree ? duree(m.video.duree) : "";
      jauge = L.duree ? pos / L.duree : 0; gauche = chrono(pos); droite = L.duree ? "-" + chrono(L.duree - pos) : "";
    }
    const v = L.info && L.info.h ? L.info : null;
    n.innerHTML = '<div class="l-tete">' + (m.chaine ? logo(m.chaine) : "") + "<div><h1>" + esc(tete) + "</h1><p>" + (m.chaine ? '<span class="l-nom">' + m.chaine.num + " " + esc(m.chaine.nom) + "</span>" : "") + sous + '</p></div><div class="l-image">' + (v ? v.l + " × " + v.h + "<small>" + qualite(v.l, v.h) + (v.ips ? " · " + Math.round(v.ips) + " images/s" : "") + "</small>" : "") + "</div></div>"
      + '<div class="l-jauge"><span>' + gauche + '</span><div class="jauge' + (m.direct ? "" : " video" + (iBtn < 0 ? " vise" : "")) + '"' + (m.direct ? "" : ' data-a="jauge"') + '><i style="width:' + borner(jauge, 0, 1) * 100 + '%">' + (saut ? "<b>" + gauche + "</b>" : "") + '</i></div><span>' + droite + "</span></div>"
      + '<div class="l-boutons">' + boutons().map((b, i) => '<div class="bouton' + (i === iBtn ? " vise" : "") + '" data-a="btn:' + i + '">' + b.icone + "<span>" + b.nom + "</span></div>").join("") + "</div>";
  }
  function dessinerListe() {
    const n = q(".l-liste");
    n.className = "l-liste" + (liste ? " ouverte" : "");
    if (!liste) return;
    debCh = fenetre(iCh, LIGNES, chaines.length, debCh);
    const t = maintenant(), vues = chaines.slice(debCh, debCh + LIGNES);
    n.firstChild.textContent = A.nomCategorie(A.catLecture);
    accorder(n.lastChild, vues.map((c, k) => {
      const p = emissionA(A.emissions(c.id), t);
      return { cle: c.id, data: "aller:" + (debCh + k), classe: "l-ch" + (debCh + k === iCh ? " vise" : "") + (enLecture(A, c) ? " joue" : ""), html: numero(c, enLecture(A, c)) + logo(c) + "<span><b>" + esc(c.nom) + "</b><small>" + esc(p ? p.titre : "") + '</small><span class="jauge"><i style="width:' + avancement(p, t) * 100 + '%"></i></span></span>' };
    }));
    A.guide.demander(vues);
  }
  function dessiner() { if (!pret) return; if (L.media) dessinerBarre(); dessinerEtat(); dessinerListe(); }
  function montrer(ms) {
    barre = true;
    clearTimeout(cacher);
    cacher = setTimeout(() => { if (L.etat === "pause" || A.couche) return montrer(); barre = false; iBtn = -1; dessiner(); }, ms || 6000);
    if (L.media && L.media.chaine) A.guide.demander([L.media.chaine]);
    dessiner();
  }
  function zapper(pas) {
    const l = A.chainesDe(A.catLecture || "toutes");
    const i = l.map((c) => c.id).indexOf(L.media.chaine.id);
    if (!l.length) return;
    iBtn = -1;
    A.jouerChaine(l[(i + pas + l.length) % l.length]);
    montrer(4500);
  }
  // Avance et recul : les appuis s'additionnent, puis la vidéo saute une seule fois
  function sauter(sens, vite) {
    const loin = Math.abs(saut);
    // À la minute près dans une reprise ; de plus en plus loin quand on insiste
    saut += sens * (loin >= 600 || (vite && L.media.reprise) ? 300 : vite || L.media.reprise || loin > 90 ? 60 : sens < 0 ? 10 : 30);
    clearTimeout(finSaut);
    finSaut = setTimeout(() => { const v = L.pos + saut; saut = 0; L.chercher(v); dessiner(); }, L.media.reprise ? 900 : 450);
    montrer();
  }
  function garderPosition(fini) {
    const m = L.media;
    if (!m || !m.video) return;
    const c = A.cleVideo(m.video), pos = A.perso.positions, avant = pos[c];
    if (fini || (L.duree && L.pos > L.duree * 0.95)) pos[c] = { vu: true, le: maintenant() };
    else if (L.pos > 30) pos[c] = { s: Math.floor(L.pos), d: Math.floor(L.duree), le: maintenant() };
    // Revoir un épisode ne le remet pas parmi ceux à voir
    if (avant && avant.vu) pos[c].vu = true;
    if (m.parent && pos[c] !== avant) A.suivi.regarde(m.parent);
    A.sauver();
  }
  function sortir() {
    const m = L.media;
    garderPosition();
    if (m && m.video) { L.arreter(); return A.aller(A.avantLecture === "recherche" ? "recherche" : m.video.type === "film" ? "films" : "series", { revenir: m.parent || m.video, video: m.video }); }
    if (m && m.reprise) A.jouerChaine(m.chaine);
    A.aller("guide");
  }

  return {
    dessiner, garderPosition,
    ouvrir() {
      A.avantLecture = A.avant;
      liste = false; iBtn = -1; saut = 0;
      racine.innerHTML = '<div class="l-etat"></div><div class="l-liste"><h2></h2><div></div></div><div class="l-barre"></div><div class="l-horloge"></div>';
      pret = true;
      L.cadre(0, 0, 1, 1);
      montrer(4500);
    },
    degager() { liste = barre = false; iBtn = -1; dessiner(); },
    fermer() { pret = false; clearTimeout(cacher); clearTimeout(finSaut); },
    numero(ch) { A.jouerChaine(ch, "toutes"); montrer(); },
    guideRecu: dessiner,
    minute: dessiner,
    lecteurChange(type) {
      if (!pret || !L.media) return;
      if (type === "temps") { if (L.media.video && maintenant() - garde > 15) { garde = maintenant(); garderPosition(); } if (barre && !L.media.direct) dessinerBarre(); return; }
      if (type === "etat" && L.etat === "fin") {
        if (L.media.video && suivantEpisode()) return passerAuSuivant();
        if (L.media.video) garderPosition(true);
        return sortir();
      }
      dessiner();
    },
    touche(t) {
      const m = L.media;
      if (!m) { A.aller("guide"); return true; }
      if (liste) {
        if (t === "haut" || t === "bas") { iCh = borner(iCh + (t === "haut" ? -1 : 1), 0, chaines.length - 1); dessinerListe(); }
        else if (t === "chaine+" || t === "chaine-") { iCh = borner(iCh + (t === "chaine+" ? -LIGNES : LIGNES), 0, chaines.length - 1); dessinerListe(); }
        else if (t === "ok") { liste = false; A.jouerChaine(chaines[iCh]); montrer(4500); }
        else if (t === "gauche") A.aller("guide");
        else if (t === "retour" || t === "droite") { liste = false; dessiner(); }
        return t !== "chiffre";
      }
      if (t === "chiffre") return !m.direct;
      if (t === "guide") { garderPosition(); A.aller("guide"); return true; }
      if (t === "chaine+" && m.chaine) zapper(1);
      else if (t === "chaine-" && m.chaine) zapper(-1);
      else if (L.etat === "erreur" && t === "ok") L.relancer();
      else if (iBtn >= 0 && barre && t !== "arret") {
        const b = boutons();
        if (t === "gauche" || t === "droite") { iBtn = borner(iBtn + (t === "gauche" ? -1 : 1), 0, b.length - 1); montrer(); }
        else if (t === "ok") { const x = b[iBtn]; montrer(); if (x) x.agir(); }
        else if (t === "haut") { iBtn = -1; montrer(); }
        else if (t === "retour") { iBtn = -1; barre = false; dessiner(); }
      } else if (t === "retour" || t === "arret") { if (barre && t === "retour" && L.etat === "lecture" && m.direct) { barre = false; dessiner(); } else sortir(); }
      else if (t === "options" || t === "info") { iBtn = 0; montrer(8000); }
      else if (m.direct) {
        if (t === "haut") zapper(1);
        else if (t === "bas") { if (barre) { iBtn = 0; montrer(8000); } else zapper(-1); }
        else if (t === "ok") { iBtn = 0; montrer(8000); }
        else if (t === "gauche") { chaines = A.chainesDe(A.catLecture || "toutes"); iCh = Math.max(0, chaines.map((c) => c.id).indexOf(m.chaine.id)); debCh = Math.max(0, iCh - 4); liste = true; barre = false; dessiner(); }
        else if (t === "droite") { const p = A.perso.precedente; if (p && A.parId[p.id]) { A.jouerChaine(A.parId[p.id], p.cat); montrer(4500); } }
      } else {
        if (t === "ok" || t === "lecture") { L.basculer(); montrer(); }
        else if (t === "gauche") sauter(-1);
        else if (t === "droite") sauter(1);
        else if (t === "arriere") sauter(-1, true);
        else if (t === "avance") sauter(1, true);
        else if (t === "haut") montrer(8000); // sur la barre : gauche et droite y avancent
        else if (t === "bas") { iBtn = 0; montrer(8000); }
      }
      return true;
    },
    clic(a, e) {
      if (!a) { if (liste) { liste = false; return dessiner(); } if (L.etat === "erreur") return L.relancer(); if (barre) { barre = false; iBtn = -1; return dessiner(); } return montrer(); }
      const m = a.split(":");
      if (m[0] === "btn") { const b = boutons()[Number(m[1])]; montrer(); if (b) b.agir(); }
      else if (m[0] === "aller") { iCh = Number(m[1]); liste = false; A.jouerChaine(chaines[iCh]); montrer(4500); }
      else if (m[0] === "jauge" && e && L.duree) { const r = q(".l-jauge .jauge").getBoundingClientRect(); L.chercher(L.duree * borner((e.clientX - r.left) / r.width, 0, 1)); montrer(); }
    },
  };
}
