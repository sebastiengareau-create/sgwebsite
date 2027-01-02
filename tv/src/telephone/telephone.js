// Page du téléphone : kontrolshop.com/tv/#<clé du code QR>
import { lireAdresse, MESSAGES } from "../xtream.js";
import { boite, chiffrer, cleValide } from "../jumelage.js";
import { MARQUE } from "../icones.js";

const page = document.getElementById("page");
const cle = location.hash.slice(1);
const CHAMPS = [
  ["serveur", "Adresse du serveur", "http://serveur.com:8080", "url", "Tu as un lien complet de ton fournisseur ? Colle-le ici, le reste se remplit tout seul."],
  ["utilisateur", "Nom d’utilisateur", "", "text"],
  ["motDePasse", "Mot de passe", "", "text"],
  ["nom", "Nom de l’abonnement (facultatif)", "Maison", "text"],
];
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
const relais = (params, options) => fetch("relais.php" + (params ? "?" + params : ""), Object.assign({ cache: "no-store" }, options)).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });

function sansCode() {
  page.innerHTML = MARQUE + "<h1>Scanne le code de ta télé</h1><p>Ouvre <b>kontrolshop tv</b> sur ta télé, à l’écran de connexion ou dans <b>Réglages → Ajouter un abonnement</b>. Scanne le code avec l’appareil photo de ton téléphone : cette page s’ouvrira pour ta télé.</p>";
}
function formulaire() {
  page.innerHTML = MARQUE + "<h1>Connecte ta télé</h1><p>Entre les accès de ton abonnement IPTV. Ta télé les recevra tout de suite.</p><form novalidate>"
    + CHAMPS.map((c) => '<label><span>' + c[1] + '</span><input name="' + c[0] + '" type="' + (c[3] === "url" ? "text" : c[3]) + '" inputmode="' + c[3] + '" placeholder="' + c[2] + '" maxlength="400" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">' + (c[4] ? "<small>" + c[4] + "</small>" : "") + "</label>").join("")
    + '<p class="message" role="status"></p><button>Envoyer à la télé</button></form>'
    + '<p class="note">Tes accès sont chiffrés ici, sur ton téléphone. Seule ta télé peut les lire, pas kontrolshop.</p>';
  const form = page.querySelector("form"), bouton = page.querySelector("button"), m = page.querySelector(".message");
  const champ = (n) => form.elements[n];
  const dire = (texte, erreur) => { m.textContent = texte; m.className = "message" + (erreur ? " erreur" : ""); if (texte) m.scrollIntoView({ block: "nearest" }); };
  // Lien complet du fournisseur : il contient déjà tout
  const repartir = () => {
    let a;
    try { a = lireAdresse(champ("serveur").value); } catch (e) { return null; }
    if (a.utilisateur && a.motDePasse) { champ("serveur").value = a.serveur; champ("utilisateur").value = a.utilisateur; champ("motDePasse").value = a.motDePasse; }
    return a;
  };
  champ("serveur").addEventListener("input", (e) => { if (/[?&]username=[^&]+.*&password=[^&]{2,}/.test(e.target.value) && e.inputType !== "insertText") repartir(); });
  champ("serveur").addEventListener("change", repartir);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const a = repartir();
    if (!a) { champ("serveur").focus(); return dire(MESSAGES.adresse, true); }
    const acces = { serveur: a.serveur, utilisateur: champ("utilisateur").value.trim(), motDePasse: champ("motDePasse").value.trim(), nom: champ("nom").value.trim() };
    const vide = !acces.utilisateur ? "utilisateur" : !acces.motDePasse ? "motDePasse" : null;
    if (vide) { champ(vide).focus(); return dire("Entre le nom d’utilisateur et le mot de passe donnés par ton fournisseur.", true); }
    document.activeElement.blur();
    bouton.disabled = true;
    dire("Envoi…");
    try {
      const c = boite(cle);
      await relais("", { method: "POST", body: new URLSearchParams({ c, m: chiffrer(acces, cle) }) });
      dire("Envoyé. Regarde ta télé…");
      for (let fin = Date.now() + 90000; Date.now() < fin;) {
        await attendre(1500);
        const r = await relais("c=" + c + "&suivi=1").catch(() => ({}));
        if (r.e === "ok") return reussi();
        if (r.e) { dire((MESSAGES[r.e] || "Ta télé n’a pas pu charger la liste des chaînes. Réessaie dans un instant."), true); bouton.disabled = false; return; }
      }
      dire("Ta télé n’a pas répondu. Vérifie que le code y est encore affiché, puis renvoie. Si le code a changé, scanne le nouveau.", true);
    } catch (err) { dire("L’envoi n’a pas passé. Vérifie ta connexion Internet, puis réessaie.", true); }
    bouton.disabled = false;
  });
}
function reussi() {
  page.innerHTML = MARQUE + '<h1>C’est connecté</h1><p class="fini">Ta télé charge tes chaînes. Tu peux fermer cette page et prendre la télécommande.</p>';
}
window.addEventListener("hashchange", () => location.reload());
if (cleValide(cle)) formulaire(); else sansCode();
