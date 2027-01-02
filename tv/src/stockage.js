// Tout reste sur la télé : kontrolshop ne reçoit rien qu'il puisse lire.
const P = "kontrolshoptv:";
const lire = (c, d) => { try { const v = localStorage.getItem(P + c); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const rayon = () => ({ masquees: [], cachees: [], tri: "fournisseur", tris: {} });
const ecrire = (c, v) => { try { localStorage.setItem(P + c, JSON.stringify(v)); } catch (e) { /* mémoire pleine : on continue sans garder */ } };

export const REGLAGES = { format: "auto", demarrage: "guide", decalageGuide: 0 };

export const stockage = {
  comptes: () => lire("comptes", []),
  compteActif: () => lire("actif", null),
  choisirCompte: (id) => ecrire("actif", id),
  garderCompte(c) {
    const l = stockage.comptes().filter((x) => x.id !== c.id);
    l.push(c);
    ecrire("comptes", l);
  },
  retirerCompte(id) {
    ecrire("comptes", stockage.comptes().filter((c) => c.id !== id));
    try { localStorage.removeItem(P + "perso:" + id); localStorage.removeItem(P + "ordres:" + id); } catch (e) { /* rien */ }
    cache.retirer(id); cache.retirer("series:" + id);
    if (stockage.compteActif() === id) ecrire("actif", null);
  },
  reglages: () => Object.assign({}, REGLAGES, lire("reglages", {})),
  regler: (c, v) => { const r = stockage.reglages(); r[c] = v; ecrire("reglages", r); },
  // Dernière version de l'appli déjà offerte (src/maj.js)
  majVue: () => lire("maj", null),
  garderMajVue: (v) => ecrire("maj", v),
  // Par abonnement : favoris, catégories masquées, chaînes masquées (cachees), classement, reprises, rappels ;
  // film et serie : ce qui est masqué et le classement de chacun (src/rayon.js), et les séries suivies (src/suivi.js)
  perso: (id) => Object.assign({ favoris: [], videos: [], masquees: [], cachees: [], tri: "fournisseur", tris: {}, positions: {}, rappels: [], derniere: null, film: rayon(), serie: rayon() }, lire("perso:" + id, {})),
  garderPerso: (id, p) => ecrire("perso:" + id, p),
  // Ordre fait à la main, par catégorie : à part, car perso s'écrit à chaque chaîne
  ordres: (id) => lire("ordres:" + id, {}),
  garderOrdres: (id, o) => ecrire("ordres:" + id, o),
};

// Liste des chaînes gardée d'une fois à l'autre : le guide s'ouvre tout de
// suite, puis se met à jour derrière (trop grosse pour localStorage)
function base() {
  return new Promise((ok, non) => {
    if (!window.indexedDB) return non();
    const r = indexedDB.open("kontrolshoptv", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("listes");
    r.onsuccess = () => ok(r.result);
    r.onerror = non;
  });
}
const faire = (mode, f) => base().then((b) => new Promise((ok) => {
  const r = f(b.transaction("listes", mode).objectStore("listes"));
  r.onsuccess = () => ok(r.result);
  r.onerror = () => ok(null);
})).catch(() => null);
export const cache = {
  lire: (id) => faire("readonly", (s) => s.get(id)),
  garder: (id, v) => faire("readwrite", (s) => s.put(v, id)),
  retirer: (id) => faire("readwrite", (s) => s.delete(id)),
};
