// Panier reçu d'une source de pièces (PartsTech, et les prochaines : NAPA
// PROLink, Nexpart…), sans base de données : sa forme commune, le
// fournisseur de l'appli proposé pour chacun de ses fournisseurs, les prix de
// vente proposés et son total. Les connecteurs (lib/paniersFournisseurs.js)
// lisent chacun le format de leur source et rendent cette forme :
//   { fournisseurs: [{ externeId, nom, magasin, pieces: [{ numero, nom, qte,
//     cout, liste, detail, consigne }] }] }
// externeId : l'identifiant du fournisseur chez la source (texte), ou null.
// Vérifié par npm run test:comptabilite.

const texte = (v, max) => String(v ?? "").trim().slice(0, max);
const montant = (v) => {
  const n = typeof v === "string" ? Number(v.replace(",", ".")) : v;
  return typeof n === "number" && Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
};

// Panier gardé en base → forme commune, propre et bornée. Accepte aussi les
// paniers PartsTech reçus avant les connecteurs (partstechId au lieu
// d'externeId).
export function normaliserPanier(panier) {
  const fournisseurs = [];
  for (const g of Array.isArray(panier?.fournisseurs) ? panier.fournisseurs.slice(0, 50) : []) {
    const pieces = (Array.isArray(g?.pieces) ? g.pieces.slice(0, 200) : [])
      .map((p) => ({
        numero: texte(p?.numero, 60),
        nom: texte(p?.nom, 150),
        qte: Number.isInteger(p?.qte) && p.qte > 0 ? Math.min(p.qte, 999) : 1,
        cout: montant(p?.cout),
        liste: montant(p?.liste),
        detail: montant(p?.detail),
        consigne: montant(p?.consigne) || 0,
      }))
      .filter((p) => p.numero);
    if (!pieces.length) continue;
    const brut = g?.externeId ?? g?.partstechId ?? null;
    fournisseurs.push({ externeId: brut === null || brut === "" ? null : texte(brut, 80), nom: texte(g?.nom, 100) || "Fournisseur", magasin: texte(g?.magasin, 100), pieces });
  }
  return { fournisseurs };
}

const cleNom = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// Fournisseur de l'appli proposé pour chaque fournisseur du panier (son id,
// ou "" à choisir) : l'association déjà retenue pour cette source, sinon le
// fournisseur de la commande quand le panier n'en a qu'un et qu'il n'est
// associé à rien d'autre chez cette source, sinon le même nom.
// liens : [{ externeId, fournisseurId }] de cette source
export function associationsProposees(groupes, fournisseurs, { commande = null, liens = [] } = {}) {
  const parExterne = new Map(liens.map((l) => [String(l.externeId), l.fournisseurId]));
  const actifs = new Set(fournisseurs.map((f) => f.id));
  const commandeDejaLiee = commande && liens.some((l) => l.fournisseurId === commande.fournisseurId);
  return groupes.map((g) => {
    const lie = g.externeId != null ? parExterne.get(String(g.externeId)) : null;
    if (lie && actifs.has(lie)) return lie;
    if (commande && groupes.length === 1 && !commandeDejaLiee) return commande.fournisseurId;
    const nom = cleNom(g.nom);
    return fournisseurs.find((f) => cleNom(f.nom) === nom)?.id || "";
  });
}

// Prix de vente proposé pour chaque pièce du panier, par « i-j » : le prix
// de détail donné par la source, sinon le coût à la marge du profil
// (margePrixVente), sinon "" (à saisir)
export function prixVenteProposes(groupes, marge = null) {
  const out = {};
  groupes.forEach((g, i) => g.pieces.forEach((p, j) => {
    out[`${i}-${j}`] = p.detail != null
      ? p.detail.toFixed(2)
      : marge != null && p.cout != null && marge < 100 ? (p.cout / (1 - marge / 100)).toFixed(2) : "";
  }));
  return out;
}

// Coût total du panier avant taxes (sans consignes) et nombre de pièces
export function totalPanier(groupes) {
  let total = 0;
  let pieces = 0;
  for (const g of groupes) for (const p of g.pieces) { total += (p.cout || 0) * p.qte; pieces += p.qte; }
  return { total: Math.round(total * 100) / 100, pieces };
}
