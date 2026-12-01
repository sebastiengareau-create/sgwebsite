// Paniers des sources de pièces (« punchout ») : depuis une commande en
// brouillon, l'employé ouvre le catalogue d'une source (PartsTech
// aujourd'hui ; NAPA PROLink, Nexpart… quand leurs ententes seront signées),
// y choisit ses pièces, et la source renvoie le panier à une adresse secrète
// de l'appli. Il s'ajoute ensuite aux commandes, chaque fournisseur du
// panier associé à un fournisseur de l'appli (association retenue).
//
// Ajouter une source = ajouter un connecteur à CONNECTEURS :
//   source, nom, icone ; offert() — offert par le profil ; lireConfig() →
//   { actif, aide } ; consigne — ce que l'employé fait chez la source ;
//   ouvrirSession({ numeroPiece, poNumber, callbackUrl, returnUrl }) →
//   { sessionId, redirectUrl } ; lireRetour(brut, session) → { panier } ou
//   { erreur } (panier dans la forme commune de lib/panierFournisseur.js) ;
//   dureeSessionMs.
// Les sessions : table SessionPanier ; les associations : LienFournisseurExterne.
import crypto from "crypto";
import { prisma } from "./prisma";
import { CLIENT } from "./client";
import * as partstech from "./partstech";
import { normaliserPanier } from "./panierFournisseur";
import { ajouterACommande, trouverPieceParNumero, pieceDepuisRecherche } from "./brouillonsCommande";
import { prochainNumeroFournisseur } from "./numerotation";

export const CONNECTEURS = {
  partstech: {
    source: "partstech",
    nom: "PartsTech",
    icone: "🔌",
    offert: () => !!CLIENT.partstech,
    async lireConfig() {
      const c = await partstech.lireConfig();
      return {
        actif: c.actif,
        aide: c.actif ? "" : !c.partenaire
          ? "identifiants partenaire manquants (variables PARTSTECH_PARTNER_ID et PARTSTECH_PARTNER_KEY sur Railway)"
          : "entre l'utilisateur et la clé API du garage dans Paramètres → PartsTech",
      };
    },
    consigne: "Choisis le véhicule et les pièces chez PartsTech, puis « Submit Quote » : le panier revient ici.",
    ouvrirSession: partstech.ouvrirSession,
    // Sans callbackOrderUrl, PartsTech n'offre que « Submit Quote »
    lireRetour(brut, session) {
      let corps;
      try { corps = JSON.parse(brut); } catch { return { erreur: "Invalid JSON", status: 400 }; }
      if (session.sessionId && corps.sessionId !== session.sessionId) return { erreur: "Session mismatch", status: 400 };
      if (corps.action && corps.action !== "SUBMIT_QUOTE") return { erreur: "Only quotes are accepted", status: 400 };
      return { panier: partstech.lirePanier(corps) };
    },
    dureeSessionMs: partstech.DUREE_SESSION_MS,
  },
};

export const connecteur = (source) => (Object.hasOwn(CONNECTEURS, source) ? CONNECTEURS[source] : null);

// Sources offertes dans cette installation, et si elles sont prêtes :
// [{ source, nom, icone, actif, aide, consigne }]
export async function etatConnecteurs() {
  const offerts = Object.values(CONNECTEURS).filter((c) => c.offert());
  return Promise.all(offerts.map(async (c) => {
    const config = await c.lireConfig();
    return { source: c.source, nom: c.nom, icone: c.icone, actif: config.actif, aide: config.aide, consigne: c.consigne };
  }));
}

// Ouvre une session chez la source pour cette commande en brouillon
// → { redirectUrl } ou { erreur, status }
export async function ouvrirPanier({ source, commandeId, numeroPiece, creePar }) {
  const c = connecteur(source);
  if (!c || !c.offert()) return { erreur: "Cette source de pièces n'est pas offerte dans cette installation.", status: 404 };
  const commande = await prisma.commandeFournisseur.findUnique({ where: { id: commandeId } });
  if (!commande) return { erreur: "Commande introuvable.", status: 404 };
  if (commande.statut !== "BROUILLON") return { erreur: `${c.nom} ajoute seulement à une commande en brouillon.`, status: 409 };
  // La source doit pouvoir joindre l'appli : son adresse publique
  const base = (process.env.APP_URL || "").replace(/\/+$/, "");
  if (!/^https?:\/\//.test(base)) return { erreur: "Adresse publique de l'appli manquante (variable APP_URL).", status: 500 };

  const jeton = crypto.randomBytes(24).toString("hex");
  const session = await prisma.sessionPanier.create({ data: { source, jeton, commandeId, creePar: creePar || null } });
  try {
    const { sessionId, redirectUrl } = await c.ouvrirSession({
      numeroPiece,
      poNumber: commande.numero,
      callbackUrl: `${base}/api/paniers/${source}/${jeton}`,
      returnUrl: `${base}/secretaire/inventaire/commandes/${commande.id}?panier=${session.id}`,
    });
    await prisma.sessionPanier.update({ where: { id: session.id }, data: { sessionId: sessionId || null } });
    return { redirectUrl };
  } catch (e) {
    await prisma.sessionPanier.delete({ where: { id: session.id } });
    return { erreur: e.message, status: 502 };
  }
}

const TAILLE_MAX = 1_000_000;

// Panier renvoyé par la source à son adresse secrète (sans connexion : seul
// le jeton l'autorise). Seulement stocké ; un nouvel envoi remplace le
// précédent. → { status, corps } (réponse à la source)
export async function recevoirPanier(source, jeton, request) {
  const session = await prisma.sessionPanier.findUnique({ where: { jeton: String(jeton || "") } });
  const c = connecteur(source);
  if (!session || !c || session.source !== source) return { status: 404, corps: { error: "Unknown session" } };
  if (session.importeLe) return { status: 409, corps: { error: "Cart already imported" } };
  if (Date.now() - session.creeLe.getTime() > c.dureeSessionMs) return { status: 410, corps: { error: "Session expired" } };
  const brut = await request.text();
  if (brut.length > TAILLE_MAX) return { status: 413, corps: { error: "Payload too large" } };
  const lu = c.lireRetour(brut, session);
  if (lu.erreur) return { status: lu.status || 400, corps: { error: lu.erreur } };
  await prisma.sessionPanier.update({ where: { id: session.id }, data: { panier: normaliserPanier(lu.panier), recuLe: new Date() } });
  return { status: 200, corps: { ok: true } };
}

// Paniers reçus d'une commande, pas encore ajoutés, et la session d'où l'on
// revient si son panier n'est pas encore arrivé
export async function paniersDeCommande(commandeId, sessionRetour = null) {
  const sessions = await prisma.sessionPanier.findMany({ where: { commandeId, importeLe: null }, orderBy: { creeLe: "asc" } });
  const liens = await prisma.lienFournisseurExterne.findMany({ where: { source: { in: [...new Set(sessions.map((s) => s.source))] } } });
  const recus = sessions.filter((s) => s.recuLe && s.panier).map((s) => ({
    id: s.id, source: s.source, nom: connecteur(s.source)?.nom || s.source, icone: connecteur(s.source)?.icone || "🔌",
    panier: normaliserPanier(s.panier), recuLe: s.recuLe,
    liens: liens.filter((l) => l.source === s.source).map((l) => ({ externeId: l.externeId, fournisseurId: l.fournisseurId })),
  }));
  const attente = sessions.find((s) => s.id === sessionRetour && !s.recuLe);
  return { recus, attente: attente ? { source: attente.source, nom: connecteur(attente.source)?.nom || attente.source } : null };
}

// Ajoute un panier reçu : chaque fournisseur du panier est associé (choix de
// l'employé) à un fournisseur de l'appli, ou en crée un ; ses pièces vont
// dans cette commande si c'est son fournisseur (encore en brouillon), sinon
// dans le brouillon de leur fournisseur. Fiche trouvée par le numéro, sinon
// créée au prix de vente donné. choix : [{ fournisseurId } | { creer: true }]
// (un par fournisseur du panier) ; prixVente : { "<i>-<j>": "12.34" }.
// → { resultats } ou { erreur, status }
export async function ajouterPanier({ panierId, commandeId, choix = [], prixVente = {}, creePar }) {
  const session = await prisma.sessionPanier.findUnique({ where: { id: panierId }, include: { commande: true } });
  if (!session || session.commandeId !== commandeId) return { erreur: "Panier introuvable.", status: 404 };
  if (session.importeLe) return { erreur: "Ce panier a déjà été ajouté.", status: 409 };
  const groupes = normaliserPanier(session.panier).fournisseurs;
  if (!groupes.length) return { erreur: "Le panier est vide.", status: 400 };
  const nomSource = connecteur(session.source)?.nom || session.source;

  // Vérifications avant de toucher à quoi que ce soit
  const cibles = [];
  for (let i = 0; i < groupes.length; i++) {
    const c = choix[i] || {};
    if (c.creer) { cibles.push({ creer: true }); continue; }
    const f = c.fournisseurId ? await prisma.fournisseur.findUnique({ where: { id: c.fournisseurId } }) : null;
    if (!f || !f.actif) return { erreur: `Choisis le fournisseur de l'appli qui correspond à « ${groupes[i].nom} ».`, status: 400 };
    cibles.push({ fournisseur: f });
  }
  const manquants = [];
  for (let i = 0; i < groupes.length; i++) {
    for (let j = 0; j < groupes[i].pieces.length; j++) {
      const p = groupes[i].pieces[j];
      const existante = await trouverPieceParNumero(cibles[i].fournisseur?.id, p.numero);
      if (existante && !existante.actif) return { erreur: `Le numéro ${p.numero} est celui de « ${existante.nom} », désactivée dans l'inventaire — réactive-la d'abord.`, status: 409 };
      if (!existante && !(Number(String(prixVente[`${i}-${j}`] ?? "").replace(",", ".")) > 0)) manquants.push(p.numero);
    }
  }
  if (manquants.length) return { erreur: `Indique le prix de vente des nouvelles pièces : ${manquants.join(", ")}.`, status: 400 };

  const resultats = [];
  for (let i = 0; i < groupes.length; i++) {
    const groupe = groupes[i];
    let fournisseur = cibles[i].fournisseur;
    if (cibles[i].creer) fournisseur = await prisma.fournisseur.create({ data: { numero: await prochainNumeroFournisseur(), nom: groupe.nom } });
    // Association retenue pour les prochains paniers (déplacée si un autre
    // fournisseur l'avait)
    if (groupe.externeId != null) {
      await prisma.lienFournisseurExterne.upsert({
        where: { source_externeId: { source: session.source, externeId: groupe.externeId } },
        create: { source: session.source, externeId: groupe.externeId, fournisseurId: fournisseur.id },
        update: { fournisseurId: fournisseur.id },
      });
    }

    const lignes = [];
    for (let j = 0; j < groupe.pieces.length; j++) {
      const p = groupe.pieces[j];
      const trouvee = await pieceDepuisRecherche({ fournisseurId: fournisseur.id, numero: p.numero, nom: p.nom, cout: p.cout, prixVente: prixVente[`${i}-${j}`] });
      if (trouvee.erreur) return { erreur: trouvee.erreur, status: trouvee.status };
      lignes.push({ pieceId: trouvee.piece.id, qte: p.qte, coutUnitaire: p.cout ?? undefined, numeroFournisseur: p.numero });
    }
    const dansCetteCommande = fournisseur.id === session.commande.fournisseurId && session.commande.statut === "BROUILLON";
    const commande = await ajouterACommande({
      fournisseurId: fournisseur.id,
      lignes,
      commandeId: dansCetteCommande ? session.commandeId : undefined,
      ajouterAuBrouillon: true,
      note: `Panier ${nomSource} (depuis ${session.commande.numero})`,
      creePar,
    });
    resultats.push({ fournisseur: fournisseur.nom, commandeId: commande.id, numero: commande.numero, pieces: lignes.length, dansCetteCommande });
  }

  await prisma.sessionPanier.update({ where: { id: session.id }, data: { importeLe: new Date() } });
  return { resultats };
}

// « Ignorer ce panier »
export async function ignorerPanier({ panierId, commandeId }) {
  const session = await prisma.sessionPanier.findUnique({ where: { id: panierId } });
  if (!session || session.commandeId !== commandeId) return { erreur: "Panier introuvable.", status: 404 };
  if (session.importeLe) return { erreur: "Ce panier a déjà été ajouté.", status: 409 };
  await prisma.sessionPanier.delete({ where: { id: session.id } });
  return { ok: true };
}
