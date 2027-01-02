// Connexion à un abonnement (Xtream Codes)
import { esc, borner } from "../outils.js";
import { lireAdresse } from "../xtream.js";
import { MARQUE } from "../icones.js";

const CHAMPS = [
  ["serveur", "Adresse du serveur", "http://serveur.com:8080", "url"],
  ["utilisateur", "Nom d’utilisateur", "", "text"],
  ["motDePasse", "Mot de passe", "", "text"],
  ["nom", "Nom de l’abonnement (facultatif)", "Maison", "text"],
];

export function ecranConnexion(A, racine) {
  let i = 0, occupe = false, message = "", compte = null;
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
  // Le clavier de la télé cache la moitié du bas : le champ où l'on écrit monte
  function monter() {
    const a = document.activeElement, n = a && a.tagName === "INPUT" ? i : 0;
    racine.querySelector(".c-droite").style.top = (7.5 - Math.max(0, n - 1) * 9.2) + "rem";
  }
  function editer() {
    champ(i).focus();
    if (window.KT_NATIF) window.KT_NATIF.clavier(); // le clavier d'Android ne s'ouvre pas tout seul
  }
  async function entrer() {
    if (occupe) return;
    message = "";
    try {
      const a = lireAdresse(champ(0).value);
      // Lien complet du fournisseur collé dans l'adresse : il contient déjà tout
      if (a.utilisateur && !champ(1).value) champ(1).value = a.utilisateur;
      if (a.motDePasse && !champ(2).value) champ(2).value = a.motDePasse;
      const c = { serveur: a.serveur, utilisateur: champ(1).value.trim(), motDePasse: champ(2).value.trim() };
      if (!c.utilisateur || !c.motDePasse) { message = "Entre le nom d’utilisateur et le mot de passe donnés par ton fournisseur."; i = c.utilisateur ? 2 : 1; return viser(); }
      c.nom = champ(3).value.trim() || a.serveur.replace(/^https?:\/\//, "").replace(/:\d+$/, "");
      c.id = compte ? compte.id : "c" + Date.now();
      occupe = true; viser();
      await A.ajouterCompte(c);
      occupe = false;
    } catch (e) { occupe = false; message = e.code ? e.message : "La liste des chaînes n’a pas pu être chargée. Réessaie dans un instant."; if (A.nom === "connexion") viser(); }
  }
  const demo = () => A.ajouterCompte({ id: "demo", demo: true, nom: "Démonstration", serveur: "" });
  const agir = (b) => { if (b === "entrer") entrer(); else if (b === "demo") demo(); else A.aller("reglages"); };

  return {
    ouvrir(p) {
      i = 0; occupe = false; compte = p.compte || null; message = p.erreur || "";
      racine.innerHTML = '<div class="c-gauche">' + MARQUE + "<h1>Ta télé,<br>sous kontrol.</h1><p>Entre les accès de ton abonnement IPTV. Ils restent sur cette télé.</p>"
        + "<small>kontrolshop tv est un lecteur : il ne fournit ni chaîne ni abonnement. Utilise un fournisseur autorisé à diffuser ses chaînes.</small></div>"
        + '<div class="c-droite">' + CHAMPS.map((c, n) => '<label class="champ" data-v data-a="champ:' + n + '"><span>' + c[1] + '</span><input id="c-' + c[0] + '" type="' + c[3] + '" placeholder="' + c[2] + '" autocomplete="off" autocapitalize="off" spellcheck="false" tabindex="-1" value="' + esc((compte && compte[c[0]]) || "") + '"></label>').join("")
        + '<div class="c-message" role="alert"></div><div class="c-boutons">' + boutons().map((b) => '<div class="bouton' + (b === "entrer" ? " plein" : "") + '" data-v data-a="' + b + '">' + { entrer: "Se connecter", demo: "Essayer la démonstration", annuler: "Annuler" }[b] + "</div>").join("") + "</div></div>";
      racine.querySelector(".c-droite").addEventListener("focusin", monter);
      racine.querySelector(".c-droite").addEventListener("focusout", () => setTimeout(() => { if (racine.querySelector(".c-droite")) monter(); }, 0));
      viser();
    },
    touche(t) {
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
