// Lecteurs vidéo, un par plateforme, avec les mêmes commandes :
//   jouer(url, { direct, position }), arreter(), pause(), reprendre(),
//   chercher(s), cadre(x, y, l, h) en fractions d'écran, image(mode),
//   pistes() → { audio: [{ id, nom, active }], texte: […] }, piste(genre, id)
// Ils signalent : etat (chargement, lecture, pause, fin), erreur, temps, info.
import { PLATEFORME } from "./plateforme.js";

const LANGUES = { fr: "Français", fre: "Français", fra: "Français", en: "Anglais", eng: "Anglais", es: "Espagnol", spa: "Espagnol", it: "Italien", ita: "Italien", pt: "Portugais", por: "Portugais", ar: "Arabe", ara: "Arabe", de: "Allemand", ger: "Allemand", deu: "Allemand" };
export const nomPiste = (langue, titre, i) => titre || LANGUES[String(langue || "").toLowerCase().split("-")[0]] || (langue && langue !== "und" ? String(langue).toUpperCase() : "Piste " + (i + 1));

// --- Navigateur, LG (webOS) et démonstration : balise <video> ---
function chargerHls() {
  if (window.KT_HLS) return Promise.resolve(window.KT_HLS);
  return new Promise((ok, non) => {
    const s = document.createElement("script");
    s.src = "hls.js";
    s.onload = () => ok(window.KT_HLS);
    s.onerror = non;
    document.head.appendChild(s);
  });
}
// La vidéo de démonstration est gardée en mémoire : les fichiers d'une appli
// Android ne se lisent pas par morceaux, et sauter à un paysage serait impossible
let adresseDemo = null;
function chargerDemo(v) {
  const f = v.canPlayType('video/mp4; codecs="avc1.4d401e"') ? "demo.mp4" : "demo.webm";
  return adresseDemo || (adresseDemo = new Promise((ok) => {
    const x = new XMLHttpRequest();
    x.open("GET", f);
    x.responseType = "blob";
    x.onload = () => ok(x.response && x.response.size ? URL.createObjectURL(x.response) : f);
    x.onerror = () => ok(f);
    x.send();
  }));
}
function moteurHtml(signal) {
  const v = document.getElementById("video");
  let hls = null, tour = 0, actif = false, scene = -1, debut = 0;
  const dire = (t, d) => { if (actif) signal(t, d); };
  const taille = () => { if (v.videoHeight) dire("info", { l: v.videoWidth, h: v.videoHeight }); };
  v.addEventListener("waiting", () => dire("etat", "chargement"));
  v.addEventListener("playing", () => { dire("etat", "lecture"); taille(); });
  v.addEventListener("resize", taille);
  v.addEventListener("pause", () => { if (!v.ended) dire("etat", "pause"); });
  v.addEventListener("ended", () => dire("etat", "fin"));
  v.addEventListener("timeupdate", () => {
    if (scene >= 0 && actif) { if (v.currentTime >= scene + 7.7 || v.currentTime < scene - 0.5) v.currentTime = scene; return dire("temps", { pos: (Date.now() - debut) / 1000, duree: 0 }); }
    dire("temps", { pos: v.currentTime, duree: isFinite(v.duration) ? v.duration : 0 });
  });
  v.addEventListener("error", () => { if (v.getAttribute("src")) dire("erreur", {}); });
  const lancer = () => { const p = v.play(); if (p && p.catch) p.catch((e) => { if (e.name === "NotAllowedError") { v.muted = true; v.play().catch(() => {}); } }); };
  const m = {
    jouer(url, o) {
      m.arreter();
      actif = true;
      const moi = ++tour;
      const demo = /^demo:(\d+)/.exec(url);
      // Une seule vidéo de démonstration, quatre paysages de 8 s : chaque chaîne a le sien
      scene = demo ? (demo[1] % 4) * 8 : -1;
      debut = Date.now() - (o.position || 0) * 1000;
      const direct = () => {
        v.src = url;
        if (o.position) v.addEventListener("loadedmetadata", function f() { v.removeEventListener("loadedmetadata", f); v.currentTime = o.position; });
        lancer();
      };
      if (demo) { signal("etat", "chargement"); chargerDemo(v).then((a) => { if (moi === tour) { v.src = a + "#t=" + scene; lancer(); } }); return; }
      if (!/\.m3u8/.test(url) || PLATEFORME === "lg") return direct();
      chargerHls().then((Hls) => {
        if (moi !== tour) return;
        if (!Hls.isSupported()) return direct();
        hls = new Hls({ startPosition: o.position || -1, maxBufferLength: 20, backBufferLength: 30 });
        hls.on(Hls.Events.ERROR, (e, d) => { if (d.fatal) dire("erreur", { statut: d.response && d.response.code }); });
        hls.on(Hls.Events.MANIFEST_PARSED, lancer);
        hls.loadSource(url);
        hls.attachMedia(v);
      }, () => { if (moi === tour) direct(); });
    },
    arreter() {
      tour++; actif = false;
      if (hls) { hls.destroy(); hls = null; }
      if (v.getAttribute("src")) { v.pause(); v.removeAttribute("src"); v.load(); }
    },
    pause: () => v.pause(),
    reprendre: lancer,
    chercher: (s) => { if (scene >= 0) debut = Date.now() - s * 1000; else v.currentTime = s; },
    cadre(x, y, l, h) { v.style.left = x * 100 + "%"; v.style.top = y * 100 + "%"; v.style.width = l * 100 + "%"; v.style.height = h * 100 + "%"; },
    image: (mode) => { v.style.objectFit = { ajuste: "contain", etire: "fill", zoom: "cover" }[mode]; },
    pistes() {
      if (hls) return {
        audio: hls.audioTracks.map((t, i) => ({ id: i, nom: nomPiste(t.lang, t.name, i), active: i === hls.audioTrack })),
        texte: hls.subtitleTracks.map((t, i) => ({ id: i, nom: nomPiste(t.lang, t.name, i), active: i === hls.subtitleTrack })),
      };
      const a = [], t = [];
      for (let i = 0; i < (v.audioTracks || []).length; i++) a.push({ id: i, nom: nomPiste(v.audioTracks[i].language, v.audioTracks[i].label, i), active: v.audioTracks[i].enabled });
      for (let i = 0; i < v.textTracks.length; i++) t.push({ id: i, nom: nomPiste(v.textTracks[i].language, v.textTracks[i].label, i), active: v.textTracks[i].mode === "showing" });
      return { audio: a, texte: t };
    },
    piste(genre, id) {
      if (hls) { if (genre === "audio") hls.audioTrack = id; else { hls.subtitleTrack = id; hls.subtitleDisplay = id >= 0; } return; }
      const l = genre === "audio" ? v.audioTracks || [] : v.textTracks;
      for (let i = 0; i < l.length; i++) if (genre === "audio") l[i].enabled = i === id; else l[i].mode = i === id ? "showing" : "disabled";
    },
  };
  return m;
}

// --- Fire TV et Android TV : ExoPlayer, derrière la page (Lecteur.java) ---
function moteurAndroid(signal) {
  const n = window.KT_NATIF;
  let pistes = { audio: [], texte: [] };
  window.KT_EVENEMENT = (type, d) => { if (type === "maj") { if (window.KT_MAJ) window.KT_MAJ(d); } else if (type === "pistes") pistes = d; else signal(type, d); };
  return {
    jouer: (url, o) => { pistes = { audio: [], texte: [] }; n.jouer(url, !!o.direct, Math.round((o.position || 0) * 1000)); },
    arreter: () => n.arreter(), pause: () => n.pause(), reprendre: () => n.reprendre(),
    chercher: (s) => n.chercher(Math.round(s * 1000)),
    cadre: (x, y, l, h) => n.cadre(x, y, l, h),
    image: (mode) => n.image(mode),
    pistes: () => ({
      audio: pistes.audio.map((p, i) => ({ id: p.id, nom: nomPiste(p.langue, p.titre, i), active: p.active })),
      texte: pistes.texte.map((p, i) => ({ id: p.id, nom: nomPiste(p.langue, p.titre, i), active: p.active })),
    }),
    piste: (genre, id) => n.piste(genre, String(id)),
  };
}

// --- Samsung : AVPlay, derrière la page. Son cadre se donne sur 1920 × 1080 ---
function moteurSamsung(signal) {
  const av = window.webapis.avplay;
  let duree = 0, tour = 0, rect = [0, 0, 1920, 1080], choisies = {};
  const essai = (f) => { try { return f(); } catch (e) { return null; } };
  const etat = () => essai(() => av.getState());
  const poser = () => essai(() => av.setDisplayRect(rect[0], rect[1], rect[2], rect[3]));
  function taille() {
    (essai(() => av.getCurrentStreamInfo()) || []).forEach((t) => {
      const x = t.type === "VIDEO" && essai(() => JSON.parse(t.extra_info));
      if (x && Number(x.Height)) signal("info", { l: Number(x.Width), h: Number(x.Height) });
    });
  }
  return {
    jouer(url, o) {
      this.arreter();
      const moi = ++tour;
      const si = (f) => (x) => { if (moi === tour) f(x); };
      choisies = {};
      try {
        av.open(url);
        poser();
        av.setDisplayMethod("PLAYER_DISPLAY_MODE_LETTER_BOX");
        essai(() => av.setTimeoutForBuffering(8));
        av.setListener({
          onbufferingstart: si(() => signal("etat", "chargement")),
          onbufferingcomplete: si(() => signal("etat", "lecture")),
          oncurrentplaytime: si((ms) => signal("temps", { pos: ms / 1000, duree: duree / 1000 })),
          onstreamcompleted: si(() => signal("etat", "fin")),
          onerror: si(() => signal("erreur", {})),
        });
        av.prepareAsync(si(() => {
          duree = o.direct ? 0 : av.getDuration();
          const partir = () => { av.play(); signal("etat", "lecture"); taille(); };
          if (o.position) av.seekTo(o.position * 1000, partir, partir); else partir();
        }), si(() => signal("erreur", {})));
      } catch (e) { signal("erreur", {}); }
    },
    arreter() { tour++; if (etat() && etat() !== "NONE") { essai(() => av.stop()); essai(() => av.close()); } },
    pause() { essai(() => av.pause()); signal("etat", "pause"); },
    reprendre() { essai(() => av.play()); signal("etat", "lecture"); },
    chercher: (s) => essai(() => av.seekTo(s * 1000)),
    cadre(x, y, l, h) { rect = [x * 1920, y * 1080, l * 1920, h * 1080].map(Math.round); if (etat() && etat() !== "NONE") poser(); },
    image: (mode) => essai(() => av.setDisplayMethod(mode === "ajuste" ? "PLAYER_DISPLAY_MODE_LETTER_BOX" : mode === "zoom" ? "PLAYER_DISPLAY_MODE_ZOOM_16_9" : "PLAYER_DISPLAY_MODE_FULL_SCREEN")),
    pistes() {
      const r = { audio: [], texte: [] };
      (essai(() => av.getTotalTrackInfo()) || []).forEach((t) => {
        const g = t.type === "AUDIO" ? "audio" : t.type === "TEXT" ? "texte" : null;
        if (!g) return;
        const x = essai(() => JSON.parse(t.extra_info)) || {};
        r[g].push({ id: t.index, nom: nomPiste(x.language || x.track_lang, "", r[g].length), active: choisies[g] == null ? g === "audio" && !r[g].length : choisies[g] === t.index });
      });
      return r;
    },
    piste(genre, id) {
      choisies[genre] = id;
      if (genre === "texte") essai(() => av.setSilentSubtitle(id < 0));
      if (id >= 0) essai(() => av.setSelectTrack(genre === "audio" ? "AUDIO" : "TEXT", id));
    },
  };
}

export function creerMoteurs(signal) {
  const html = moteurHtml(signal);
  const natif = PLATEFORME === "android" ? moteurAndroid(signal) : PLATEFORME === "samsung" ? moteurSamsung(signal) : html;
  // Ailleurs que dans un navigateur, la balise ne sert qu'à la démonstration :
  // vide, Android y dessinerait une icône de lecture par-dessus l'image
  const balise = document.getElementById("video");
  const montrer = (m) => { balise.style.display = m === html ? "" : "none"; return m; };
  montrer(natif);
  return (url) => montrer(/^demo:/.test(url) ? html : natif);
}
