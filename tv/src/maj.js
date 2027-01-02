// Mise à jour de l'appli sur Fire TV et Android TV : kontrolshop.com/tv.json dit
// la dernière version, MiseAJour.java la télécharge, la vérifie et l'installe.
// La télé lit un fichier public : elle n'envoie rien, ni accès ni identifiant.
// LG et Samsung : leur boutique s'en charge.
import { lireJson, PLATEFORME } from "./plateforme.js";
import { stockage } from "./stockage.js";
import { IC } from "./icones.js";
import { lireAnnonce } from "./versions.js";

const JOUR = 86400000;
const ERREURS = {
  refusee: "L’installation n’est pas encore permise. Réessaie depuis les Réglages.",
  reseau: "Le téléchargement a échoué. Réessaie dans un instant.",
  different: "La nouvelle version n’est pas encore prête. Réessaie dans quelques minutes.",
  refus: "Cette télé refuse l’installation. Passe par Downloader : kontrolshop.com/tv.apk",
};

export function creerMaj(A) {
  const version = window.KT_VERSION || "0.0.0";
  const M = { offerte: PLATEFORME === "android" && !!window.KT_NATIF.site, version, prete: null };
  let verifieLe = 0;

  M.verifier = async () => {
    if (!M.offerte) return null;
    verifieLe = Date.now();
    let r;
    try { r = await lireJson(window.KT_NATIF.site() + "tv.json", 15000); } catch (e) { verifieLe -= JOUR - 3600000; throw e; } // panne : dans une heure
    M.prete = lireAnnonce(r, version);
    A.dessinerMenu();
    return M.prete;
  };
  // L'annonce est relue juste avant : une autre version a pu sortir depuis
  M.installer = () => {
    A.avis("Préparation du téléchargement…");
    M.verifier().then((m) => {
      if (!m) return A.avis("Tu as la dernière version", IC.coche);
      A.avis("Téléchargement de la version " + m.version + "…");
      window.KT_NATIF.installer(m.sha256);
    }, () => A.avis(ERREURS.reseau, "", 9000));
  };
  M.proposer = () => A.panneau({
    titre: "Version " + M.prete.version, sousTitre: "Une nouvelle version de kontrolshop tv est prête. Tes abonnements et tes favoris restent en place.",
    choisi: 0,
    lignes: [{ nom: "Installer maintenant", icone: IC.lecture, agir: M.installer }, { nom: "Plus tard", agir() {} }]
      .concat(M.prete.nouveautes.length ? [{ section: "Nouveautés" }] : [], M.prete.nouveautes.map((n) => ({ nom: n, texte: true }))),
  });
  window.KT_MAJ = (d) => {
    if (d.etat === "telechargement") return A.avis("Téléchargement… " + d.pct + " %");
    if (d.etat === "permission") {
      return A.panneau({
        titre: "Permettre l’installation", sousTitre: "La télé demande ta permission une seule fois. Active « kontrolshop tv » dans la liste, puis reviens ici avec la touche Retour.",
        lignes: [{ nom: "Ouvrir les réglages de la télé", icone: IC.reglages, agir: () => window.KT_NATIF.permettreInstallation() }, { nom: "Plus tard", agir() {} },
          { section: "Si tu ne la trouves pas" }, { nom: "Paramètres → Ma Fire TV → Options pour les développeurs → Installer des applis inconnues", texte: true },
          { nom: "Ou passe par Downloader : kontrolshop.com/tv.apk", texte: true }],
      });
    }
    if (d.etat === "permis" && M.prete) return M.installer();
    if (ERREURS[d.etat]) A.avis(ERREURS[d.etat], "", 9000);
  };
  // À l'ouverture, puis une fois par jour. Offerte une seule fois par version, et
  // jamais par-dessus une émission ; ensuite, un point sur Réglages le rappelle.
  M.minute = () => {
    if (!M.offerte) return;
    if (Date.now() - verifieLe > JOUR) return M.verifier().then(M.minute, () => {});
    if (!M.prete || A.couche || A.dansMenu || stockage.majVue() === M.prete.version || ["guide", "films", "series", "reglages"].indexOf(A.nom) < 0) return;
    stockage.garderMajVue(M.prete.version);
    M.proposer();
  };
  return M;
}
