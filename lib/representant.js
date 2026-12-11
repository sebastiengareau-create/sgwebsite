// Représentant qui signe pour le locateur : rien quand il porte le même nom
// que le locateur (une personne qui loue en son propre nom), pour que les
// lettres et les cases de signature ne le nomment pas deux fois
// (« Peter Geneus, pour Peter Geneus »). Accents, majuscules, ponctuation et
// espaces confondus. Vérifié par npm run test:immobilier.
const cle = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function memeNom(a, b) {
  const x = cle(a);
  return Boolean(x) && x === cle(b);
}

// representant : le nom inscrit ; noms : le ou les noms du locateur
export function representantDistinct(representant, ...noms) {
  const r = String(representant ?? "").trim();
  if (!r) return "";
  return noms.flat().some((n) => memeNom(r, n)) ? "" : r;
}
