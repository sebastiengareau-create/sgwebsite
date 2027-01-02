// Connexion à un abonnement (Xtream Codes)
import { esc, borner } from "../outils.js";
import { lireAdresse } from "../xtream.js";
import { creerJumelage, boite, dechiffrer } from "../jumelage.js";
import { lireJson, site } from "../plateforme.js";
import { encode } from "uqr";
import { MARQUE } from "../icones.js";

const CHAMPS = [
  ["serveur", "Adresse du serveur", "http://serveur.com:8080", "url"],
  ["utilisateur", "Nom d’utilisateur", "", "text"],
  ["motDePasse", "Mot de passe", "", "text"],
  ["nom", "Nom de l’abonnement (facultatif)", "Maison", "text"],
];

// Connexion par téléphone : la télé relève sa boîte pendant 10 minutes
const RELEVE = 2500, DUREE = 600000;
// Un seul tracé, bords nets ; 4 cases de marge blanche, sinon des téléphones le ratent
function dessinCode(texte) {
  const q = encode(texte, { ecc: "M", border: 0 }).data, n = q.length;
  let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q[y][x]) { let l = 1; while (x + l < n && q[y][x + l]) l++; d += "M" + (x + 4) + " " + (y + 4) + "h" + l + "v1h-" + l + "z"; x += l; }
  return '<svg viewBox="0 0 ' + (n + 8) + " " + (n + 8) + '" shape-rendering="crispEdges" role="img" aria-label="Code à scanner avec ton téléphone"><path d="' + d + '"/></svg>';
}

export function ecranConnexion(A, racine) {
  let i = 0, occupe = false, message = "", compte = null;
  let jumelage = null, minuterie = null, finCode = 0, dernier = "", pannes = 0;
  const champ = (n) => racine.querySelector("#c-" + CHAMPS[n][0]);
  const boutons = () => (A.source ? ["entrer", "annuler"] : ["entrer", "demo"]);
  const total = () => CHAMPS.length + boutons().length;

  function viser() {
    const l = racine.querySelectorAll("[data-v]");
    for (let n = 0; n < l.length; n++) l[n].classList.toggle("vise", n === i);
    racine.querySelector(".c-message").textContent = message;
    const b = racine.querySelector('[data-a="entrer"]');
    b.textContent = occupe ? "Connexion en cours…" : "Se connecter";
    b.classList.toggle("occupe", occupe);
  }
  function direCode(texte, classe) { racine.querySelector(".c-suite").textContent = texte; racine.querySelector(".c-code").className = "c-code " + (classe || ""); }
  function nouveauCode() {
    clearTimeout(minuterie);
    // Sans code, la télécommande marche toujours
    try { dessinerNouveau(); } catch (e) { arreterCode(); racine.querySelector(".c-gauche").classList.add("sans-code"); }
  }
  function dessinerNouveau() {
    jumelage = creerJumelage(); finCode = Date.now() + DUREE; dernier = ""; pannes = 0;
    jumelage.boite = boite(jumelage.cle);
    racine.querySelector(".c-qr").innerHTML = dessinCode(site() + "tv/#" + jumelage.cle);
    direCode("");
    minuterie = setTimeout(relever, RELEVE);
  }
  const arreterCode = () => { clearTimeout(minuterie); jumelage = null; };
  const demander = (j, suite) => lireJson(site() + "tv/relais.php?c=" + j.boite + suite + "&t=" + Date.now(), 12000);
  async function relever() {
    const j = jumelage;
    if (Date.now() > finCode) { arreterCode(); return direCode("Ce code est expiré. Appuie sur une touche pour en avoir un autre.", "passe"); }
    let r = null;
    if (!document.hidden) try { r = await demander(j, ""); pannes = 0; } catch (e) { pannes++; }
    if (jumelage !== j) return;
    if (pannes) direCode(pannes > 2 ? "kontrolshop.com ne répond pas. Entre tes accès avec la télécommande, à droite." : "");
    if (r && r.m && r.m !== dernier && !occupe) {
      dernier = r.m;
      const a = dechiffrer(r.m, j.secret);
      if (a && a.serveur) {
        CHAMPS.forEach((c, n) => { champ(n).value = String(a[c[0]] || ""); });
        if (document.activeElement.tagName === "INPUT") document.activeElement.blur();
        direCode("Reçu de ton téléphone.");
        // La réponse s'affiche sur le téléphone, même quand cet écran est déjà fermé
        const e = await entrer();
        demander(j, "&d=" + r.m.slice(0, 20) + "&e=" + e).catch(() => demander(j, "&d=" + r.m.slice(0, 20) + "&e=" + e)).catch(() => {});
        if (jumelage !== j) return;
        finCode = Date.now() + DUREE;
      }
    }
    minuterie = setTimeout(relever, RELEVE);
  }
  // Le clavier de la télé cache la moitié du bas : le champ où l'on écrit monte
  function monter() {
    const a = document.activeElement, n = a && a.tagName === "INPUT" ? i : 0;
    racine.querySelector(".c-droite").style.top = (6 - Math.max(0, n - 1) * 9.2) + "rem";
  }
  function editer() {
    champ(i).focus();
    if (window.KT_NATIF) window.KT_NATIF.clavier(); // le clavier d'Android ne s'ouvre pas tout seul
  }
  // Rend « ok », ou ce qui n'a pas marché (MESSAGES de xtream.js)
  async function entrer() {
    if (occupe) return "occupe";
    message = "";
    try {
      const a = lireAdresse(champ(0).value);
      // Lien complet du fournisseur collé dans l'adresse : il contient déjà tout
      if (a.utilisateur && !champ(1).value) champ(1).value = a.utilisateur;
      if (a.motDePasse && !champ(2).value) champ(2).value = a.motDePasse;
      const c = { serveur: a.serveur, utilisateur: champ(1).value.trim(), motDePasse: champ(2).value.trim() };
      if (!c.utilisateur || !c.motDePasse) { message = "Entre le nom d’utilisateur et le mot de passe donnés par ton fournisseur."; i = c.utilisateur ? 2 : 1; viser(); return "incomplet"; }
      c.nom = champ(3).value.trim() || a.serveur.replace(/^https?:\/\//, "").replace(/:\d+$/, "");
      c.id = compte ? compte.id : "c" + Date.now();
      occupe = true; viser();
      await A.ajouterCompte(c);
      occupe = false;
      return "ok";
    } catch (e) { occupe = false; message = e.code ? e.message : "La liste des chaînes n’a pas pu être chargée. Réessaie dans un instant."; if (A.nom === "connexion") viser(); return e.code || "listes"; }
  }
  const demo = () => A.ajouterCompte({ id: "demo", demo: true, nom: "Démonstration", serveur: "" });
  const agir = (b) => { if (b === "entrer") entrer(); else if (b === "demo") demo(); else A.aller("reglages"); };

  return {
    ouvrir(p) {
      i = 0; occupe = false; compte = p.compte || null; message = p.erreur || "";
      racine.innerHTML = '<div class="c-gauche">' + MARQUE + "<h1>Connecte-toi avec ton téléphone</h1>"
        + '<div class="c-code"><div class="c-qr"></div><ol><li>Ouvre l’appareil photo de ton téléphone</li><li>Vise ce code et ouvre le lien</li><li>Entre les accès de ton abonnement IPTV</li></ol><p class="c-suite" role="status"></p></div>'
        + "<small>Tes accès arrivent chiffrés et restent sur cette télé. kontrolshop tv est un lecteur : il ne fournit ni chaîne ni abonnement. Utilise un fournisseur autorisé à diffuser ses chaînes.</small></div>"
        + '<div class="c-droite"><h2>Ou avec la télécommande</h2>' + CHAMPS.map((c, n) => '<label class="champ" data-v data-a="champ:' + n + '"><span>' + c[1] + '</span><input id="c-' + c[0] + '" type="' + c[3] + '" placeholder="' + c[2] + '" autocomplete="off" autocapitalize="off" spellcheck="false" tabindex="-1" value="' + esc((compte && compte[c[0]]) || "") + '"></label>').join("")
        + '<div class="c-message" role="alert"></div><div class="c-boutons">' + boutons().map((b) => '<div class="bouton' + (b === "entrer" ? " plein" : "") + '" data-v data-a="' + b + '">' + { entrer: "Se connecter", demo: "Essayer la démonstration", annuler: "Annuler" }[b] + "</div>").join("") + "</div></div>";
      racine.querySelector(".c-droite").addEventListener("focusin", monter);
      racine.querySelector(".c-droite").addEventListener("focusout", () => setTimeout(() => { if (racine.querySelector(".c-droite")) monter(); }, 0));
      viser();
      nouveauCode();
    },
    fermer: arreterCode,
    touche(t) {
      if (!jumelage && racine.querySelector(".c-code.passe")) nouveauCode();
      const saisie = document.activeElement.tagName === "INPUT";
      if (saisie) document.activeElement.blur();
      if (t === "fini") { i = Math.min(i + 1, CHAMPS.length); viser(); if (i < 3) editer(); return true; }
      if (t === "haut" || t === "bas") i = borner(i + (t === "haut" ? (i > CHAMPS.length ? -(i - CHAMPS.length + 1) : -1) : i >= CHAMPS.length ? 0 : 1), 0, total() - 1);
      else if (t === "gauche" && i > CHAMPS.length) i--;
      else if (t === "droite" && i >= CHAMPS.length) i = Math.min(i + 1, total() - 1);
      else if (t === "ok") { if (i < CHAMPS.length) editer(); else agir(boutons()[i - CHAMPS.length]); }
      else if (t === "retour") { if (A.source) A.aller("reglages"); else A.demanderQuitter(); }
      viser();
      return true;
    },
    clic(a) {
      if (!a) return;
      if (a.indexOf("champ:") === 0) { i = Number(a.slice(6)); viser(); editer(); } else agir(a);
    },
  };
}
