// Relocation des logements (Immobilier → À louer) : l'annonce d'un logement
// vacant ou dont le locataire quitte, publiée à une adresse publique
// (/annonce/<jeton>, jamais indexée), les demandes des candidats reçues par
// cette page (avis dans la cloche, type IMMO_CANDIDAT ; accusé de réception
// par courriel), leur suivi (visite, retenu, refusé) et, au candidat retenu,
// le locataire et le bail créés d'un clic — la section G (loyer le plus bas
// des 12 derniers mois) calculée d'après les baux précédents du logement.
// Calculs dans lib/relocationCalculs.js.

import crypto from "crypto";
import { prisma } from "./prisma";
import { infosLocateur as obtenirInfosEntreprise } from "./locateurImmo";
import { normaliserModele, immobilierActif } from "./immobilier";
import { courrielConfigure, courrielValide, preparerCourriel, envoyerCourriels } from "./courrielDocuments";
import { adressePublique } from "./adressePublique";
import { SERVICES_BAIL, ANIMAUX, FUMEUR, loyerPlusBas12Mois, nomLogement, argent, dateLisible, jourQuebec } from "./immobilierCalculs";
import { logementsALouer, annonceParDefaut, validerDemande, datesNouveauBail, disponibiliteLisible, MAX_PHOTOS_ANNONCE, CANDIDAT_OUVERT } from "./relocationCalculs";

const JOUR = 86400000;
const nouveauJeton = () => crypto.randomBytes(18).toString("base64url");
export const lienAnnonce = (jeton, base = adressePublique()) => `${base}/annonce/${jeton}`;

const SELECT_LOGEMENT = {
  id: true, numero: true, type: true, pieces: true, etage: true, superficie: true, loyerVise: true,
  immeuble: { select: { id: true, nom: true, adresse: true, ville: true, codePostal: true, type: true } },
};

// ---------- Gestion ----------

// Page À louer : logements à relouer sans annonce, et les annonces avec le
// nombre de demandes par statut
export async function donneesLocation() {
  const [logements, annonces] = await Promise.all([
    prisma.logementImmo.findMany({
      where: { type: { in: ["LOGEMENT", "COMMERCIAL"] } },
      select: {
        ...SELECT_LOGEMENT,
        baux: { where: { statut: "ACTIF" }, select: { id: true, statut: true, dateDebut: true, dateFin: true, terminaisonLe: true, reponseAvis: true, loyer: true, locataires: { select: { nom: true } } } },
        annonces: { where: { statut: { in: ["BROUILLON", "PUBLIEE"] } }, select: { id: true, statut: true } },
      },
      orderBy: [{ immeuble: { nom: "asc" } }, { numero: "asc" }],
    }),
    prisma.annonceImmo.findMany({
      select: {
        id: true, statut: true, jeton: true, titre: true, loyer: true, disponibleLe: true, publieeLe: true, bailId: true, creeLe: true, majLe: true,
        logement: { select: SELECT_LOGEMENT },
        photos: { select: { id: true }, orderBy: { ordre: "asc" }, take: 1 },
        candidats: { select: { statut: true, creeLe: true, visiteLe: true } },
      },
      orderBy: { creeLe: "desc" },
    }),
  ]);
  return { aLouer: logementsALouer(logements), annonces };
}

// Nombre de demandes à traiter (nouvelles) — tableau de bord, menu
export async function demandesATraiter() {
  return prisma.candidatImmo.count({ where: { statut: "NOUVEAU", annonce: { statut: "PUBLIEE" } } });
}

// Nouvelle annonce d'un logement, préremplie (lib/relocationCalculs.js) ; une
// annonce déjà en cours (brouillon ou en ligne) est rouverte → { id }
export async function creerAnnonce(logementId, creePar) {
  const logement = await prisma.logementImmo.findUnique({
    where: { id: String(logementId || "") },
    select: {
      ...SELECT_LOGEMENT,
      baux: { select: { id: true, statut: true, dateDebut: true, dateFin: true, terminaisonLe: true, reponseAvis: true, loyer: true, nouveauLoyer: true, services: true, animaux: true, fumeur: true, stationnementExterieur: true, stationnementInterieur: true }, orderBy: { dateDebut: "desc" } },
      annonces: { where: { statut: { in: ["BROUILLON", "PUBLIEE"] } }, select: { id: true, statut: true } },
    },
  });
  if (!logement) return { erreur: "Logement introuvable.", statut: 404 };
  if (logement.annonces[0]) return { id: logement.annonces[0].id };
  const aLouer = logementsALouer([logement])[0];
  const d = annonceParDefaut(logement, { immeuble: logement.immeuble, dernierBail: logement.baux[0], libreLe: aLouer?.libreLe });
  const a = await prisma.annonceImmo.create({
    data: { logementId: logement.id, jeton: nouveauJeton(), ...d, loyer: d.loyer || 0, creePar },
    select: { id: true },
  });
  return { id: a.id };
}

const t = (v, max) => {
  const x = String(v ?? "").trim();
  return x ? x.slice(0, max) : null;
};

// Champs modifiables d'une annonce → { data } ou { erreur }
export function normaliserAnnonce(body = {}) {
  const data = {};
  if ("titre" in body) {
    data.titre = t(body.titre, 120);
    if (!data.titre) return { erreur: "Donne un titre à l'annonce." };
  }
  if ("description" in body) data.description = t(body.description, 4000);
  if ("loyer" in body) {
    const n = Number(String(body.loyer ?? "").replace(/\s/g, "").replace(",", "."));
    if (!(n > 0) || n > 100000) return { erreur: "Indique le loyer demandé." };
    data.loyer = Math.round(n * 100) / 100;
  }
  if ("disponibleLe" in body) {
    if (!body.disponibleLe) data.disponibleLe = null;
    else {
      const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(body.disponibleLe));
      if (!m) return { erreur: "Date de disponibilité invalide." };
      data.disponibleLe = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12));
    }
  }
  if ("dureeMois" in body) {
    const n = Number(body.dureeMois);
    if (!Number.isInteger(n) || n < 1 || n > 60) return { erreur: "Durée du bail invalide (1 à 60 mois)." };
    data.dureeMois = n;
  }
  if ("services" in body) {
    const liste = Array.isArray(body.services) ? body.services : String(body.services || "").split(",");
    data.services = liste.map((s) => String(s).trim()).filter((s) => SERVICES_BAIL.some((x) => x.code === s)).join(",") || null;
  }
  if ("animaux" in body) data.animaux = ANIMAUX.some((x) => x.code === body.animaux) ? body.animaux : null;
  if ("fumeur" in body) data.fumeur = FUMEUR.some((x) => x.code === body.fumeur) ? body.fumeur : null;
  if ("stationnement" in body) data.stationnement = t(body.stationnement, 120);
  if ("visites" in body) data.visites = t(body.visites, 500);
  return { data };
}

// Modification de l'annonce, et son statut : action PUBLIER, RETIRER,
// REPUBLIER (annonce retirée remise en ligne) → { ok } ou { erreur }
export async function modifierAnnonce(id, body = {}) {
  const a = await prisma.annonceImmo.findUnique({ where: { id }, select: { id: true, statut: true, titre: true, loyer: true, publieeLe: true } });
  if (!a) return { erreur: "Annonce introuvable.", statut: 404 };
  if (a.statut === "LOUEE") return { erreur: "Ce logement est loué : l'annonce ne se modifie plus." };
  const r = normaliserAnnonce(body);
  if (r.erreur) return r;
  const data = r.data;
  if (body.action === "PUBLIER" || body.action === "REPUBLIER") {
    if (!((data.loyer ?? a.loyer) > 0)) return { erreur: "Indique le loyer demandé avant de publier." };
    data.statut = "PUBLIEE";
    if (!a.publieeLe || body.action === "PUBLIER") data.publieeLe = new Date();
  } else if (body.action === "RETIRER") {
    data.statut = "RETIREE";
  }
  await prisma.annonceImmo.update({ where: { id }, data });
  return { ok: true };
}

export async function supprimerAnnonce(id) {
  const a = await prisma.annonceImmo.findUnique({ where: { id }, select: { statut: true } });
  if (!a) return { erreur: "Annonce introuvable.", statut: 404 };
  if (a.statut === "LOUEE") return { erreur: "Ce logement est loué : l'annonce reste au dossier." };
  await prisma.annonceImmo.delete({ where: { id } });
  return { ok: true };
}

// Photo de l'annonce : image déjà réduite dans le navigateur (data URL)
const PHOTO = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
export async function ajouterPhoto(annonceId, url) {
  if (typeof url !== "string" || !PHOTO.test(url)) return { erreur: "Image invalide (JPEG, PNG ou WebP)." };
  if (url.length > 2_000_000) return { erreur: "Image trop lourde." };
  const a = await prisma.annonceImmo.findUnique({ where: { id: annonceId }, select: { statut: true, _count: { select: { photos: true } } } });
  if (!a) return { erreur: "Annonce introuvable.", statut: 404 };
  if (a._count.photos >= MAX_PHOTOS_ANNONCE) return { erreur: `${MAX_PHOTOS_ANNONCE} photos au plus.` };
  const p = await prisma.photoAnnonceImmo.create({ data: { annonceId, url, ordre: a._count.photos }, select: { id: true } });
  return { id: p.id };
}

// Photo retirée, ou mise en premier (celle de la vignette)
export async function modifierPhoto(annonceId, photoId, { action }) {
  const photos = await prisma.photoAnnonceImmo.findMany({ where: { annonceId }, select: { id: true }, orderBy: [{ ordre: "asc" }, { creeLe: "asc" }] });
  if (!photos.some((p) => p.id === photoId)) return { erreur: "Photo introuvable.", statut: 404 };
  if (action === "SUPPRIMER") {
    await prisma.photoAnnonceImmo.delete({ where: { id: photoId } });
    return { ok: true };
  }
  if (action === "PREMIERE") {
    const ordre = [photoId, ...photos.map((p) => p.id).filter((x) => x !== photoId)];
    await prisma.$transaction(ordre.map((id, i) => prisma.photoAnnonceImmo.update({ where: { id }, data: { ordre: i } })));
    return { ok: true };
  }
  return { erreur: "Action inconnue." };
}

// Suivi d'un candidat : statut, visite (date et heure), note interne ;
// aviser : courriel au candidat pour confirmer sa visite
export async function modifierCandidat(id, body = {}, envoyePar) {
  const c = await prisma.candidatImmo.findUnique({ where: { id }, select: { id: true, statut: true, courriel: true, nom: true, annonceId: true } });
  if (!c) return { erreur: "Demande introuvable.", statut: 404 };
  if (c.statut === "RETENU") return { erreur: "Ce candidat est retenu : son bail est créé." };
  const data = {};
  if ("statut" in body) {
    if (!["NOUVEAU", "VISITE", "REFUSE", "DESISTE"].includes(body.statut)) return { erreur: "Statut inconnu." };
    data.statut = body.statut;
  }
  if ("visiteLe" in body) {
    if (!body.visiteLe) data.visiteLe = null;
    else {
      // « 2027-06-12T18:30 », heure du Québec
      const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(body.visiteLe));
      if (!m) return { erreur: "Date de visite invalide." };
      data.visiteLe = heureQuebecVersDate(m.slice(1).map(Number));
      if (!("statut" in body) && ["NOUVEAU", "VISITE"].includes(c.statut)) data.statut = "VISITE";
    }
  }
  if ("note" in body) data.note = t(body.note, 2000);
  const maj = await prisma.candidatImmo.update({ where: { id }, data, select: { visiteLe: true } });
  let avis = null;
  if (body.aviser && maj.visiteLe) avis = await confirmerVisite(id, envoyePar);
  return { ok: true, ...(avis?.erreur ? { avertissement: avis.erreur } : avis ? { avise: true } : {}) };
}

// [année, mois, jour, heure, minute] à l'heure du Québec → Date
function heureQuebecVersDate([a, mo, j, h, mi]) {
  const approx = Date.UTC(a, mo - 1, j, h, mi);
  const decalage = (d) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/Toronto", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(d).map((x) => [x.type, x.value]));
    return Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute)) - d.getTime();
  };
  return new Date(approx - decalage(new Date(approx)));
}

const heureLisible = (d) => new Intl.DateTimeFormat("fr-CA", { timeZone: "America/Toronto", weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }).format(new Date(d));

async function confirmerVisite(id, envoyePar) {
  if (!courrielConfigure()) return { erreur: "Visite notée ; l'envoi de courriel n'est pas configuré, le candidat n'a pas été avisé." };
  const c = await prisma.candidatImmo.findUnique({
    where: { id },
    select: { nom: true, courriel: true, visiteLe: true, annonce: { select: { titre: true, logement: { select: { numero: true, type: true, immeuble: { select: { adresse: true, ville: true, nom: true } } } } } } },
  });
  if (!courrielValide(c.courriel)) return { erreur: "Visite notée ; ce candidat n'a pas de courriel." };
  const entreprise = await obtenirInfosEntreprise();
  const i = c.annonce.logement.immeuble;
  const texte = [
    `Bonjour ${c.nom.split(" ")[0]},`,
    "",
    `Votre visite est confirmée pour « ${c.annonce.titre} » :`,
    `${heureLisible(c.visiteLe)}`,
    `${[i.adresse || i.nom, nomLogement(c.annonce.logement).replace(/^Logement/, "logement"), i.ville].filter(Boolean).join(", ")}`,
    "",
    "Si vous ne pouvez plus venir, répondez simplement à ce courriel.",
    "",
    entreprise.nomEntreprise,
  ].join("\n");
  const r = await envoyerCourriels([preparerCourriel({ a: c.courriel, sujet: `Visite confirmée — ${c.annonce.titre}`, texte, entreprise })]);
  if (r.echecs.length) return { erreur: `Visite notée ; courriel refusé : ${r.echecs[0].erreur}` };
  return { ok: true, envoyePar };
}

// Candidat retenu : son locataire (nouveau, ou déjà inscrit sous le même
// courriel), puis le bail du logement — dates, loyer et jour de paiement
// choisis, services, animaux et fumeur de l'annonce, section G calculée
// d'après les baux précédents du logement. Le bail en cours d'un locataire
// qui part reste jusqu'à sa fin : le nouveau commence après. Les autres
// demandes restent au dossier (à refuser ou à effacer). → { bailId }
export async function retenirCandidat(id, entree = {}, creePar) {
  const c = await prisma.candidatImmo.findUnique({
    where: { id },
    include: { annonce: { include: { logement: { include: { baux: { select: { id: true, statut: true, dateDebut: true, dateFin: true, terminaisonLe: true, loyer: true } } } } } } },
  });
  if (!c) return { erreur: "Demande introuvable.", statut: 404 };
  if (!CANDIDAT_OUVERT.includes(c.statut)) return { erreur: "Seule une demande à l'étude peut être retenue." };
  const a = c.annonce;
  if (a.statut === "LOUEE") return { erreur: "Ce logement est déjà loué par cette annonce." };
  const defaut = datesNouveauBail(a);
  const r = normaliserModele("bail", {
    logementId: a.logementId,
    dateDebut: entree.dateDebut || defaut.dateDebut.toISOString(),
    dateFin: entree.dateFin === "" ? "" : entree.dateFin || defaut.dateFin.toISOString(),
    loyer: entree.loyer ?? a.loyer,
    jourPaiement: entree.jourPaiement ?? 1,
    services: a.services || "",
    animaux: a.animaux || "",
    fumeur: a.fumeur || "",
  }, { creation: true });
  if (r.erreur) return r;
  // Un seul bail en cours à la fois, sauf le bail d'un locataire qui part
  // avant le début du nouveau
  const debut = Math.floor(r.data.dateDebut.getTime() / JOUR);
  const enCours = a.logement.baux.filter((b) => b.statut === "ACTIF");
  for (const b of enCours) {
    const fin = b.terminaisonLe || b.dateFin;
    if (!fin || Math.floor(new Date(fin).getTime() / JOUR) >= debut) {
      return { erreur: `Le bail en cours ${fin ? `finit le ${dateLisible(fin)}` : "n'a pas de fin"} : le nouveau bail doit commencer après (ou termine d'abord le bail en cours).` };
    }
  }
  const g = loyerPlusBas12Mois({ id: "nouveau", dateDebut: r.data.dateDebut }, a.logement.baux);
  const bail = await prisma.$transaction(async (tx) => {
    const existant = c.courriel ? await tx.locataireImmo.findFirst({ where: { courriel: { equals: c.courriel, mode: "insensitive" } }, select: { id: true } }) : null;
    const locataire = existant || await tx.locataireImmo.create({
      data: { nom: c.nom, courriel: c.courriel, telephone: c.telephone, adresse: c.adresseActuelle, notes: `Candidat retenu (annonce « ${a.titre} »)${c.occupants ? ` · ${c.occupants} occupant${c.occupants > 1 ? "s" : ""}` : ""}.` },
      select: { id: true },
    });
    const b = await tx.bailImmo.create({
      data: {
        ...r.data,
        ...(g ? { loyerAncien: g.montant, loyerAncienNote: `Calculé d'après ${g.baux > 1 ? `les ${g.baux} baux précédents` : "le bail précédent"} du logement : vérifie.` } : {}),
        notes: `Bail créé depuis l'annonce « ${a.titre} ».`,
        locataires: { connect: [{ id: locataire.id }] },
      },
      select: { id: true },
    });
    await tx.candidatImmo.update({ where: { id }, data: { statut: "RETENU", locataireId: locataire.id } });
    await tx.annonceImmo.update({ where: { id: a.id }, data: { statut: "LOUEE", bailId: b.id } });
    return b;
  });
  // Automatisations « un nouveau bail est créé » (lib/immobilierRegles.js)
  const { declencherImmo } = await import("./immobilierRegles");
  await declencherImmo("BAIL_CREE", { bailId: bail.id });
  return { bailId: bail.id, creePar };
}

// Loi 25 : renseignements des candidats non retenus effacés quand le
// logement est loué (ou l'annonce retirée) — ils n'ont plus d'utilité.
export async function effacerCandidats(annonceId) {
  const a = await prisma.annonceImmo.findUnique({ where: { id: annonceId }, select: { statut: true } });
  if (!a) return { erreur: "Annonce introuvable.", statut: 404 };
  if (!["LOUEE", "RETIREE"].includes(a.statut)) return { erreur: "Les demandes s'effacent une fois le logement loué ou l'annonce retirée." };
  const r = await prisma.candidatImmo.deleteMany({ where: { annonceId, statut: { not: "RETENU" } } });
  return { effaces: r.count };
}

// ---------- Page publique ----------

// Annonce en ligne d'après son jeton, avec ce qui se montre au public
// seulement (ni locataires, ni notes) ; une annonce louée ou retirée
// → { ferme: true } ; inconnue → null
// apercu : annonce montrée quel que soit son statut (gestionnaire connecté)
export async function annoncePublique(jeton, { apercu = false } = {}) {
  if (!jeton || typeof jeton !== "string" || jeton.length < 20 || !(await immobilierActif())) return null;
  const a = await prisma.annonceImmo.findUnique({
    where: { jeton },
    select: {
      id: true, statut: true, titre: true, description: true, loyer: true, disponibleLe: true, dureeMois: true, services: true, animaux: true, fumeur: true, stationnement: true, visites: true,
      photos: { select: { id: true }, orderBy: [{ ordre: "asc" }, { creeLe: "asc" }] },
      logement: {
        select: {
          id: true, numero: true, type: true, pieces: true, etage: true, superficie: true,
          immeuble: { select: { id: true, nom: true, adresse: true, ville: true, type: true, logements: { select: { id: true, numero: true, type: true, etage: true }, orderBy: { numero: "asc" } } } },
        },
      },
    },
  });
  if (!a) return null;
  if (a.statut !== "PUBLIEE" && !apercu) return { ferme: true, titre: a.titre };
  return a;
}

// Photo d'une annonce en ligne (page publique) ; gestion : toute annonce
export async function photoAnnonce({ jeton, annonceId }, photoId) {
  if (typeof photoId !== "string") return null;
  const annonce = jeton ? { jeton, statut: "PUBLIEE" } : { id: annonceId };
  return prisma.photoAnnonceImmo.findFirst({ where: { id: photoId, annonce }, select: { url: true } });
}

const LIMITE_HEURE = 5; // demandes d'une même adresse IP par heure

// Demande reçue de la page publique → { ok } ou { erreur }
export async function recevoirDemande(jeton, body, ip) {
  const a = await annoncePublique(jeton);
  if (!a) return { erreur: "Annonce introuvable.", statut: 404 };
  if (a.ferme) return { erreur: "Ce logement n'est plus offert." };
  const r = validerDemande(body);
  if (r.robot) return { ok: true };
  if (r.erreur) return r;
  const depuis = new Date(Date.now() - 3600000);
  if (ip && (await prisma.candidatImmo.count({ where: { ip, creeLe: { gte: depuis } } })) >= LIMITE_HEURE) {
    return { erreur: "Trop de demandes envoyées : réessayez dans une heure.", statut: 429 };
  }
  if (r.data.courriel && (await prisma.candidatImmo.count({ where: { annonceId: a.id, courriel: r.data.courriel } }))) {
    return { erreur: "Nous avons déjà votre demande pour ce logement : nous vous répondrons bientôt." };
  }
  const c = await prisma.candidatImmo.create({ data: { ...r.data, annonceId: a.id, ip: ip || null }, select: { id: true } });
  const logement = `${a.logement.immeuble.nom} · ${nomLogement(a.logement)}`;
  try {
    const { notifier } = await import("./notifications");
    await notifier("IMMO_CANDIDAT", { titre: `📌 Nouvelle demande — ${logement}`, corps: `${r.data.nom}${r.data.occupants ? ` · ${r.data.occupants} occupant${r.data.occupants > 1 ? "s" : ""}` : ""}`, url: `/immobilier/location/${a.id}?candidat=${c.id}`, tag: `immo-candidat-${c.id}` });
  } catch (e) {
    console.error("Avis de la demande de location :", e.message);
  }
  // Accusé de réception au candidat
  if (r.data.courriel && courrielConfigure()) {
    try {
      const entreprise = await obtenirInfosEntreprise();
      const texte = [
        `Bonjour ${r.data.nom.split(" ")[0]},`,
        "",
        `Nous avons bien reçu votre demande pour « ${a.titre} » (${argent(a.loyer)} par mois, ${disponibiliteLisible(a.disponibleLe).toLowerCase()}).`,
        "Nous vous contacterons pour une visite si votre demande correspond.",
        "",
        entreprise.nomEntreprise,
      ].join("\n");
      await envoyerCourriels([preparerCourriel({ a: r.data.courriel, sujet: `Demande reçue — ${a.titre}`, texte, entreprise })]);
    } catch (e) {
      console.error("Accusé de réception de la demande :", e.message);
    }
  }
  return { ok: true };
}

// Bail en cours terminé tout seul quand le bail suivant du même logement a
// commencé (logement reloué après le départ du locataire) — vérification du
// jour des automatisations → nombre de baux terminés
export async function terminerBauxRemplaces(maintenant = new Date()) {
  const auj = jourQuebec(maintenant);
  const actifs = await prisma.bailImmo.findMany({ where: { statut: "ACTIF" }, select: { id: true, logementId: true, dateDebut: true, dateFin: true, terminaisonLe: true } });
  const parLogement = {};
  for (const b of actifs) (parLogement[b.logementId] ||= []).push(b);
  const aTerminer = [];
  for (const baux of Object.values(parLogement)) {
    if (baux.length < 2) continue;
    const commences = baux.filter((b) => Math.floor(new Date(b.dateDebut).getTime() / JOUR) <= auj).sort((x, y) => new Date(y.dateDebut) - new Date(x.dateDebut));
    const dernier = commences[0];
    if (!dernier) continue;
    for (const b of baux) {
      const fin = b.terminaisonLe || b.dateFin;
      if (b.id !== dernier.id && fin && new Date(b.dateDebut) < new Date(dernier.dateDebut) && Math.floor(new Date(fin).getTime() / JOUR) < auj) aTerminer.push(b.id);
    }
  }
  if (aTerminer.length) await prisma.bailImmo.updateMany({ where: { id: { in: aTerminer } }, data: { statut: "TERMINE" } });
  return aTerminer.length;
}
