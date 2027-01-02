// Morceaux communs à plusieurs écrans
import { esc, heure, jourRelatif, maintenant, cle } from "../outils.js";
import { IC } from "../icones.js";
import { TRIS } from "../classement.js";

const initiales = (nom) => cle(nom).replace(/^(fr|ca|us|uk|qc)\s+/, "").split(" ").filter(Boolean).slice(0, 2).map((m) => m[0]).join("").toUpperCase();
export const teinte = (t) => { let h = 7; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 360; return h; };
// Logo de la chaîne ; ses initiales dessous, pour quand l'image manque
export const logo = (ch) => '<span class="logo">' + esc(initiales(ch.nom)) + (ch.logo ? '<img src="' + esc(ch.logo) + '" alt="" loading="lazy">' : "") + "</span>";
// Affiche d'un film ou d'une série ; sans image, une affiche dessinée avec son titre
export const affiche = (v) => { const h = teinte(v.nom); return '<div class="affiche" style="background:linear-gradient(' + (h % 90 + 120) + "deg,hsl(" + h + ",42%,34%),hsl(" + (h + 50) % 360 + ',48%,15%))"><b>' + esc(v.nom) + "</b>" + (v.image ? '<img src="' + esc(v.image) + '" alt="" loading="lazy">' : "") + "</div>"; };

// Ordre des chaînes d'une catégorie
export function choisirTri(A, cat, apres) {
  panneauTri(A, {
    titre: "Classer les chaînes", sous: A.nomCategorie(cat), noms: TRIS, tri: A.triDe(cat),
    cles: Object.keys(TRIS).filter((t) => (cat === "favoris" ? t !== "fournisseur" : t !== "perso" || A.ordres[cat])),
    aide: "Pour faire ton propre ordre, tiens OK sur une chaîne du guide, puis choisis Déplacer.",
    choisir(t) { A.trier(cat, t); apres(); },
  });
}
export const panneauTri = (A, o) => A.panneau({
  titre: o.titre, sousTitre: o.sous, choisi: o.cles.indexOf(o.tri),
  lignes: o.cles.map((t) => ({ nom: o.noms[t], coche: t === o.tri, agir: () => o.choisir(t) })).concat(o.aide ? { nom: o.aide, texte: true } : []),
});
// Cocher ce qu'on veut voir, plusieurs d'un coup. cacher(liste, oui)
export function panneauMontrer(A, o, choisi) {
  const toutes = o.liste.every((x) => !o.estCache(x));
  A.panneau({
    titre: o.titre, sousTitre: o.sous, choisi, fermer: o.fermer,
    lignes: [{ nom: toutes ? "Tout masquer" : "Tout montrer", agir() { o.cacher(o.liste, toutes); panneauMontrer(A, o, 0); } }]
      .concat(o.liste.map((x, n) => ({ nom: o.nom ? o.nom(x) : x.nom, coche: !o.estCache(x), agir() { o.cacher([x], !o.estCache(x)); panneauMontrer(A, o, n + 1); } }))),
  });
}
// Déplacer et masquer une catégorie : pareil pour le guide, les films et les séries
export const lignesCategorie = (A, c, perso, porter, apres) => [
  { nom: "Déplacer cette catégorie", icone: IC.deplacer, agir: porter },
  { nom: "Masquer cette catégorie", detail: "Pour la revoir : Réglages, Catégories", icone: IC.masquer, agir() { perso.masquees.push(c.id); A.sauverListes(); apres(); } },
];

// cat : la catégorie ouverte ; deplacer : commence le déplacement dans le guide
// La chaîne qui joue : un trait à gauche et un triangle sous son numéro
export const enLecture = (A, ch) => { const L = A.lecteur, m = L.media; return !!(m && m.direct && m.chaine.id === ch.id && L.etat !== "erreur"); };
export const numero = (ch, joue) => '<span class="num">' + ch.num + (joue ? IC.lecture : "") + "</span>";

export function optionsChaine(A, ch, cat, deplacer, apres) {
  const fav = A.perso.favoris.indexOf(ch.id);
  const lignes = [{ nom: fav >= 0 ? "Retirer des favoris" : "Ajouter aux favoris", icone: fav >= 0 ? IC.etoileVide : IC.etoile, agir() { A.favori(ch); apres(); } }];
  lignes.push({ nom: "Déplacer", detail: "Dans " + A.nomCategorie(cat), icone: IC.deplacer, agir: deplacer });
  lignes.push({ nom: "Masquer cette chaîne", icone: IC.masquer, agir() { A.cacher(ch, true); apres(); A.avis(ch.nom + " masquée. Pour la revoir : Réglages, Chaînes masquées", IC.masquer, 6000); } });
  lignes.push({ nom: "Classer les chaînes", detail: TRIS[A.triDe(cat)], icone: IC.trier, agir: () => choisirTri(A, cat, apres) });
  if (ch.reprise) lignes.push({ nom: "Revoir une émission", detail: "Reprises des " + (ch.reprise > 1 ? ch.reprise + " derniers jours" : "dernières 24 heures"), icone: IC.revoir, agir: () => ouvrirReprises(A, ch) });
  lignes.push({ nom: "Choisir une catégorie", icone: IC.guide, agir() { A.aller("guide", { chaine: ch }); A.touche("retour"); } });
  A.panneau({ titre: ch.nom, sousTitre: "Chaîne " + ch.num + (A.nomCategorie(ch.cat) ? " · " + A.nomCategorie(ch.cat) : ""), lignes });
}

export function ouvrirReprises(A, ch) {
  const t = maintenant();
  const l = (A.emissions(ch.id) || []).filter((p) => p.f <= t && A.source.revoyable(ch, p.vrai || p, t)).reverse();
  if (!l.length) return A.avis("Aucune émission à revoir sur " + ch.nom);
  const lignes = [];
  let jour = "";
  l.forEach((p) => {
    const j = jourRelatif(p.d);
    if (j !== jour) { jour = j; lignes.push({ section: j }); }
    lignes.push({ nom: p.titre, detail: heure(p.d) + " à " + heure(p.f), agir() { A.jouerReprise(ch, p); A.aller("lecture"); } });
  });
  A.panneau({ titre: "Revoir une émission", sousTitre: ch.nom, lignes });
}
