// L'œil de la Vue d'ensemble et des Bons de commande : où sont les montants
// d'une phrase déjà écrite (« 1 240,50 $ », « 4,3 k$ »). Utilisé par
// app/components/Montants.js ; vérifié par npm run test:garage.

const MONTANT = /([−-]?\d(?:[\d\u00a0\u202f ]*\d)?(?:,\d+)?[\u00a0\u202f ]?[kM]?\$)/;
// Ses morceaux, un sur deux est un montant (les impairs)
export const couperMontants = (texte) => String(texte).split(MONTANT);
// Une bulle ou un nom lu à voix haute ne peuvent pas être flous : « ••• $ »
export const cacherMontants = (texte) => couperMontants(texte).map((x, i) => (i % 2 ? "•••\u00a0$" : x)).join("");
