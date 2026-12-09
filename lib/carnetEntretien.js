// Carnet d'entretien de la Loi 16 (Copropriété → Entretien → Carnet) — côté
// serveur. Calculs purs : lib/carnetCalculs.js ; PDF : carnetEntretienPdf
// (lib/pdfCopro.js).
//
//  - un carnet par bâtiment, ou un pour toute la copropriété quand il n'y a
//    pas de bâtiment (batimentId vide) ;
//  - le carnet note qui l'a préparé (professionnel, ordre, firme) et sa date :
//    la prochaine mise à jour en découle ; le PDF du professionnel se range
//    dans Documents (catégorie « Carnet d'entretien ») ;
//  - ses composantes (état, entretien, durée de vie, remplacement prévu,
//    coût) et l'historique des travaux : les bons de travail terminés du
//    bâtiment, rattachés au besoin à une composante (TravailCopro.composanteId).
import { prisma } from "./prisma";
import { obtenirInfosEntreprise } from "./config";
import { normaliser } from "./copropriete";
import { carnetEntretienPdf } from "./pdfCopro";
import { ORDRES_PROFESSIONNELS, ETATS_COMPOSANTE, CATEGORIES_COMPOSANTES, COMPOSANTES_SUGGEREES } from "./carnetCalculs";

const T = {
  texte: (max = 200) => ({ genre: "texte", max }),
  date: () => ({ genre: "date" }),
  montant: () => ({ genre: "montant" }),
  entier: (min, max) => ({ genre: "entier", min, max }),
  choix: (liste, { vide = false } = {}) => ({ genre: "choix", liste, vide }),
};

const SPECS_CARNET = {
  professionnel: T.texte(160), ordre: T.choix(ORDRES_PROFESSIONNELS, { vide: true }), numeroMembre: T.texte(40), firme: T.texte(160),
  dateCarnet: T.date(), notes: T.texte(8000),
};
const SPECS_COMPOSANTE = {
  nom: T.texte(160), categorie: T.choix(CATEGORIES_COMPOSANTES), emplacement: T.texte(160),
  anneeInstallation: T.entier(1800, 2200), dureeVie: T.entier(1, 200), anneeRemplacement: T.entier(1800, 2300), coutRemplacement: T.montant(),
  etat: T.choix(ETATS_COMPOSANTE), entretienRequis: T.texte(2000), derniereInspection: T.date(), notes: T.texte(4000),
};

const INCLURE_CARNET = {
  composantes: { orderBy: [{ ordre: "asc" }, { creeLe: "asc" }], include: { _count: { select: { travaux: true } } } },
};

// Les carnets, un par bâtiment (ou un pour toute la copropriété), avec les
// travaux terminés de chacun → [{ batiment, carnet | null, travaux, documents }]
export async function chargerCarnets() {
  const [batiments, carnets, travaux, documents] = await Promise.all([
    prisma.batimentCopro.findMany({ select: { id: true, nom: true, adresse: true, ville: true, anneeConstruction: true }, orderBy: { nom: "asc" } }),
    prisma.carnetCopro.findMany({ include: INCLURE_CARNET }),
    prisma.travailCopro.findMany({
      where: { statut: "TERMINE" },
      select: {
        id: true, numero: true, titre: true, categorie: true, dateFin: true, coutReel: true, fondsPrevoyance: true, composanteId: true, emplacement: true,
        batimentId: true, unite: { select: { numero: true, batimentId: true } }, fournisseur: { select: { nom: true } },
      },
      orderBy: { dateFin: { sort: "desc", nulls: "last" } },
    }),
    prisma.documentCopro.findMany({ where: { categorie: "CARNET_ENTRETIEN" }, select: { id: true, titre: true, date: true, batimentId: true, nom: true }, orderBy: { creeLe: "desc" } }),
  ]);
  const groupes = batiments.length ? batiments : [null];
  return groupes.map((b) => {
    const id = b?.id || null;
    const deCeBatiment = (t) => !b || (t.batimentId || t.unite?.batimentId) === id;
    return {
      batiment: b,
      carnet: carnets.find((c) => (c.batimentId || null) === id) || null,
      travaux: travaux.filter(deCeBatiment).map(({ unite, ...t }) => ({ ...t, unite: unite ? { numero: unite.numero } : null })),
      documents: documents.filter((d) => !b || !d.batimentId || d.batimentId === id),
    };
  });
}

// Le carnet d'un bâtiment (ou de toute la copropriété), créé au besoin
async function carnetDe(batimentId) {
  const id = batimentId ? String(batimentId) : null;
  if (id && !(await prisma.batimentCopro.findUnique({ where: { id }, select: { id: true } }))) return null;
  const deja = await prisma.carnetCopro.findFirst({ where: { batimentId: id }, select: { id: true } });
  return deja || prisma.carnetCopro.create({ data: { batimentId: id }, select: { id: true } });
}

// Renseignements du carnet (professionnel, date…) → { carnet } ou { erreur }
export async function enregistrerCarnet(batimentId, entree) {
  const v = normaliser(SPECS_CARNET, entree || {});
  if (v.erreur) return v;
  const c = await carnetDe(batimentId);
  if (!c) return { erreur: "Bâtiment introuvable.", status: 404 };
  if (entree.documentId !== undefined) {
    if (!entree.documentId) v.data.documentId = null;
    else {
      const d = await prisma.documentCopro.findFirst({ where: { id: String(entree.documentId), categorie: "CARNET_ENTRETIEN" }, select: { id: true } });
      if (!d) return { erreur: "Document introuvable (catégorie « Carnet d'entretien »)." };
      v.data.documentId = d.id;
    }
  }
  const carnet = await prisma.carnetCopro.update({ where: { id: c.id }, data: v.data, select: { id: true } });
  return { carnet };
}

// Nouvelle composante, ou plusieurs composantes proposées d'un coup
// (suggestions : [noms de COMPOSANTES_SUGGEREES]) → { ok, ajoutees } ou { erreur }
export async function ajouterComposantes(batimentId, entree) {
  const c = await carnetDe(batimentId);
  if (!c) return { erreur: "Bâtiment introuvable.", status: 404 };
  const nb = await prisma.composanteCopro.count({ where: { carnetId: c.id } });
  if (Array.isArray(entree?.suggestions)) {
    const existantes = new Set((await prisma.composanteCopro.findMany({ where: { carnetId: c.id }, select: { nom: true } })).map((x) => x.nom.toLowerCase()));
    const choisies = COMPOSANTES_SUGGEREES.filter(([nom]) => entree.suggestions.includes(nom) && !existantes.has(nom.toLowerCase()));
    if (choisies.length === 0) return { erreur: "Ces composantes sont déjà au carnet." };
    await prisma.composanteCopro.createMany({
      data: choisies.map(([nom, categorie, dureeVie, entretienRequis], i) => ({ carnetId: c.id, nom, categorie, dureeVie, entretienRequis, ordre: nb + i + 1 })),
    });
    return { ok: true, ajoutees: choisies.length };
  }
  const v = normaliser(SPECS_COMPOSANTE, entree || {});
  if (v.erreur) return v;
  if (!v.data.nom) return { erreur: "Indique le nom de la composante." };
  await prisma.composanteCopro.create({ data: { categorie: "AUTRE", ...v.data, carnetId: c.id, ordre: nb + 1 } });
  return { ok: true, ajoutees: 1 };
}

export async function modifierComposante(id, entree) {
  const comp = await prisma.composanteCopro.findUnique({ where: { id }, select: { id: true } });
  if (!comp) return { erreur: "Composante introuvable.", status: 404 };
  const v = normaliser(SPECS_COMPOSANTE, entree || {});
  if (v.erreur) return v;
  if (v.data.nom === null) return { erreur: "Indique le nom de la composante." };
  await prisma.composanteCopro.update({ where: { id }, data: v.data });
  return { ok: true };
}

export async function supprimerComposante(id) {
  const comp = await prisma.composanteCopro.findUnique({ where: { id }, select: { id: true } });
  if (!comp) return { erreur: "Composante introuvable.", status: 404 };
  await prisma.composanteCopro.delete({ where: { id } });
  return { ok: true };
}

// Le carnet en PDF → { pdf, nomFichier } ou null
export async function carnetPdf(batimentId) {
  const groupes = await chargerCarnets();
  const g = groupes.find((x) => (x.batiment?.id || null) === (batimentId || null));
  if (!g) return null;
  const entreprise = await obtenirInfosEntreprise();
  const pdf = await carnetEntretienPdf(g, entreprise);
  const nom = (g.batiment?.nom || "copropriete").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return { pdf, nomFichier: `Carnet-entretien-${nom}.pdf` };
}
