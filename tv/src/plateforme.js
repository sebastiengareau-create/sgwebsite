// Sur quoi l'appli roule : Fire TV / Android TV (pont KT_NATIF posé par
// MainActivity.java), télé Samsung (tizen), télé LG (webOS) ou navigateur.
const ua = navigator.userAgent;
export const PLATEFORME = window.KT_NATIF ? "android"
  : window.tizen && window.webapis ? "samsung"
    : window.webOS || window.PalmSystem || /Web0S|webOS/i.test(ua) ? "lg" : "web";

// Le site de kontrolshop : mises à jour et connexion par téléphone
export const site = () => (window.KT_NATIF && window.KT_NATIF.site ? window.KT_NATIF.site() : window.KT_SITE || "https://www.kontrolshop.com/");

// Lecture d'une réponse JSON du fournisseur. XMLHttpRequest plutôt que fetch :
// délai d'attente et annulation marchent aussi sur les vieilles télés.
// Sur Android, la demande passe par l'appli (« /relais »), qui va chercher la
// réponse elle-même : ni CORS, ni blocage d'une adresse http.
export function lireJson(url, delai) {
  return new Promise((ok, non) => {
    const x = new XMLHttpRequest();
    x.open("GET", PLATEFORME === "android" ? "/relais?u=" + encodeURIComponent(url) : url);
    x.timeout = delai || 30000;
    const echec = (p) => non(Object.assign(new Error("Lecture impossible"), p));
    x.onerror = x.ontimeout = () => echec({});
    x.onload = () => {
      if (x.status >= 400) return echec({ statut: x.status });
      let r;
      try { r = JSON.parse(x.responseText); } catch (e) { return echec({ illisible: true }); }
      if (r && r.__erreur != null) return echec(r.__erreur ? { statut: r.__erreur } : {});
      ok(r);
    };
    x.send();
  });
}

export function preparerPlateforme() {
  if (PLATEFORME !== "samsung") return;
  ["ChannelUp", "ChannelDown", "ChannelList", "Guide", "Info", "MediaPlay", "MediaPause", "MediaPlayPause", "MediaStop", "MediaRewind", "MediaFastForward",
    "ColorF0Red", "ColorF1Green", "ColorF2Yellow", "ColorF3Blue", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]
    .forEach((t) => { try { window.tizen.tvinputdevice.registerKey(t); } catch (e) { /* touche absente de ce modèle */ } });
}

export function quitter() {
  if (PLATEFORME === "android") window.KT_NATIF.quitter();
  else if (PLATEFORME === "samsung") window.tizen.application.getCurrentApplication().exit();
  else window.close();
}

// L'écran de la télé ne doit pas se mettre en veille pendant une émission
export function garderEveille(oui) {
  try {
    if (PLATEFORME === "android") window.KT_NATIF.eveil(!!oui);
    if (PLATEFORME === "samsung") window.webapis.appcommon.setScreenSaver(oui ? window.webapis.appcommon.AppCommonScreenSaverState.SCREEN_SAVER_OFF : window.webapis.appcommon.AppCommonScreenSaverState.SCREEN_SAVER_ON);
  } catch (e) { /* rien */ }
}
