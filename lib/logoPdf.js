// Logo de l'entreprise dans l'en-tête des PDF envoyés (factures,
// soumissions, reçus, avis, lettres, baux, bons de commande…) : le logo du
// profil (public/clients/<id>/logo.png, sinon public/logo.png — image(),
// lib/client.js), celui du thème clair puisque le papier est blanc.
//
// Le fichier d'origine pèse des centaines de Ko : il est réduit une fois
// (600 px au plus de large, 240 px de haut — assez pour une impression
// nette à la taille de l'en-tête), posé sur blanc comme le papier et
// gardé en JPEG — quelques dizaines de Ko par PDF au lieu de centaines —,
// en mémoire. chargerLogoPdf()
// le prépare (await avant de dessiner) ; sans lui, le fichier d'origine
// sert tel quel.
//
// dessinerLogo garde les proportions du logo (un logo large ne devient
// jamais un carré étiré) dans la boîte donnée et retourne sa taille, pour
// placer le texte à côté ; null s'il n'y a pas de logo.
const fs = require("fs");
const path = require("path");
const { image } = require("./client");

let logo; // Buffer réduit, null : pas de logo, undefined : pas encore prêt
let enCours = null;

function cheminLogo() {
  const chemin = path.join(process.cwd(), "public", image("logo.png"));
  return fs.existsSync(chemin) ? chemin : null;
}

async function chargerLogoPdf() {
  if (logo !== undefined) return logo;
  if (!enCours) {
    enCours = (async () => {
      const chemin = cheminLogo();
      if (!chemin) return (logo = null);
      try {
        const sharp = (await import("sharp")).default;
        logo = await sharp(chemin).resize(600, 240, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 90 }).toBuffer();
      } catch {
        logo = fs.readFileSync(chemin);
      }
      return logo;
    })();
  }
  return enCours;
}

function logoPdf() {
  if (logo !== undefined) return logo;
  const chemin = cheminLogo();
  return chemin ? fs.readFileSync(chemin) : null;
}

function dessinerLogo(doc, x, y, { largeur = 130, hauteur = 46 } = {}) {
  const fichier = logoPdf();
  if (!fichier) return null;
  try {
    const img = doc.openImage(fichier);
    const k = Math.min(largeur / img.width, hauteur / img.height);
    const l = img.width * k;
    const h = img.height * k;
    doc.image(img, x, y, { width: l, height: h });
    return { largeur: l, hauteur: h };
  } catch {
    return null; // image illisible : on continue sans
  }
}

module.exports = { chargerLogoPdf, dessinerLogo };
