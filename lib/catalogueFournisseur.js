// Liste de prix d'un fournisseur, sans base de données : les colonnes
// reconnues dans son fichier Excel ou CSV, les articles qu'on en tire, ce
// qui change d'une liste à l'autre (nouveaux, hausses, baisses, retirés) et
// les pièces de l'inventaire qu'elle touche — leur coûtant chez ce
// fournisseur. Lu par POST /api/fournisseurs/[id]/catalogue (aperçu, puis
// appliquer) ; cherché depuis une commande en brouillon et les pièces hors
// inventaire d'un bon. Vérifié par npm run test:comptabilite.

// En-têtes reconnus (sans accents ni casse), comme l'import d'inventaire
export const ALIAS_CATALOGUE = {
  numero: [
    "numero", "no", "no piece", "numero piece", "numero de piece", "no article", "numero article", "code article", "code produit", "code",
    "sku", "part number", "part no", "part", "item", "item number", "item no", "product code", "reference", "ref", "numero fournisseur", "no fournisseur",
  ],
  description: ["description", "nom", "article", "produit", "designation", "libelle", "name", "product", "item description", "product description", "desc"],
  coutant: [
    "coutant", "cout", "prix coutant", "cout unitaire", "prix net", "net", "prix marchand", "prix garage", "prix dealer", "dealer", "dealer price",
    "dealer cost", "cost", "unit cost", "net price", "your price", "votre prix", "prix distributeur", "jobber", "prix achat", "prix d achat", "wholesale",
  ],
  prixSuggere: [
    "pdsf", "prix suggere", "prix de detail", "prix detail", "prix de liste", "prix liste", "msrp", "retail", "retail price", "list", "list price",
    "suggested retail", "prix public", "prix client",
  ],
  codeBarre: ["code barre", "code barres", "code-barre", "code-barres", "codebarre", "upc", "ean", "barcode", "gtin"],
  marque: ["marque", "brand", "fabricant", "manufacturer", "mfr", "line", "ligne de produit"],
};

// « 12,50 $ », « $1,234.56 », « 1 234,56 » → nombre ; vide ou illisible → null
export function versNombre(texte) {
  if (texte === undefined || texte === null || texte === "") return null;
  if (typeof texte === "number") return Number.isFinite(texte) ? texte : null;
  let t = String(texte).replace(/[^0-9.,\-]/g, "");
  if (t.includes(",") && t.includes(".")) {
    t = t.lastIndexOf(",") > t.lastIndexOf(".") ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
  } else {
    t = t.replace(",", ".");
  }
  if (!/\d/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

// Clé d'un numéro : majuscules, sans espaces, tirets, points ni barres —
// « lf-3973 », « LF 3973 » et « LF3973 » sont le même article
export const cleNumero = (numero) => String(numero || "").toUpperCase().replace(/[^A-Z0-9]/g, "");

const r2 = (n) => Math.round(n * 100) / 100;
export const MAX_ARTICLES = 100000;

// Lignes lues du fichier ({ numero, description, coutant, prixSuggere,
// codeBarre, marque } en texte, avec leur numéro de ligne) → articles
// propres. Un numéro en double garde sa dernière ligne.
// → { articles: [{ numero, numeroCle, description, coutant, prixSuggere, codeBarre, marque }], ignores: [{ ligne, raison }], doublons }
export function lireArticles(lignes) {
  const parCle = new Map();
  const ignores = [];
  let doublons = 0;
  for (const l of lignes) {
    const numero = String(l.numero ?? "").trim().slice(0, 60);
    const numeroCle = cleNumero(numero);
    if (!numeroCle) { if (Object.values(l).some((v) => v && v !== l.ligne)) ignores.push({ ligne: l.ligne, raison: "sans numéro" }); continue; }
    const coutant = versNombre(l.coutant);
    const prixSuggere = versNombre(l.prixSuggere);
    if (coutant !== null && coutant < 0) { ignores.push({ ligne: l.ligne, raison: "coûtant négatif" }); continue; }
    // UPC de 12 chiffres dont Excel a mangé le zéro de tête : on le remet
    let codeBarre = String(l.codeBarre ?? "").replace(/\s+/g, "");
    if (/^\d{11}$/.test(codeBarre)) codeBarre = `0${codeBarre}`;
    const article = {
      numero,
      numeroCle,
      description: String(l.description ?? "").trim().slice(0, 200) || numero,
      coutant: coutant === null ? null : r2(coutant),
      prixSuggere: prixSuggere === null || prixSuggere <= 0 ? null : r2(prixSuggere),
      codeBarre: /^\d{8,14}$/.test(codeBarre) ? codeBarre : null,
      marque: String(l.marque ?? "").trim().slice(0, 60) || null,
    };
    if (parCle.has(numeroCle)) doublons += 1;
    parCle.set(numeroCle, article);
  }
  return { articles: [...parCle.values()], ignores, doublons };
}

// Ce qui change d'une liste à l'autre. anciens : les articles déjà au
// catalogue ({ numeroCle, numero, description, coutant }).
// → { nouveaux: n, hausses: [{ numero, description, avant, apres, ecart }], baisses: […], inchanges: n, retires: [{ numero, description }] }
// (ecart en %, à une décimale ; les plus grosses variations d'abord)
export function comparerCatalogue(articles, anciens) {
  const avant = new Map(anciens.map((a) => [a.numeroCle, a]));
  const vus = new Set();
  let nouveaux = 0;
  let inchanges = 0;
  const hausses = [];
  const baisses = [];
  for (const a of articles) {
    vus.add(a.numeroCle);
    const ancien = avant.get(a.numeroCle);
    if (!ancien) { nouveaux += 1; continue; }
    if (ancien.coutant == null || a.coutant == null || Math.abs(ancien.coutant - a.coutant) < 0.005) { inchanges += 1; continue; }
    const ecart = ancien.coutant > 0 ? Math.round(((a.coutant - ancien.coutant) / ancien.coutant) * 1000) / 10 : null;
    const ligne = { numero: a.numero, description: a.description, avant: ancien.coutant, apres: a.coutant, ecart };
    (a.coutant > ancien.coutant ? hausses : baisses).push(ligne);
  }
  const grosseur = (x) => Math.abs(x.ecart ?? 0);
  hausses.sort((x, y) => grosseur(y) - grosseur(x));
  baisses.sort((x, y) => grosseur(y) - grosseur(x));
  const retires = anciens.filter((a) => !vus.has(a.numeroCle)).map((a) => ({ numero: a.numero, description: a.description }));
  return { nouveaux, hausses, baisses, inchanges, retires };
}

// Pièces de l'inventaire que la liste touche. pieces : [{ id, nom, numero,
// codeBarre, autresNumeros, lien: { id, numeroFournisseur, coutant } | null }]
// — lien : sa fiche chez ce fournisseur. Une pièce correspond par son numéro
// chez ce fournisseur d'abord, sinon par son numéro, un autre numéro ou son
// code-barres. → [{ pieceId, nom, numero, lienId, numeroArticle, avant, apres, nouveauLien }]
// seulement celles dont le coûtant change ou qui gagnent un lien
export function piecesTouchees(articles, pieces) {
  const parCle = new Map(articles.map((a) => [a.numeroCle, a]));
  const parCode = new Map(articles.filter((a) => a.codeBarre).map((a) => [a.codeBarre, a]));
  const prises = new Set(); // un article ne se lie qu'à une pièce
  const out = [];
  const trouver = (p) => {
    if (p.lien?.numeroFournisseur) {
      const a = parCle.get(cleNumero(p.lien.numeroFournisseur));
      if (a) return a;
    }
    for (const n of [p.numero, ...(p.autresNumeros || [])]) {
      const a = parCle.get(cleNumero(n));
      if (a) return a;
    }
    return p.codeBarre ? parCode.get(p.codeBarre) || null : null;
  };
  for (const p of pieces) {
    const a = trouver(p);
    if (!a || prises.has(a.numeroCle) || a.coutant == null) continue;
    prises.add(a.numeroCle);
    const avant = p.lien?.coutant ?? null;
    const nouveauLien = !p.lien;
    if (!nouveauLien && avant != null && Math.abs(avant - a.coutant) < 0.005) continue;
    out.push({ pieceId: p.id, nom: p.nom, numero: p.numero, lienId: p.lien?.id || null, numeroArticle: a.numero, avant, apres: a.coutant, nouveauLien });
  }
  return out;
}

// Prix de vente proposé pour une pièce tirée de la liste : le prix suggéré
// du fournisseur, sinon le coûtant à la marge du profil (margePrixVente),
// sinon rien (à saisir)
export function prixVenteArticle(article, marge = null) {
  if (article.prixSuggere > 0) return article.prixSuggere;
  if (marge != null && article.coutant != null && marge < 100) return r2(article.coutant / (1 - marge / 100));
  return null;
}

// Filtre Prisma d'une recherche dans les listes de prix : le numéro (sans
// tirets ni espaces) ou tous les mots de la description
export function filtreRecherche(q) {
  const cle = cleNumero(q);
  const mots = q.split(/\s+/).filter((m) => m.length >= 2).slice(0, 5);
  const ou = [];
  if (cle.length >= 2) ou.push({ numeroCle: { contains: cle } });
  if (mots.length) ou.push({ AND: mots.map((m) => ({ description: { contains: m, mode: "insensitive" } })) });
  return ou.length ? { OR: ou } : {};
}
