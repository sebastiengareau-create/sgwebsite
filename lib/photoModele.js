// Photo d'un véhicule du même modèle, prise sur Wikimedia Commons (photos
// libres, auteur et licence indiqués), quand le bon n'a pas de photo du
// véhicule du client. Le navigateur de l'employé fait la recherche
// (ApercuBon.js) : seuls la marque, le modèle et l'année sortent. Une photo
// n'est retenue que si son titre commence par l'année (à un an près), la
// marque et le modèle de la fiche ; au moindre doute, null, et le dessin du
// genre de véhicule reste (lib/visuelBon.js). Sans base de données, vérifié
// par npm run test:garage.

import { normaliserRecherche } from "./recherche";

// Années à chercher, celle de la fiche d'abord ; [] si la fiche est incomplète
export function anneesAChercher({ annee, marque, modele } = {}) {
  return Number.isInteger(annee) && marque?.trim() && modele?.trim() ? [annee, annee - 1, annee + 1] : [];
}

export function adresseRecherche({ marque, modele }, annee) {
  const titre = `${annee} ${marque} ${modele}`.replace(/["\\]/g, " ").replace(/\s+/g, " ").trim();
  return `https://commons.wikimedia.org/w/api.php?${new URLSearchParams({
    action: "query", format: "json", formatversion: "2", origin: "*",
    generator: "search", gsrsearch: `intitle:"${titre}" filetype:bitmap`, gsrnamespace: "6", gsrlimit: "30",
    prop: "imageinfo", iiprop: "url|size|extmetadata", iiextmetadatafilter: "LicenseShortName|Artist", iiurlwidth: "640",
  })}`;
}

// Ce qui n'est pas la photo d'une auto ordinaire, vue de dehors
const A_ECARTER = /\b(interior|interieur|innenraum|cockpit|dash|dashboard|engine|motor|moteur|wheel|rim|jante|badge|logo|emblem|grille|trunk|coffre|seat|seats|screen|infotainment|key|headlight|taillight|detail|rear|back|heck|arriere|taxi|cab|police|sheriff|ambulance|fire|army|race|racing|rally|rallye|cup|nascar|concept|prototype|custom|modified|tuned|tuning|lowered|wrapped|crash|wreck|wrecked|damage|damaged|accident|burned|scrapyard|junkyard|toy|model car|miniature|lego|diecast|cutaway|chassis|convertible)\b/;
const LIBRE = /^(cc0|cc by(-sa)?(?![-\w])|public domain|pd\b)/i;

const texteSimple = (html) => String(html || "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, "\"").replace(/&nbsp;|&#160;/g, " ").replace(/\s+/g, " ").trim();
const chezWikimedia = (adresse) => { try { const u = new URL(adresse); return u.protocol === "https:" && /(^|\.)wikimedia\.org$/.test(u.hostname); } catch { return false; } };

// pages : query.pages de la réponse ; voisins : les modèles de la même
// marque dont le nom commence par celui de la fiche (« Corolla Cross » pour
// une Corolla). → { src, page, auteur, licence } ou null
export function choisirPhotoModele(pages, vehicule, voisins = []) {
  if (!anneesAChercher(vehicule).length) return null;
  const debut = normaliserRecherche(`${vehicule.marque} ${vehicule.modele}`);
  const autres = voisins.map((m) => normaliserRecherche(`${vehicule.marque} ${m}`)).filter((n) => n !== debut && n.startsWith(debut));
  const suit = (texte, nom) => texte === nom || texte.startsWith(`${nom} `);
  let choix = null;
  for (const p of pages || []) {
    const titre = normaliserRecherche(String(p.title || "").replace(/^File:/i, "").replace(/\.\w+$/, ""));
    const annees = titre.match(/^((?:19|20)\d\d)(?: ((?:19|20)\d\d))? /);
    if (!annees) continue;
    const nom = titre.slice(annees[0].length);
    if (!suit(nom, debut) || autres.some((n) => suit(nom, n)) || A_ECARTER.test(nom)) continue;
    const de = Number(annees[1]), a = Number(annees[2] || annees[1]);
    const ecart = vehicule.annee < de ? de - vehicule.annee : vehicule.annee > a ? vehicule.annee - a : 0;
    if (ecart > 1) continue;
    const image = p.imageinfo?.[0];
    const licence = texteSimple(image?.extmetadata?.LicenseShortName?.value);
    const auteur = texteSimple(image?.extmetadata?.Artist?.value).slice(0, 60);
    if (!image?.thumburl || !chezWikimedia(image.thumburl) || !chezWikimedia(image.descriptionurl)) continue;
    if (!LIBRE.test(licence) || (!auteur && !/^(cc0|public|pd)/i.test(licence))) continue;
    const forme = image.width / image.height;
    if (!(forme >= 1.2 && forme <= 2.2) || image.width < 640) continue;
    const note = (ecart === 0 ? 10 : 0) + (/\bfront\b/.test(nom) ? 3 : 0) - (p.index || 0) / 100;
    if (!choix || note > choix.note) choix = { note, src: image.thumburl, page: image.descriptionurl, auteur: auteur || "auteur non précisé", licence };
  }
  if (!choix) return null;
  const { note, ...photo } = choix; // eslint-disable-line no-unused-vars
  return photo;
}
