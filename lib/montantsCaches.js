// L'œil de la Vue d'ensemble et des Bons de commande : ce qui s'écrit à la
// place d'un montant quand ils sont cachés. Utilisé par
// app/components/Montants.js ; vérifié par npm run test:garage.

import { argent } from "./format";

const CACHE = "•••\u00a0$";
// Une phrase déjà écrite : ses montants (« 1 240,50 $ », « 4,3 k$ ») cachés
export const cacherMontants = (texte) => (typeof texte === "string" ? texte.replace(/[−-]?\d(?:[\d\u00a0\u202f ]*\d)?(?:,\d+)?[\u00a0\u202f ]?[kM]?\$/g, CACHE) : texte);
// → { cache, argent, texte } : les vrais, ou ceux qui cachent
export const montants = (cache) => ({ cache, argent: cache ? () => CACHE : argent, texte: cache ? cacherMontants : (t) => t });
