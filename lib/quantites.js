// Quantités des pièces d'inventaire. Une pièce se vend à l'unité (nombres
// entiers), ou en fraction (Piece.fraction) : au dixième près — ½ tube de
// graisse (0,5), 4,5 L d'huile. Vaut pour les bons, les soumissions, les
// kits, les retours et les ajustements de stock ; le stock suit (11,5). Les
// commandes aux fournisseurs restent en nombres entiers (on achète des
// tubes entiers).
//
// Les quantités sont des nombres à virgule flottante en base : chaque
// calcul de stock repasse par arrondirQte, pour que 12 − 0,1 − 0,1 donne
// 11,8 et jamais 11,799999999.
// Client et serveur.

const { nombre } = require("./format");

const PAS_FRACTION = 0.1;
const QTE_MAX = 999;

// Arrondi au dixième (un entier reste le même)
function arrondirQte(q) {
  return Math.round((Number(q) || 0) * 10) / 10;
}

// Lit une saisie (« 0,5 », "2", 3) → nombre, ou null si elle n'est pas
// permise pour cette pièce : au moins 1 et entier, ou au moins 0,1 et au
// dixième près pour une pièce vendue en fraction ; au plus 999.
function lireQte(valeur, fraction = false, { max = QTE_MAX } = {}) {
  const q = Number(String(valeur ?? "").trim().replace(",", "."));
  if (!Number.isFinite(q)) return null;
  if (fraction) {
    const r = arrondirQte(q);
    if (Math.abs(r - q) > 1e-9 || r < PAS_FRACTION || r > max) return null;
    return r;
  }
  if (!Number.isInteger(q) || q < 1 || q > max) return null;
  return q;
}

// Quantité minimale d'une pièce (1, ou 0,1 en fraction)
function qteMinimale(fraction = false) {
  return fraction ? PAS_FRACTION : 1;
}

// Saisie au clavier → quantité à envoyer : la valeur permise, sinon le
// minimum de la pièce (comme Math.max(1, parseInt(x) || 1) le faisait)
function qteOuMinimum(valeur, fraction = false) {
  return lireQte(valeur, fraction) ?? qteMinimale(fraction);
}

// Affichage : « 3 », « 0,5 », « 11,5 », « 1 200 » (virgule décimale, sans
// zéros inutiles, espace pour les milliers comme lib/format.js)
// decimalesMax : 2 pour une ligne de facture qui peut aussi être en heures
// (1,25) ; « - » au lieu de « − » avec pdf (polices standard des PDF)
function formaterQte(q, { decimalesMax = 1, pdf = false } = {}) {
  const f = 10 ** decimalesMax;
  const r = Math.round((Number(q) || 0) * f) / f;
  const decimales = (String(r).split(".")[1] || "").length;
  const texte = nombre(r, decimales);
  return pdf ? texte.replace("−", "-") : texte;
}

// Le stock suffit-il ? (à l'abri des imprécisions de la virgule flottante)
function stockSuffit(stock, besoin) {
  return arrondirQte(stock) >= arrondirQte(besoin);
}

// Montant d'une ligne de pièce (quantité × prix unitaire), arrondi au cent :
// 2,5 × 16,99 $ = 42,48 $. La facture additionne ces montants, pour que ses
// lignes et son total concordent toujours (une quantité au dixième donne
// sinon des fractions de cent : 42,475 $). Retour (quantité négative) :
// arrondi de la même façon, du côté négatif.
function montantLigne(qte, prix) {
  const m = (Number(qte) || 0) * (Number(prix) || 0);
  return (Math.sign(m) * Math.round(Math.abs(m) * 100 + 1e-6)) / 100;
}

// Attributs du champ de quantité d'une pièce (<input type="number">)
function attributsChampQte(fraction = false) {
  return fraction ? { min: PAS_FRACTION, step: PAS_FRACTION, inputMode: "decimal" } : { min: 1, step: 1, inputMode: "numeric" };
}

module.exports = { PAS_FRACTION, QTE_MAX, arrondirQte, lireQte, qteMinimale, qteOuMinimum, formaterQte, stockSuffit, montantLigne, attributsChampQte };
