// Ce qui joue en ce moment, avec les reprises automatiques : un flux qui
// tombe est relancé, et l'autre format (TS ou HLS) essayé avant d'abandonner.
import { creerMoteurs } from "./moteurs.js";
import { PLATEFORME, garderEveille } from "./plateforme.js";

const ATTENTES = [500, 1500, 3000, 6000];
const BLOQUE = 20000;

// Formats à essayer, dans l'ordre. ExoPlayer et AVPlay lisent le TS, qui
// démarre plus vite ; les autres ont besoin du HLS.
export function formatsAEssayer(reglage, offerts, plateforme) {
  const ordre = reglage === "ts" ? ["ts", "m3u8"] : reglage === "m3u8" ? ["m3u8", "ts"]
    : plateforme === "android" || plateforme === "samsung" ? ["ts", "m3u8"] : ["m3u8", "ts"];
  const permis = ordre.filter((f) => !offerts || !offerts.length || offerts.indexOf(f) >= 0);
  return permis.length ? permis : ordre;
}

export function creerLecteur(change) {
  const choisir = creerMoteurs(signal);
  let moteur = null, essais = 0, attente = null, garde = null, rect = [0, 0, 1, 1];
  const L = { media: null, dernier: null, etat: "arret", pos: 0, duree: 0, erreur: null, info: null, mode: "ajuste" };

  function signal(type, d) {
    if (!L.media) return;
    if (type === "erreur") return echec(d || {});
    if (type === "etat") {
      if (d === "fin" && L.media.direct) return echec({});
      L.etat = d;
      surveiller();
    } else if (type === "temps") {
      L.pos = d.pos; L.duree = d.duree || L.media.duree || 0;
      if (essais && L.etat === "lecture" && Date.now() - L.depart > 15000) essais = 0;
    } else if (type === "info") L.info = d;
    change(type);
  }
  function surveiller() {
    clearTimeout(garde);
    if (L.etat === "chargement") garde = setTimeout(() => echec({}), BLOQUE);
    garderEveille(L.etat === "lecture" || L.etat === "chargement");
  }
  function echec(d) {
    clearTimeout(garde); clearTimeout(attente);
    if (moteur) moteur.arreter();
    if (essais >= ATTENTES.length) {
      L.etat = "erreur";
      L.erreur = d.statut === 401 || d.statut === 403 || d.statut === 456 || d.statut === 458
        ? "Le fournisseur refuse la connexion. L’abonnement est peut-être déjà utilisé sur un autre appareil."
        : d.statut === 404 ? "Le fournisseur ne trouve pas cette vidéo."
          : L.media.direct ? "Cette chaîne ne répond pas en ce moment." : "Cette vidéo ne peut pas être lue.";
      garderEveille(false);
      return change("etat");
    }
    L.etat = "chargement";
    change("etat");
    attente = setTimeout(demarrer, ATTENTES[essais++]);
  }
  function demarrer() {
    const m = L.media, url = m.urls[essais % m.urls.length];
    const voulu = choisir(url);
    if (moteur && moteur !== voulu) moteur.arreter();
    moteur = voulu;
    L.etat = "chargement"; L.erreur = null; L.info = null; L.depart = Date.now();
    moteur.cadre(rect[0], rect[1], rect[2], rect[3]);
    moteur.image(L.mode);
    moteur.jouer(url, { direct: m.direct, position: m.direct ? 0 : L.pos || m.position || 0 });
    surveiller();
    change("etat");
  }
  // media : { urls, direct, position, duree, … ce que l'écran veut montrer }
  // Une seule connexion à la fois : le flux d'avant est toujours fermé d'abord.
  L.jouer = (media) => { L.arreter(); L.media = L.dernier = media; L.pos = media.position || 0; L.duree = media.duree || 0; essais = 0; demarrer(); };
  L.arreter = () => {
    clearTimeout(attente); clearTimeout(garde);
    if (moteur) moteur.arreter();
    L.media = null; L.etat = "arret"; L.pos = 0; L.duree = 0; L.erreur = null; L.info = null;
    garderEveille(false);
  };
  L.relancer = () => { if (L.media) { essais = 0; demarrer(); } };
  L.basculer = () => { if (!moteur || !L.media) return; if (L.etat === "pause") moteur.reprendre(); else if (L.etat === "lecture") moteur.pause(); };
  L.chercher = (s) => { if (!moteur || !L.media || L.media.direct) return; L.pos = Math.max(0, L.duree ? Math.min(s, L.duree - 2) : s); moteur.chercher(L.pos); change("temps"); };
  L.cadre = (x, y, l, h) => { rect = [x, y, l, h]; if (moteur) moteur.cadre(x, y, l, h); };
  L.image = (mode) => { L.mode = mode; if (moteur) moteur.image(mode); };
  L.pistes = () => (moteur && L.media ? moteur.pistes() : { audio: [], texte: [] });
  L.piste = (genre, id) => moteur && moteur.piste(genre, id);
  L.plateforme = PLATEFORME;
  return L;
}
