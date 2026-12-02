// Mémos internes de l'Immobilier et de la Copropriété (MemoGestion) : le
// fil de notes datées des administrateurs sur un locataire ou un
// copropriétaire, un logement ou une unité, un immeuble ou un bâtiment, un
// bail, une réparation ou une demande. Calculs sans base de données :
// lib/memosCalculs.js.
//
//   - Un mémo se rattache à une ou plusieurs fiches ; ses « parents » s'y
//     ajoutent tout seuls (etendreLiens : le logement, le bail en cours et
//     l'immeuble d'un locataire ; l'unité et le bâtiment d'un
//     copropriétaire…), si bien qu'il paraît aussi sur leur fiche.
//   - Toujours modifiable ; « confidentiel » : gérants seulement. Jamais lu
//     par les portails.
//   - Rappel à une date pour un administrateur : dans la cloche le jour venu
//     (verifierRappelsMemos, chaque heure de 7 h à 21 h, une seule fois) et
//     dans « À faire » jusqu'à ce qu'il soit marqué « Fait ».
//   - Appeler, Texto, Courriel : chaque envoi est noté dans le fil
//     (envoyerEtNoter) — texto par Twilio si les textos automatiques
//     envoient de l'appli, courriel par l'appli si l'envoi est configuré ;
//     sinon Messages ou le courriel du téléphone, noté quand même.

import { prisma } from "./prisma";
import { obtenirSession, estGerantOuDev, aAccesSection } from "./auth";
import { immobilierActif, peutGererImmo } from "./immobilier";
import { coproprieteActive, peutGererCopro } from "./copropriete";
import { nomLogement } from "./immobilierCalculs";
import {
  TYPES_MEMO, TYPES_LIEN, MODULES_MEMO, lienValide, estPersonne, hrefLien, dateRappel, jourQuebec, texteJournal, fusionnerLiens, resumeMemo, accueilMemos,
  personnaliser, resumeResultats, rappelsParFiche,
} from "./memosCalculs";

const SECTION = { IMMO: "immobilier", COPRO: "copropriete" };
const LONGUEUR_MAX = 5000;

// Session si elle peut gérer ce module, sinon null
export async function sessionMemos(module) {
  if (!MODULES_MEMO.includes(module)) return null;
  const session = await obtenirSession();
  if (!session) return null;
  const peut = module === "IMMO" ? await peutGererImmo(session) : await peutGererCopro(session);
  return peut ? session : null;
}

const filtreConfidentiel = (session) => (estGerantOuDev(session) ? {} : { confidentiel: false });

// ---------- Fiches rattachées : nom, coordonnées et lieu ----------

// Pour chaque lien : { libelle, telephone, courriel, lieuId } lus sur sa
// fiche (null si elle n'existe plus). Clé : « TYPE:id ».
async function fichesDesLiens(module, liens) {
  const ids = {};
  for (const l of liens) (ids[l.type] ||= new Set()).add(l.cibleId);
  const liste = (type) => [...(ids[type] || [])];
  const out = {};
  const mettre = (type, id, v) => { out[`${type}:${id}`] = v; };
  if (module === "IMMO") {
    const [locataires, logements, immeubles, baux, reparations] = await Promise.all([
      liste("LOCATAIRE").length ? prisma.locataireImmo.findMany({ where: { id: { in: liste("LOCATAIRE") } }, select: { id: true, nom: true, telephone: true, courriel: true } }) : [],
      liste("LOGEMENT").length ? prisma.logementImmo.findMany({ where: { id: { in: liste("LOGEMENT") } }, select: { id: true, numero: true, type: true, immeubleId: true, immeuble: { select: { nom: true } } } }) : [],
      liste("IMMEUBLE").length ? prisma.immeubleImmo.findMany({ where: { id: { in: liste("IMMEUBLE") } }, select: { id: true, nom: true } }) : [],
      liste("BAIL").length ? prisma.bailImmo.findMany({ where: { id: { in: liste("BAIL") } }, select: { id: true, logement: { select: { numero: true, type: true, immeubleId: true } } } }) : [],
      liste("REPARATION").length ? prisma.reparationImmo.findMany({ where: { id: { in: liste("REPARATION") } }, select: { id: true, numero: true, titre: true, immeubleId: true } }) : [],
    ]);
    for (const x of locataires) mettre("LOCATAIRE", x.id, { libelle: x.nom, telephone: x.telephone, courriel: x.courriel });
    for (const x of logements) mettre("LOGEMENT", x.id, { libelle: `${x.immeuble.nom} · ${nomLogement(x)}`, lieuId: x.immeubleId });
    for (const x of immeubles) mettre("IMMEUBLE", x.id, { libelle: x.nom, lieuId: x.id });
    for (const x of baux) mettre("BAIL", x.id, { libelle: `Bail · ${nomLogement(x.logement)}`, lieuId: x.logement.immeubleId });
    for (const x of reparations) mettre("REPARATION", x.id, { libelle: `${x.numero} · ${x.titre}`, lieuId: x.immeubleId });
  } else {
    const [coproprietaires, occupants, unites, batiments, demandes] = await Promise.all([
      liste("COPROPRIETAIRE").length ? prisma.coproprietaireCopro.findMany({ where: { id: { in: liste("COPROPRIETAIRE") } }, select: { id: true, nom: true, telephone: true, courriel: true } }) : [],
      liste("OCCUPANT").length ? prisma.occupantCopro.findMany({ where: { id: { in: liste("OCCUPANT") } }, select: { id: true, nom: true, telephone: true, courriel: true, uniteId: true, unite: { select: { batimentId: true } } } }) : [],
      liste("UNITE").length ? prisma.uniteCopro.findMany({ where: { id: { in: liste("UNITE") } }, select: { id: true, numero: true, batimentId: true, batiment: { select: { nom: true } } } }) : [],
      liste("BATIMENT").length ? prisma.batimentCopro.findMany({ where: { id: { in: liste("BATIMENT") } }, select: { id: true, nom: true } }) : [],
      liste("DEMANDE").length ? prisma.demandeCopro.findMany({ where: { id: { in: liste("DEMANDE") } }, select: { id: true, numero: true, titre: true, batimentId: true } }) : [],
    ]);
    for (const x of coproprietaires) mettre("COPROPRIETAIRE", x.id, { libelle: x.nom, telephone: x.telephone, courriel: x.courriel });
    for (const x of occupants) mettre("OCCUPANT", x.id, { libelle: x.nom, telephone: x.telephone, courriel: x.courriel, lieuId: x.unite?.batimentId || null });
    for (const x of unites) mettre("UNITE", x.id, { libelle: `${x.batiment ? `${x.batiment.nom} · ` : ""}Unité ${x.numero}`, lieuId: x.batimentId });
    for (const x of batiments) mettre("BATIMENT", x.id, { libelle: x.nom, lieuId: x.id });
    for (const x of demandes) mettre("DEMANDE", x.id, { libelle: `${x.numero} · ${x.titre}`, lieuId: x.batimentId });
  }
  return out;
}

// Mémos prêts pour l'écran : liens avec le nom à jour, coordonnées et lien
// de la fiche ; lieux : { « TYPE:id »: immeubleId | batimentId }
async function enrichir(module, memos) {
  const fiches = await fichesDesLiens(module, memos.flatMap((m) => m.liens));
  const lieux = {};
  for (const [cle, f] of Object.entries(fiches)) if (f.lieuId) lieux[cle] = f.lieuId;
  const liste = memos.map((m) => ({
    ...m,
    liens: m.liens.map((l) => {
      const f = fiches[`${l.type}:${l.cibleId}`];
      return {
        type: l.type, cibleId: l.cibleId, libelle: f?.libelle || l.libelle || TYPES_LIEN[module][l.type]?.label, retire: !f,
        telephone: f?.telephone || null, courriel: f?.courriel || null, href: f ? hrefLien(module, l) : null, lieuId: f?.lieuId || null,
      };
    }),
  }));
  return { memos: liste, lieux };
}

const INCLURE = { liens: { select: { type: true, cibleId: true, libelle: true } } };

// ---------- Liens « parents » ajoutés tout seuls ----------

// Pour chaque lien, ceux de ses fiches parentes (jamais les « frères » : un
// mémo sur un colocataire ne va pas sur la fiche de l'autre)
export async function etendreLiens(module, liens) {
  const ajouts = [];
  for (const l of liens) {
    if (module === "IMMO") {
      if (l.type === "LOCATAIRE") {
        const baux = await prisma.bailImmo.findMany({ where: { statut: "ACTIF", locataires: { some: { id: l.cibleId } } }, select: { id: true, logementId: true, logement: { select: { immeubleId: true } } } });
        for (const b of baux) ajouts.push({ type: "BAIL", cibleId: b.id }, { type: "LOGEMENT", cibleId: b.logementId }, { type: "IMMEUBLE", cibleId: b.logement.immeubleId });
      } else if (l.type === "BAIL") {
        const b = await prisma.bailImmo.findUnique({ where: { id: l.cibleId }, select: { logementId: true, logement: { select: { immeubleId: true } } } });
        if (b) ajouts.push({ type: "LOGEMENT", cibleId: b.logementId }, { type: "IMMEUBLE", cibleId: b.logement.immeubleId });
      } else if (l.type === "LOGEMENT") {
        const x = await prisma.logementImmo.findUnique({ where: { id: l.cibleId }, select: { immeubleId: true } });
        if (x) ajouts.push({ type: "IMMEUBLE", cibleId: x.immeubleId });
      } else if (l.type === "REPARATION") {
        const r = await prisma.reparationImmo.findUnique({ where: { id: l.cibleId }, select: { immeubleId: true, logementId: true } });
        if (r?.logementId) ajouts.push({ type: "LOGEMENT", cibleId: r.logementId });
        if (r?.immeubleId) ajouts.push({ type: "IMMEUBLE", cibleId: r.immeubleId });
      }
    } else {
      if (l.type === "COPROPRIETAIRE") {
        const p = await prisma.proprieteCopro.findMany({ where: { coproprietaireId: l.cibleId, dateFin: null }, select: { uniteId: true, unite: { select: { batimentId: true } } } });
        for (const x of p) ajouts.push({ type: "UNITE", cibleId: x.uniteId }, ...(x.unite.batimentId ? [{ type: "BATIMENT", cibleId: x.unite.batimentId }] : []));
      } else if (l.type === "OCCUPANT") {
        const o = await prisma.occupantCopro.findUnique({ where: { id: l.cibleId }, select: { uniteId: true, unite: { select: { batimentId: true } } } });
        if (o) ajouts.push({ type: "UNITE", cibleId: o.uniteId }, ...(o.unite.batimentId ? [{ type: "BATIMENT", cibleId: o.unite.batimentId }] : []));
      } else if (l.type === "UNITE") {
        const u = await prisma.uniteCopro.findUnique({ where: { id: l.cibleId }, select: { batimentId: true } });
        if (u?.batimentId) ajouts.push({ type: "BATIMENT", cibleId: u.batimentId });
      } else if (l.type === "DEMANDE") {
        const d = await prisma.demandeCopro.findUnique({ where: { id: l.cibleId }, select: { uniteId: true, batimentId: true } });
        if (d?.uniteId) ajouts.push({ type: "UNITE", cibleId: d.uniteId });
        if (d?.batimentId) ajouts.push({ type: "BATIMENT", cibleId: d.batimentId });
      }
    }
  }
  return fusionnerLiens(liens, ajouts);
}

// Liens reçus de l'écran : types du module et fiches qui existent, avec
// leur nom au moment du lien
async function liensValides(module, entree) {
  const bruts = fusionnerLiens((Array.isArray(entree) ? entree : []).filter((l) => lienValide(module, l?.type)).map((l) => ({ type: l.type, cibleId: String(l.cibleId || "") })));
  const fiches = await fichesDesLiens(module, bruts);
  return bruts.filter((l) => fiches[`${l.type}:${l.cibleId}`]).map((l) => ({ ...l, libelle: fiches[`${l.type}:${l.cibleId}`].libelle }));
}

// ---------- Lecture ----------

// Fil d'une fiche : les mémos rattachés à { type, id }
export async function memosDe(module, cible, session) {
  const memos = await prisma.memoGestion.findMany({
    where: { module, ...filtreConfidentiel(session), liens: { some: { type: cible.type, cibleId: cible.id } } },
    include: INCLURE, orderBy: { creeLe: "desc" }, take: 300,
  });
  return (await enrichir(module, memos)).memos;
}

// Tous les mémos du module (page Mémos), les plus récents d'abord
export async function tousLesMemos(module, session, { take = 1000 } = {}) {
  const memos = await prisma.memoGestion.findMany({ where: { module, ...filtreConfidentiel(session) }, include: INCLURE, orderBy: { creeLe: "desc" }, take });
  return enrichir(module, memos);
}

// Rappels dus (aujourd'hui ou en retard, pas faits), pour « À faire »
export async function rappelsDus(module, session) {
  const memos = await prisma.memoGestion.findMany({
    where: { module, ...filtreConfidentiel(session), faitLe: null, rappelLe: { lte: dateRappel(jourQuebec()) } },
    include: INCLURE, orderBy: { rappelLe: "asc" }, take: 50,
  });
  return (await enrichir(module, memos)).memos;
}

// Administrateurs qui peuvent recevoir un rappel : comptes actifs qui ont
// accès à la section du module
export async function administrateurs(module) {
  const employes = await prisma.user.findMany({ where: { actif: true }, select: { id: true, nom: true, role: true }, orderBy: { nom: "asc" } });
  const roles = [...new Set(employes.map((e) => e.role))];
  const permis = new Set();
  for (const role of roles) if (await aAccesSection({ role }, SECTION[module])) permis.add(role);
  return employes.filter((e) => permis.has(e.role)).map((e) => ({ id: e.id, nom: e.nom }));
}

// Personnes à joindre ou à rattacher : locataires, ou copropriétaires et
// occupants — { type, cibleId, libelle, telephone, courriel, lieuId }
export async function personnesDuModule(module) {
  if (module === "IMMO") {
    const locataires = await prisma.locataireImmo.findMany({
      select: { id: true, nom: true, telephone: true, courriel: true, baux: { where: { statut: "ACTIF" }, select: { logement: { select: { numero: true, type: true, immeubleId: true, immeuble: { select: { nom: true } } } } }, take: 1 } },
      orderBy: { nom: "asc" }, take: 1000,
    });
    return locataires.map((l) => {
      const lg = l.baux[0]?.logement;
      return { type: "LOCATAIRE", cibleId: l.id, libelle: l.nom, detail: lg ? `${lg.immeuble.nom} · ${nomLogement(lg)}` : "Sans bail en cours", telephone: l.telephone, courriel: l.courriel, lieuId: lg?.immeubleId || null };
    });
  }
  const [coproprietaires, occupants] = await Promise.all([
    prisma.coproprietaireCopro.findMany({
      select: { id: true, nom: true, telephone: true, courriel: true, proprietes: { where: { dateFin: null }, select: { unite: { select: { numero: true, batimentId: true, batiment: { select: { nom: true } } } } } } },
      orderBy: { nom: "asc" }, take: 1000,
    }),
    prisma.occupantCopro.findMany({ where: { dateFin: null }, select: { id: true, nom: true, type: true, telephone: true, courriel: true, unite: { select: { numero: true, batimentId: true, batiment: { select: { nom: true } } } } }, orderBy: { nom: "asc" }, take: 1000 }),
  ]);
  const unite = (u) => (u ? `${u.batiment ? `${u.batiment.nom} · ` : ""}Unité ${u.numero}` : null);
  return [
    ...coproprietaires.map((c) => ({ type: "COPROPRIETAIRE", cibleId: c.id, libelle: c.nom, detail: c.proprietes.map((p) => unite(p.unite)).join(", ") || "Sans unité", telephone: c.telephone, courriel: c.courriel, lieuId: c.proprietes[0]?.unite.batimentId || null })),
    ...occupants.map((o) => ({ type: "OCCUPANT", cibleId: o.id, libelle: o.nom, detail: `${o.type === "LOCATAIRE" ? "Locataire" : "Occupant"} · ${unite(o.unite)}`, telephone: o.telephone, courriel: o.courriel, lieuId: o.unite?.batimentId || null })),
  ];
}

// Immeubles ou bâtiments (filtre de la page Mémos)
export async function lieuxDuModule(module) {
  const lieux = module === "IMMO"
    ? await prisma.immeubleImmo.findMany({ select: { id: true, nom: true }, orderBy: { nom: "asc" } })
    : await prisma.batimentCopro.findMany({ select: { id: true, nom: true }, orderBy: { nom: "asc" } });
  return lieux.map((l) => ({ id: l.id, nom: l.nom, type: module === "IMMO" ? "IMMEUBLE" : "BATIMENT" }));
}

// Comment partent les textos et les courriels
async function canaux() {
  const { envoiDirectActif } = await import("./textosAuto");
  return { textosDirects: await envoiDirectActif().catch(() => false), courrielConfigure: Boolean(process.env.RESEND_API_KEY) };
}

// Tout ce qu'il faut au fil d'une fiche (app/components/FilMemos.js) :
// cible : { type, id } ; suggeres : personnes de la fiche à joindre
// (locataires du logement, copropriétaires de l'unité…), [{ type, cibleId }]
export async function donneesFil(module, cible, session, { suggeres = [] } = {}) {
  const [memos, admins, personnes, c] = await Promise.all([memosDe(module, cible, session), administrateurs(module), personnesDuModule(module), canaux()]);
  const cles = new Set(suggeres.map((s) => `${s.type}:${s.cibleId}`));
  return {
    module, cible, memos, administrateurs: admins, personnes,
    contacts: personnes.filter((p) => cles.has(`${p.type}:${p.cibleId}`) || (p.type === cible.type && p.cibleId === cible.id)),
    moi: { id: session.id, nom: session.nom, gerant: estGerantOuDev(session) },
    ...c,
  };
}

// Données de la page Mémos du module
export async function donneesPageMemos(module, session) {
  const [{ memos, lieux }, admins, personnes, listeLieux, c] = await Promise.all([tousLesMemos(module, session), administrateurs(module), personnesDuModule(module), lieuxDuModule(module), canaux()]);
  return { module, memos, lieux, administrateurs: admins, personnes, listeLieux, moi: { id: session.id, nom: session.nom, gerant: estGerantOuDev(session) }, ...c };
}

// ---------- Écriture ----------

// Champs communs à la création et à la modification → { data } ou { erreur }
async function champs(module, entree, session, { creation }) {
  const data = {};
  if (creation || entree.type !== undefined) {
    if (!TYPES_MEMO.some((t) => t.code === entree.type)) return { erreur: "Type de mémo inconnu." };
    data.type = entree.type;
  }
  if (creation || entree.texte !== undefined) {
    const texte = String(entree.texte || "").trim();
    if (!texte) return { erreur: "Le mémo est vide." };
    if (texte.length > LONGUEUR_MAX) return { erreur: `Le mémo est trop long (${LONGUEUR_MAX} caractères au plus).` };
    data.texte = texte;
  }
  if (entree.epingle !== undefined) data.epingle = entree.epingle === true;
  if (entree.confidentiel !== undefined) {
    if (entree.confidentiel === true && !estGerantOuDev(session)) return { erreur: "Seul un gérant peut rendre un mémo confidentiel." };
    data.confidentiel = entree.confidentiel === true;
  }
  if (entree.rappelLe !== undefined) {
    const d = entree.rappelLe ? dateRappel(entree.rappelLe) : null;
    if (entree.rappelLe && !d) return { erreur: "Date de rappel invalide." };
    data.rappelLe = d;
    data.rappelAvise = false;
    if (d) { data.faitLe = null; data.faitPar = null; }
  }
  if (entree.rappelLe !== undefined && !data.rappelLe) {
    // Plus de rappel : plus de responsable
    data.responsableId = null;
    data.responsableNom = null;
  } else if (entree.responsableId !== undefined || (creation && entree.rappelLe)) {
    const id = entree.responsableId || (data.rappelLe ? session.id : null);
    const u = id ? await prisma.user.findFirst({ where: { id, actif: true }, select: { id: true, nom: true } }) : null;
    if (entree.responsableId && !u) return { erreur: "Cet administrateur n'existe pas ou n'est plus actif." };
    data.responsableId = u?.id || null;
    data.responsableNom = u?.nom || (data.rappelLe ? session.nom : null);
  }
  if (entree.fait !== undefined) {
    data.faitLe = entree.fait ? new Date() : null;
    data.faitPar = entree.fait ? session.nom : null;
  }
  if (entree.liens !== undefined) {
    const liens = await etendreLiens(module, await liensValides(module, entree.liens));
    if (liens.length === 0) return { erreur: "Le mémo doit se rattacher à au moins une fiche (personne, logement, immeuble…)." };
    data.liens = liens;
  } else if (creation) {
    return { erreur: "Le mémo doit se rattacher à au moins une fiche (personne, logement, immeuble…)." };
  }
  return { data };
}

export async function creerMemo(module, entree, session, extra = {}) {
  const { data, erreur } = await champs(module, entree, session, { creation: true });
  if (erreur) return { erreur };
  const { liens, ...reste } = data;
  const memo = await prisma.memoGestion.create({
    data: { module, ...reste, ...extra, auteurId: session.id, auteurNom: session.nom, liens: { create: liens } },
    include: INCLURE,
  });
  return { memo };
}

// Un mémo du module que cette session peut voir, ou null
async function memoVisible(module, id, session) {
  return prisma.memoGestion.findFirst({ where: { id, module, ...filtreConfidentiel(session) }, include: INCLURE });
}

// Toujours modifiable (texte, type, liens, rappel, épingle, fait)
export async function modifierMemo(module, id, entree, session) {
  const actuel = await memoVisible(module, id, session);
  if (!actuel) return { erreur: "Mémo introuvable.", status: 404 };
  const { data, erreur } = await champs(module, entree, session, { creation: false });
  if (erreur) return { erreur };
  const { liens, ...reste } = data;
  // Seul le rappel marqué fait ou l'épingle : pas une modification du texte
  const touche = ["type", "texte", "liens", "rappelLe", "responsableId", "confidentiel"].some((k) => entree[k] !== undefined);
  const memo = await prisma.$transaction(async (tx) => {
    if (liens) {
      await tx.lienMemo.deleteMany({ where: { memoId: id } });
      await tx.lienMemo.createMany({ data: liens.map((l) => ({ ...l, memoId: id })) });
    }
    return tx.memoGestion.update({
      where: { id }, include: INCLURE,
      data: { ...reste, ...(touche && { modifieLe: new Date(), modifiePar: session.nom }) },
    });
  });
  return { memo };
}

export async function supprimerMemo(module, id, session) {
  const actuel = await memoVisible(module, id, session);
  if (!actuel) return { erreur: "Mémo introuvable.", status: 404 };
  await prisma.memoGestion.delete({ where: { id } });
  return { ok: true };
}

// ---------- Appeler, Texto, Courriel : envoyé et noté ----------

// entree : { canal: APPEL | TEXTO | COURRIEL, personne: { type, cibleId },
//   liens (la fiche d'où l'on écrit), texte, sujet, mode: "APPLI" | "TELEPHONE" }
// APPEL : l'appel est noté. TEXTO et COURRIEL : envoyés par l'appli si
// possible (mode APPLI), sinon ouverts dans Messages ou le courriel du
// téléphone par l'écran (mode TELEPHONE) — noté dans les deux cas.
export async function envoyerEtNoter(module, entree, session) {
  const canal = entree.canal;
  if (!["APPEL", "TEXTO", "COURRIEL"].includes(canal)) return { erreur: "Canal inconnu." };
  const personne = entree.personne;
  if (!estPersonne(module, personne?.type)) return { erreur: "Personne à joindre inconnue." };
  const fiche = (await fichesDesLiens(module, [personne]))[`${personne.type}:${personne.cibleId}`];
  if (!fiche) return { erreur: "Cette personne n'existe plus." };
  const texte = String(entree.texte || "").trim();
  const sujet = String(entree.sujet || "").trim();
  if (canal !== "APPEL" && !texte) return { erreur: canal === "TEXTO" ? "Le texto est vide." : "Le courriel est vide." };
  if (canal === "COURRIEL" && !sujet) return { erreur: "Il manque l'objet du courriel." };
  const coordonnee = canal === "COURRIEL" ? fiche.courriel : fiche.telephone;
  if (!coordonnee) return { erreur: canal === "COURRIEL" ? `${fiche.libelle} n'a pas de courriel à sa fiche.` : `${fiche.libelle} n'a pas de téléphone à sa fiche.` };

  const { textosDirects, courrielConfigure } = await canaux();
  let envoi = null;
  if (canal === "TEXTO") {
    envoi = "OUVERT";
    if (entree.mode === "APPLI") {
      if (!textosDirects) return { erreur: "Les textos ne partent pas de l'appli (module Textos automatiques)." };
      const { envoyerTexto, ErreurTexto } = await import("./textosAuto");
      try {
        await envoyerTexto({ telephone: coordonnee, corps: texte, type: "MESSAGE", employe: { id: session.id, nom: session.nom } });
        envoi = "ENVOYE";
      } catch (e) {
        return { erreur: e instanceof ErreurTexto ? e.message : `Le texto n'est pas parti : ${e.message || e}` };
      }
    }
  } else if (canal === "COURRIEL") {
    envoi = "OUVERT";
    if (entree.mode === "APPLI") {
      if (!courrielConfigure) return { erreur: "L'envoi de courriel n'est pas configuré (RESEND_API_KEY)." };
      const { preparerCourriel, envoyerCourriels, courrielValide } = await import("./courrielDocuments");
      if (!courrielValide(coordonnee)) return { erreur: `Le courriel de ${fiche.libelle} n'est pas valide.` };
      const { obtenirInfosEntreprise } = await import("./config");
      const entreprise = await obtenirInfosEntreprise();
      const r = await envoyerCourriels([preparerCourriel({ a: coordonnee, sujet, texte, entreprise })]);
      if (r.echecs.length) return { erreur: `Le courriel n'est pas parti : ${r.echecs[0].erreur}` };
      envoi = "ENVOYE";
    }
  }
  const liens = [{ type: personne.type, cibleId: personne.cibleId }, ...(Array.isArray(entree.liens) ? entree.liens : [])];
  const r = await creerMemo(module, { type: canal, texte: texteJournal({ canal, nom: fiche.libelle, coordonnee, texte, sujet }), liens }, session, {
    envoi, destinataire: coordonnee, sujet: canal === "COURRIEL" ? sujet : null,
  });
  return r.erreur ? r : { memo: r.memo, envoi };
}

// ---------- Envoi groupé (étape 2) ----------

// Destinataires d'un immeuble (locataires des baux en cours) ou d'un
// bâtiment (copropriétaires actuels, et occupants — locataires — à part) ;
// lieuId null : tous les immeubles ou bâtiments.
// → [{ type, cibleId, libelle, detail, telephone, courriel, occupant }]
export async function destinatairesDuLieu(module, lieuId) {
  if (module === "IMMO") {
    const baux = await prisma.bailImmo.findMany({
      where: { statut: "ACTIF", ...(lieuId && { logement: { immeubleId: lieuId } }) },
      select: { logement: { select: { numero: true, type: true, immeuble: { select: { nom: true } } } }, locataires: { select: { id: true, nom: true, telephone: true, courriel: true } } },
    });
    baux.sort((a, b) => a.logement.immeuble.nom.localeCompare(b.logement.immeuble.nom, "fr") || a.logement.numero.localeCompare(b.logement.numero, "fr", { numeric: true }));
    const vus = new Map();
    for (const b of baux) {
      for (const l of b.locataires) {
        const detail = `${lieuId ? "" : `${b.logement.immeuble.nom} · `}${nomLogement(b.logement)}`;
        if (vus.has(l.id)) vus.get(l.id).detail += `, ${nomLogement(b.logement)}`;
        else vus.set(l.id, { type: "LOCATAIRE", cibleId: l.id, libelle: l.nom, detail, telephone: l.telephone || null, courriel: l.courriel || null, occupant: false });
      }
    }
    return [...vus.values()];
  }
  const unites = await prisma.uniteCopro.findMany({
    where: lieuId ? { batimentId: lieuId } : {},
    select: {
      numero: true, batiment: { select: { nom: true } },
      proprietes: { where: { dateFin: null }, select: { coproprietaire: { select: { id: true, nom: true, telephone: true, courriel: true } } } },
      occupants: { where: { dateFin: null, type: { not: "PROPRIETAIRE" } }, select: { id: true, nom: true, type: true, telephone: true, courriel: true } },
    },
  });
  unites.sort((a, b) => (a.batiment?.nom || "").localeCompare(b.batiment?.nom || "", "fr") || a.numero.localeCompare(b.numero, "fr", { numeric: true }));
  const vus = new Map();
  const nomUnite = (u) => `${!lieuId && u.batiment ? `${u.batiment.nom} · ` : ""}Unité ${u.numero}`;
  for (const u of unites) {
    for (const { coproprietaire: c } of u.proprietes) {
      if (vus.has(`C:${c.id}`)) vus.get(`C:${c.id}`).detail += `, ${u.numero}`;
      else vus.set(`C:${c.id}`, { type: "COPROPRIETAIRE", cibleId: c.id, libelle: c.nom, detail: nomUnite(u), telephone: c.telephone || null, courriel: c.courriel || null, occupant: false });
    }
  }
  for (const u of unites) {
    for (const o of u.occupants) {
      vus.set(`O:${o.id}`, { type: "OCCUPANT", cibleId: o.id, libelle: o.nom, detail: `${o.type === "LOCATAIRE" ? "Locataire" : "Occupant"} · ${nomUnite(u)}`, telephone: o.telephone || null, courriel: o.courriel || null, occupant: true });
    }
  }
  return [...vus.values()];
}

// Écrit à plusieurs personnes d'un coup et le note dans le dossier de
// chacune : un seul mémo « Avis à tous », rattaché à l'immeuble ou au
// bâtiment et à chaque destinataire (donc à leur logement ou unité), avec
// le résultat de chaque envoi (resultats).
// entree : { lieuId, cibles: ["TYPE:id"], canaux: ["COURRIEL", "TEXTO"],
//   sujet, texte, mode: "APPLI" | "TELEPHONE" (courriel en copie cachée) }
export async function envoyerGroupe(module, entree, session) {
  const voies = (Array.isArray(entree.canaux) ? entree.canaux : []).filter((c) => ["COURRIEL", "TEXTO"].includes(c));
  if (!voies.length) return { erreur: "Choisis le courriel, le texto ou les deux." };
  const texte = String(entree.texte || "").trim();
  const sujet = String(entree.sujet || "").trim();
  if (!texte) return { erreur: "Le message est vide." };
  if (texte.length > 5000) return { erreur: "Le message est trop long (5000 caractères au plus)." };
  if (voies.includes("COURRIEL") && !sujet) return { erreur: "Il manque l'objet du courriel." };
  const lieuId = entree.lieuId || null;
  const typeLieu = module === "IMMO" ? "IMMEUBLE" : "BATIMENT";
  if (lieuId && !(await fichesDesLiens(module, [{ type: typeLieu, cibleId: lieuId }]))[`${typeLieu}:${lieuId}`]) return { erreur: "Immeuble ou bâtiment introuvable." };
  const voulus = new Set(Array.isArray(entree.cibles) ? entree.cibles : []);
  const choisis = (await destinatairesDuLieu(module, lieuId)).filter((d) => voulus.has(`${d.type}:${d.cibleId}`));
  if (!choisis.length) return { erreur: "Choisis au moins un destinataire." };

  const telephone = entree.mode === "TELEPHONE";
  const { textosDirects, courrielConfigure } = await canaux();
  if (telephone && voies.includes("TEXTO")) return { erreur: "Les textos groupés partent seulement de l'appli (Textos automatiques)." };
  if (!telephone && voies.includes("TEXTO") && !textosDirects) return { erreur: "Les textos ne partent pas de l'appli : active les Textos automatiques (Paramètres)." };
  if (!telephone && voies.includes("COURRIEL") && !courrielConfigure) return { erreur: "L'envoi de courriel n'est pas configuré : ouvre plutôt le message dans ton courriel." };

  const { courrielValide } = await import("./courrielDocuments");
  const { numeroE164 } = await import("./textos");
  const resultats = choisis.map((d) => ({
    type: d.type, cibleId: d.cibleId, nom: d.libelle, detail: d.detail,
    courriel: voies.includes("COURRIEL") ? (courrielValide(d.courriel) ? null : "SANS") : null,
    texto: voies.includes("TEXTO") ? (numeroE164(d.telephone) ? null : "SANS") : null,
    erreur: null,
  }));

  if (voies.includes("COURRIEL")) {
    const avecCourriel = resultats.map((r, i) => ({ r, d: choisis[i] })).filter(({ r }) => r.courriel === null);
    if (telephone) {
      for (const { r } of avecCourriel) r.courriel = "OUVERT";
    } else if (avecCourriel.length) {
      const { preparerCourriel, envoyerCourriels } = await import("./courrielDocuments");
      const { obtenirInfosEntreprise } = await import("./config");
      const entreprise = await obtenirInfosEntreprise();
      const envoi = await envoyerCourriels(avecCourriel.map(({ d }) => preparerCourriel({ a: d.courriel, sujet: personnaliser(sujet, d.libelle), texte: personnaliser(texte, d.libelle), entreprise })));
      const rates = new Map(envoi.echecs.map((e) => [e.a, e.erreur]));
      for (const { r, d } of avecCourriel) {
        r.courriel = rates.has(d.courriel) ? "ECHEC" : "ENVOYE";
        if (rates.has(d.courriel)) r.erreur = `Courriel : ${String(rates.get(d.courriel)).slice(0, 160)}`;
      }
    }
  }
  if (voies.includes("TEXTO")) {
    const { envoyerTexto } = await import("./textosAuto");
    let premier = true;
    for (const [i, r] of resultats.entries()) {
      if (r.texto !== null) continue;
      if (!premier) await new Promise((ok) => setTimeout(ok, 250));
      premier = false;
      try {
        await envoyerTexto({ telephone: choisis[i].telephone, corps: personnaliser(texte, choisis[i].libelle), type: "MESSAGE", employe: { id: session.id, nom: session.nom } });
        r.texto = "ENVOYE";
      } catch (e) {
        r.texto = "ECHEC";
        r.erreur = [r.erreur, `Texto : ${String(e.message || e).slice(0, 160)}`].filter(Boolean).join(" · ");
      }
    }
  }

  const resume = resumeResultats(resultats);
  const parti = resume.courriels + resume.textos + resume.ouverts;
  if (parti === 0) {
    return { erreur: resume.echecs ? `Rien n'est parti : ${resultats.find((r) => r.erreur)?.erreur || "échec de l'envoi"}` : "Aucun destinataire choisi n'a de courriel ou de cellulaire à sa fiche." };
  }
  const liens = await etendreLiens(module, await liensValides(module, [
    ...(lieuId ? [{ type: typeLieu, cibleId: lieuId }] : []),
    ...resultats.filter((r) => r.courriel === "ENVOYE" || r.courriel === "OUVERT" || r.texto === "ENVOYE").map((r) => ({ type: r.type, cibleId: r.cibleId })),
  ]));
  const memo = await prisma.memoGestion.create({
    data: {
      module, type: "AVIS", texte, sujet: voies.includes("COURRIEL") ? sujet : null,
      envoi: telephone ? "OUVERT" : "ENVOYE", destinataire: resume.texte, resultats,
      auteurId: session.id, auteurNom: session.nom, liens: { create: liens },
    },
  });
  // Copie cachée : les adresses pour le courriel du téléphone
  const cci = telephone ? choisis.filter((d, i) => resultats[i].courriel === "OUVERT").map((d) => d.courriel) : [];
  return { id: memo.id, resume, cci };
}

// Rappels ouverts par logement ou unité, pour les pastilles de la rue
// illustrée → { [logementId | uniteId]: { code, nombre, texte } }
export async function rappelsFenetres(module, session) {
  const type = module === "IMMO" ? "LOGEMENT" : "UNITE";
  const memos = await prisma.memoGestion.findMany({
    where: { module, ...filtreConfidentiel(session), faitLe: null, rappelLe: { not: null }, liens: { some: { type } } },
    select: { id: true, texte: true, rappelLe: true, faitLe: true, liens: { where: { type }, select: { type: true, cibleId: true } } },
    take: 500,
  });
  return rappelsParFiche(memos, type);
}

// Mémos de chaque logement (Immobilier) ou unité (Copropriété), pour la
// pastille 📌 des cases du plan par étages → { [id]: { nombre, dernier:
// { type, texte, le } } }. Sans les « Avis à tous » (rattachés à chacun),
// et sans les confidentiels pour qui ne peut pas les voir.
// ids : logements ou unités du plan affiché.
export async function memosParFiche(module, session, ids = []) {
  if (!ids.length) return {};
  const type = module === "IMMO" ? "LOGEMENT" : "UNITE";
  const liens = await prisma.lienMemo.findMany({
    where: { type, cibleId: { in: ids }, memo: { module, type: { not: "AVIS" }, ...filtreConfidentiel(session) } },
    select: { cibleId: true, memo: { select: { type: true, texte: true, creeLe: true } } },
  });
  const out = {};
  for (const l of liens) {
    const o = (out[l.cibleId] ||= { nombre: 0, dernier: null });
    o.nombre += 1;
    if (!o.dernier || l.memo.creeLe > o.dernier.le) o.dernier = { type: l.memo.type, texte: resumeMemo(l.memo.texte, 80), le: l.memo.creeLe };
  }
  return out;
}

// ---------- Rappels dans la cloche ----------

const heureQuebec = () => Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Toronto", hour: "numeric", hourCycle: "h23" }).format(new Date()));

// Chaque heure (lib/planificateurSauvegarde.js), de 7 h à 21 h : chaque
// rappel arrivé à sa date part une fois dans la cloche de son administrateur
// (sinon de l'auteur, sinon des gérants)
export async function verifierRappelsMemos() {
  const heure = heureQuebec();
  if (heure < 7 || heure >= 21) return 0;
  const actifs = [];
  if (await immobilierActif()) actifs.push("IMMO");
  if (await coproprieteActive()) actifs.push("COPRO");
  if (!actifs.length) return 0;
  const memos = await prisma.memoGestion.findMany({
    where: { module: { in: actifs }, rappelAvise: false, faitLe: null, rappelLe: { lte: dateRappel(jourQuebec()) } },
    include: INCLURE, take: 100,
  });
  if (!memos.length) return 0;
  const { notifier } = await import("./notifications");
  const gerants = (await prisma.user.findMany({ where: { actif: true, role: { in: ["GERANT", "NIVEAU4"] } }, select: { id: true } })).map((u) => u.id);
  for (const m of memos) {
    const personnes = m.liens.filter((l) => estPersonne(m.module, l.type)).map((l) => l.libelle).filter(Boolean);
    const avis = {
      titre: `📌 Rappel${personnes.length ? ` — ${personnes.slice(0, 2).join(", ")}` : ""}`,
      corps: resumeMemo(m.texte, 200),
      url: `${accueilMemos(m.module)}?memo=${m.id}`,
      tag: `memo-${m.id}`,
    };
    const ids = [m.responsableId, m.auteurId].filter(Boolean);
    let r = ids.length ? await notifier("MEMO_RAPPEL", { ...avis, employeIds: [ids[0]] }) : {};
    if (Object.keys(r).length === 0 && ids[1] && ids[1] !== ids[0]) r = await notifier("MEMO_RAPPEL", { ...avis, employeIds: [ids[1]] });
    if (Object.keys(r).length === 0 && gerants.length) await notifier("MEMO_RAPPEL", { ...avis, employeIds: gerants });
    await prisma.memoGestion.update({ where: { id: m.id }, data: { rappelAvise: true } });
  }
  return memos.length;
}

// ---------- Démonstration ----------

// Mémos de démonstration (lib/immobilierDemo.js, lib/coproprieteDemo.js).
// liste : [{ type, texte, liens: [{ type, cibleId }], ilYa (jours),
//   rappelDans (jours, négatif : en retard), fait, epingle, confidentiel,
//   envoi, destinataire, sujet }] — rappels pour le premier gérant actif
export async function creerMemosDemo(module, liste, auteur) {
  const gerant = await prisma.user.findFirst({ where: { actif: true, role: { in: ["GERANT", "NIVEAU4"] } }, select: { id: true, nom: true }, orderBy: { nom: "asc" } });
  let n = 0;
  for (const m of liste) {
    const liens = await etendreLiens(module, await liensValides(module, m.liens));
    if (!liens.length) continue;
    const creeLe = new Date(Date.now() - (m.ilYa || 0) * 86400000 - ((n * 37) % 300) * 60000);
    const rappelLe = m.rappelDans === undefined ? null : dateRappel(jourQuebec(new Date(Date.now() + m.rappelDans * 86400000)));
    await prisma.memoGestion.create({
      data: {
        module, type: m.type, texte: m.texte, epingle: Boolean(m.epingle), confidentiel: Boolean(m.confidentiel), auteurNom: auteur, creeLe,
        rappelLe, responsableId: rappelLe ? gerant?.id || null : null, responsableNom: rappelLe ? gerant?.nom || null : null,
        // Rappels déjà passés : pas d'avis en rafale dans la cloche au chargement
        rappelAvise: Boolean(rappelLe && m.rappelDans < 0),
        faitLe: m.fait ? new Date(Date.now() + (m.rappelDans || 0) * 86400000) : null, faitPar: m.fait ? auteur : null,
        envoi: m.envoi || null, destinataire: m.destinataire || null, sujet: m.sujet || null,
        liens: { create: liens },
      },
    });
    n += 1;
  }
  return n;
}

// Avis à tous de démonstration : envoyé par courriel à ceux qui en ont un
export async function creerAvisDemo(module, lieuId, { sujet, texte, ilYa = 0 }, auteur) {
  const { courrielValide } = await import("./courrielDocuments");
  const destinataires = await destinatairesDuLieu(module, lieuId);
  if (!destinataires.length) return null;
  const resultats = destinataires.filter((d) => !d.occupant).map((d) => ({
    type: d.type, cibleId: d.cibleId, nom: d.libelle, detail: d.detail, courriel: courrielValide(d.courriel) ? "ENVOYE" : "SANS", texto: null, erreur: null,
  }));
  const typeLieu = module === "IMMO" ? "IMMEUBLE" : "BATIMENT";
  const liens = await etendreLiens(module, await liensValides(module, [{ type: typeLieu, cibleId: lieuId }, ...resultats.filter((r) => r.courriel === "ENVOYE").map((r) => ({ type: r.type, cibleId: r.cibleId }))]));
  return prisma.memoGestion.create({
    data: {
      module, type: "AVIS", texte, sujet, envoi: "ENVOYE", destinataire: resumeResultats(resultats).texte, resultats,
      auteurNom: auteur, creeLe: new Date(Date.now() - ilYa * 86400000), liens: { create: liens },
    },
  });
}

// Filtre des mémos rattachés à ces fiches (retrait d'une démonstration) :
// cibles : [{ type, ids }]
export function filtreMemosDe(module, cibles) {
  return { module, liens: { some: { OR: cibles.filter((c) => c.ids?.length).map((c) => ({ type: c.type, cibleId: { in: c.ids } })) } } };
}
