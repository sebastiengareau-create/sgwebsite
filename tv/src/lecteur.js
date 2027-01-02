// Ce qui joue en ce moment, avec les reprises automatiques : un flux qui
// tombe est relancé, et l'autre format (TS ou HLS) essayé avant d'abandonner.
import { creerMoteurs } from "./moteurs.js";
import { PLATEFORME, garderEveille } from "./plateforme.js";

const ATTENTES = [500, 1500, 3000, 6000];
const BLOQUE = 20000, LONGUE = 60; // au-delà, une reprise en pause est redemandée

// Formats à essayer, dans l'ordre. ExoPlayer et AVPlay lisent le TS, qui
// démarre plus vite ; les autres ont besoin du HLS.
export function formatsAEssayer(reglage, offerts, plateforme) {
  const ordre = reglage === "ts" ? ["ts", "m3u8"] : reglage === "m3u8" ? ["m3u8", "ts"]
    : plateforme === "android" || plateforme === "samsung" ? ["ts", "m3u8"] : ["m3u8", "ts"];
  const permis = ordre.filter((f) => !offerts || !offerts.length || offerts.indexOf(f) >= 0);
  return permis.length ? permis : ordre;
}

// Reprise d'une émission : le fournisseur l'envoie en flux continu, où le lecteur
// ne peut pas sauter. On la redemande donc à partir d'une autre minute.
// limite : secondes déjà diffusées
export const minuteReprise = (s, limite) => Math.max(0, Math.min(Math.round(s / 60), Math.floor(limite / 60) - 1));

export function creerLecteur(change) {
  const choisir = creerMoteurs(signal);
  let moteur = null, essais = 0, attente = null, garde = null, rect = [0, 0, 1, 1], base = 0, enPause = false; // base : où commence le flux demandé
  const L = { media: null, dernier: null, etat: "arret", pos: 0, duree: 0, erreur: null, info: null, mode: "ajuste", pauseLe: 0, retard: 0, perdu: false };

  function signal(type, d) {
    if (!L.media) return;
    // En pause, un fournisseur finit par couper : l'image reste, on redemandera le flux
    if (enPause && (type === "erreur" || (type === "etat" && d !== "pause"))) { if (d !== "chargement" && d !== "lecture") L.perdu = true; return; }
    if (type === "erreur") return echec(d || {});
    if (type === "etat") {
      if (d === "fin" && L.media.direct) return echec({});
      // Pause venue d'ailleurs (la télé, une autre appli)
      if (d === "pause" && !enPause) { enPause = true; L.pauseLe = Math.floor(Date.now() / 1000); }
      L.etat = d;
      surveiller();
    } else if (type === "temps") {
      // Flux d'une reprise coupé puis repris de lui-même à son début
      if (L.media.depuis && base + d.pos < L.pos - 20) return relancerIci();
      L.pos = base + d.pos; L.duree = (!L.media.depuis && d.duree) || L.media.duree || 0;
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
    const m = L.media, pos = L.pos || m.position || 0, minute = m.depuis ? Math.floor(pos / 60) : 0;
    const urls = m.depuis ? m.depuis(minute) : m.urls, url = urls[essais % urls.length];
    base = minute * 60; enPause = false; L.perdu = false; L.retard = 0;
    if (m.depuis) L.pos = base;
    const voulu = choisir(url);
    if (moteur && moteur !== voulu) moteur.arreter();
    moteur = voulu;
    L.etat = "chargement"; L.erreur = null; L.info = null; L.depart = Date.now();
    moteur.cadre(rect[0], rect[1], rect[2], rect[3]);
    moteur.image(L.mode);
    moteur.jouer(url, { direct: m.direct, position: m.direct || m.depuis ? 0 : pos });
    surveiller();
    change("etat");
  }
  // media : { urls (ou depuis(minute) et limite() pour une reprise), direct, position, duree, … ce que l'écran veut montrer }
  // Une seule connexion à la fois : le flux d'avant est toujours fermé d'abord.
  L.jouer = (media) => { L.arreter(); L.media = L.dernier = media; L.pos = media.position || 0; L.duree = media.duree || 0; essais = 0; demarrer(); };
  L.arreter = () => {
    clearTimeout(attente); clearTimeout(garde);
    if (moteur) moteur.arreter();
    enPause = false; L.perdu = false; L.retard = 0;
    L.media = null; L.etat = "arret"; L.pos = 0; L.duree = 0; L.erreur = null; L.info = null;
    garderEveille(false);
  };
  function relancerIci() { clearTimeout(attente); moteur.arreter(); essais = 0; demarrer(); }
  L.relancer = () => { if (L.media) { essais = 0; demarrer(); } };
  L.basculer = () => {
    if (!moteur || !L.media) return;
    const t = Math.floor(Date.now() / 1000);
    if (L.etat === "lecture") { enPause = true; L.pauseLe = t; moteur.pause(); }
    else if (L.etat === "pause") {
      if (L.perdu || (L.media.depuis && t - L.pauseLe > LONGUE)) return relancerIci();
      enPause = false;
      L.retard += t - L.pauseLe; // de combien on suit le direct
      moteur.reprendre();
    }
  };
  // Où mènerait un saut à s : à la minute près pour une reprise
  L.cible = (s) => (L.media.depuis ? minuteReprise(s, L.media.limite()) * 60 : Math.max(0, L.duree ? Math.min(s, L.duree - 2) : s));
  L.chercher = (s) => {
    if (!moteur || !L.media || L.media.direct) return;
    L.pos = L.cible(s);
    if (!L.media.depuis) { moteur.chercher(L.pos); return change("temps"); }
    relancerIci();
  };
  L.cadre = (x, y, l, h) => { rect = [x, y, l, h]; if (moteur) moteur.cadre(x, y, l, h); };
  L.image = (mode) => { L.mode = mode; if (moteur) moteur.image(mode); };
  L.pistes = () => (moteur && L.media ? moteur.pistes() : { audio: [], texte: [] });
  L.piste = (genre, id) => moteur && moteur.piste(genre, id);
  L.plateforme = PLATEFORME;
  return L;
}
