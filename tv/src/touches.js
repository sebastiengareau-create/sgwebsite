// Touches de toutes les télécommandes ramenées aux mêmes noms.
// Tenus une demi-seconde, OK donne « options », comme la touche Menu, et Retour
// « plein » : l'émission en plein écran. Un appui court agit en relâchant.
const PAR_NOM = {
  ArrowUp: "haut", ArrowDown: "bas", ArrowLeft: "gauche", ArrowRight: "droite",
  Backspace: "retour", Escape: "retour", GoBack: "retour", XF86Back: "retour",
  ContextMenu: "options", PageUp: "chaine+", PageDown: "chaine-", ChannelUp: "chaine+", ChannelDown: "chaine-",
  MediaPlayPause: "lecture", MediaPlay: "lecture", MediaPause: "lecture", " ": "lecture",
  MediaRewind: "arriere", MediaFastForward: "avance", MediaStop: "arret", Guide: "guide", Info: "info",
};
const PAR_CODE = {
  38: "haut", 40: "bas", 37: "gauche", 39: "droite", 8: "retour", 27: "retour", 10009: "retour", 461: "retour",
  427: "chaine+", 428: "chaine-", 33: "chaine+", 34: "chaine-", 415: "lecture", 19: "lecture", 10252: "lecture", 413: "arret",
  412: "arriere", 417: "avance", 458: "guide", 457: "info", 10073: "guide",
  403: "options", 404: "guide", 405: "info", 406: "options",
};
const LONG = 500, TENUES = { ok: "options", retour: "plein" };

const nomDe = (e) => (e.key === "Enter" || e.keyCode === 13 ? "ok" : PAR_NOM[e.key] || PAR_CODE[e.keyCode]);

export function ecouterTouches(agir) {
  let tenue = null, minuterie = null; // touche enfoncée ; sans minuterie, son appui long est fait
  document.addEventListener("keydown", (e) => {
    const saisie = document.activeElement && document.activeElement.tagName === "INPUT";
    const nom = nomDe(e);
    if (saisie) {
      // Dans un champ : seulement entrer, sortir et changer de champ
      const t = e.key === "Enter" || e.keyCode === 13 || e.keyCode === 65376 ? "fini" : e.keyCode === 65385 || (nom === "retour" && e.key !== "Backspace" && e.keyCode !== 8) ? "annule" : nom === "haut" || nom === "bas" ? nom : null;
      if (t) { e.preventDefault(); agir(t, e); }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (TENUES[nom]) {
      e.preventDefault();
      if (tenue === nom) return; // la touche se répète
      clearTimeout(minuterie);
      tenue = nom;
      minuterie = setTimeout(() => { minuterie = null; agir(TENUES[nom], e); }, LONG);
      return;
    }
    if (nom) { e.preventDefault(); agir(nom, e); return; }
    if (/^[0-9]$/.test(e.key)) { e.preventDefault(); agir("chiffre", e, e.key); return; }
    if (e.key && e.key.length === 1) agir("lettre", e, e.key);
  });
  document.addEventListener("keyup", (e) => {
    const nom = nomDe(e);
    if (!tenue || nom !== tenue) return;
    tenue = null;
    if (minuterie) { clearTimeout(minuterie); minuterie = null; agir(nom, e); }
  });
  // Touches que le navigateur de la télé ne transmet pas (Android : retour, menu, chaînes)
  window.KT_TOUCHE = (nom) => {
    const a = document.activeElement;
    if (a && a.tagName === "INPUT") { if (nom === "retour") agir("annule"); if (nom !== "plein") return; a.blur(); }
    agir(nom);
  };
}
