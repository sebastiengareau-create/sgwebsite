// Ouvre pour vrai les pages de l'appli, comme chaque rôle, et vérifie que
// personne ne tourne en rond, n'arrive sur une page introuvable ni ne voit
// une page plantée. Roule sur GitHub à chaque modification, pour chaque
// profil (.github/workflows/tests.yml).
//
//   npm run test:parcours
//
// L'appli doit rouler (next start) sur ADRESSE (http://localhost:3000 par
// défaut), avec la même base (DATABASE_URL) et le même SESSION_SECRET. Les
// accès et les modules sont changés pendant le test, puis remis : seulement
// sur une base de cet ordinateur, jamais celle d'un client.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { pagesOffertes } from "../lib/rechercheRapideCalculs.js";
import { SECTIONS_EMPRUNTABLES } from "../lib/sectionsMenu.js";

const ADRESSE = (process.env.ADRESSE || "http://localhost:3000").replace(/\/$/, "");
const SECRET = process.env.SESSION_SECRET;
assert.ok(SECRET, "SESSION_SECRET manque.");
assert.ok(["localhost", "127.0.0.1"].includes(new URL(process.env.DATABASE_URL || "postgresql://absente/x").hostname), "DATABASE_URL doit être une base de cet ordinateur (localhost) : ce test change des réglages.");
assert.ok(["localhost", "127.0.0.1"].includes(new URL(ADRESSE).hostname), "ADRESSE doit être sur cet ordinateur (localhost).");

const prisma = new PrismaClient();
const MAX_PAGES = 400; // par rôle, en suivant les liens
const EN_PARALLELE = 6;

const jeton = (u) => {
  const p = Buffer.from(JSON.stringify(u)).toString("base64url");
  return `${p}.${crypto.createHmac("sha256", SECRET).update(p).digest("hex")}`;
};

async function ouvrir(u, chemin) {
  const r = await fetch(ADRESSE + chemin, { redirect: "manual", headers: u ? { cookie: `garage_session=${jeton(u)}` } : {}, signal: AbortSignal.timeout(30000) });
  const html = await r.text();
  // Renvoi : en-tête, ou balise quand la page avait déjà commencé à partir
  const vers = r.headers.get("location") || html.match(/http-equiv="refresh" content="\d+;url=([^"]+)"/)?.[1] || null;
  // Erreur du serveur : statut 500, ou marque laissée dans une page déjà partie
  const plante = r.status >= 500 || /data-dgst="(?!NEXT_|BAILOUT)/.test(html);
  return { statut: r.status, html, vers: vers?.replace(ADRESSE, "").replace(/&amp;/g, "&") || null, plante, introuvable: r.status === 404 || html.includes("NEXT_HTTP_ERROR_FALLBACK;404") };
}

// Suit les renvois depuis une page ; null si tout va bien, sinon le problème
async function suivre(u, depart) {
  const chemin = [];
  for (let page = depart; ; ) {
    if (chemin.includes(page)) return `tourne en rond : ${[...chemin, page].join(" → ")}`;
    chemin.push(page);
    const r = await ouvrir(u, page);
    if (r.plante) return `plante (${r.statut}) : ${chemin.join(" → ")}`;
    if (r.introuvable) return `introuvable : ${chemin.join(" → ")}`;
    if (!r.vers) return page.startsWith("/login") ? `renvoyé à la connexion : ${chemin.join(" → ")}` : null;
    page = r.vers;
  }
}

const problemes = [];
let nb = 0;
async function verifier(titre, u, pages) {
  for (let i = 0; i < pages.length; i += EN_PARALLELE) {
    await Promise.all(pages.slice(i, i + EN_PARALLELE).map(async (p) => {
      nb += 1;
      const probleme = await suivre(u, p).catch((e) => `${p} : ${e.message}`);
      if (probleme) problemes.push(`${titre}, ${u.role} : ${probleme}`);
    }));
  }
}

// Toutes les pages qu'un rôle peut atteindre en cliquant, depuis son accueil
async function explorer(titre, u, departs) {
  const vues = new Set(departs);
  const file = [...departs];
  while (file.length) {
    await Promise.all(file.splice(0, EN_PARALLELE).map(async (p) => {
      nb += 1;
      const r = await ouvrir(u, p).catch((e) => ({ erreur: e.message }));
      if (r.erreur || r.plante) return problemes.push(`${titre}, ${u.role} : ${p} plante (${r.erreur || r.statut})`);
      if (r.introuvable) return problemes.push(`${titre}, ${u.role} : ${p} introuvable`);
      const liens = [...(r.html.matchAll(/<a [^>]*?href="(\/[^"#]*)"/g))].map((m) => m[1].replace(/&amp;/g, "&"));
      for (const l of [r.vers, ...liens]) {
        if (!l || l.startsWith("//") || /^\/(api|login|_next|clients|marque)\b|\.\w{2,4}$/.test(l) || vues.has(l) || vues.size >= MAX_PAGES) continue;
        vues.add(l);
        file.push(l);
      }
    }));
  }
  return vues.size;
}

const api = (u, chemin, options = {}) => fetch(ADRESSE + chemin, { ...options, headers: u ? { cookie: `garage_session=${jeton(u)}` } : {}, signal: AbortSignal.timeout(60000) });

// Recherche rapide (Ctrl+K) : répond pour tous les types, et chaque fiche ou
// page qu'elle offre à ce rôle s'ouvre — jamais un renvoi vers une autre page
const RECHERCHES = ["tremblay", "facture tremblay", "TST101", "2026", "facture 1", "bon 1", "101", "bt 1", "pneus", "gerant", "or", "les", "555", "fr", "logement 2", "unite 1", "%_'\"\\\\ $1", "œuf é"];
async function verifierRecherche(titre, u) {
  const offertes = new Set();
  for (const q of RECHERCHES) {
    const r = await api(u, `/api/recherche?q=${encodeURIComponent(q)}`);
    const data = await r.json().catch(() => null);
    if (r.status !== 200 || !data?.groupes || data.incomplet) { problemes.push(`${titre}, ${u.role} : la recherche « ${q} » a échoué (${r.status}${data?.incomplet ? ", un type en panne" : ""})`); continue; }
    data.groupes.forEach((g) => g.resultats.forEach((x) => offertes.add(x.href)));
  }
  const fiches = offertes.size;
  // Liens du menu de gauche, d'après une page ouverte à tous
  const { html } = await ouvrir(u, "/mon-compte");
  const menu = SECTIONS_EMPRUNTABLES.filter((s) => html.includes(`href="${s.href}"`));
  pagesOffertes(menu, { gerant: ["GERANT", "NIVEAU4", "DEVELOPPEUR"].includes(u.role) }).forEach((p) => offertes.add(p.href));
  const liste = [...offertes];
  for (let i = 0; i < liste.length; i += EN_PARALLELE) {
    await Promise.all(liste.slice(i, i + EN_PARALLELE).map(async (p) => {
      nb += 1;
      const r = await ouvrir(u, p).catch((e) => ({ erreur: e.message }));
      if (r.erreur || r.plante || r.introuvable || r.vers) problemes.push(`${titre}, ${u.role} : la recherche offre ${p}, qui ${r.vers ? `renvoie à ${r.vers}` : r.introuvable ? "est introuvable" : `plante (${r.erreur || r.statut})`}`);
    }));
  }
  // Aperçus d'une facture, d'un bon (ouvert ou facturé), d'une pièce et d'une
  // facture de fournisseur : ils répondent à qui peut ouvrir la page, à personne d'autre ;
  // la photo de cette facture et le logo du fournisseur aussi
  const { id: factureId } = await prisma.facture.findUnique({ where: { numero: "FAC-TREMBLAY" }, select: { id: true } });
  const bons = await prisma.bonTravail.findMany({ where: { numero: { in: ["BON-TREMBLAY", "BON-TREMBLAY-2"] } }, select: { id: true } });
  const depense = await prisma.depense.findFirst({ where: { fournisseur: { nom: "Tremblay Essai-Recherche" } }, select: { id: true, fournisseurId: true, fichiers: { select: { id: true } } } });
  const piece = await prisma.piece.findUnique({ where: { numero: "PIECE-TREMBLAY" }, select: { id: true } });
  const jeuPneus = await prisma.jeuPneus.findUnique({ where: { numero: "PN-TREMBLAY" }, select: { id: true } });
  const aPayer = "/gerant/comptabilite/comptes-a-payer";
  for (const [page, adresse, champ = "totaux"] of [["/secretaire/factures", `/api/factures/${factureId}`], ...bons.map((b) => ["/secretaire", `/api/bons/${b.id}`]), ["/secretaire/inventaire", `/api/inventaire/${piece.id}`, "mouvements"], [aPayer, `/api/depenses/${depense.id}`, "fichiers"], [aPayer, `/api/depenses/fichiers/${depense.fichiers[0].id}`, null], ["/gerant/fournisseurs", `/api/fournisseurs/${depense.fournisseurId}/logo`, null], ["/pneus", `/api/pneus/${jeuPneus.id}`, "historique"]]) {
    const permis = !(await ouvrir(u, page)).vers;
    const apercu = await api(u, adresse);
    const detail = await apercu.json().catch(() => null);
    if (apercu.status !== (permis ? 200 : 403) || (permis && champ && !detail?.[champ])) problemes.push(`${titre}, ${u.role} : l'aperçu ${adresse} répond ${apercu.status}, page ${page} ${permis ? "permise" : "refusée"}`);
  }
  console.log(`  ${u.role} : ${fiches} fiches et ${liste.length - fiches} pages offertes par la recherche`);
}

// Une fiche de chaque sorte au garage (l'atelier de démonstration ne se charge
// pas par-dessus les bons du départ) → fonction qui les retire
async function fichesGarage() {
  const nom = "Tremblay Essai-Recherche";
  const client = await prisma.client.create({ data: { nom, telephone: "(450) 555-0101" } });
  const [vehicule, aVendre] = await Promise.all(["TST 101", "TST 102"].map((plaque) => prisma.vehicule.create({ data: { clientId: client.id, annee: 2026, marque: "Honda", modele: "Civic", plaque } })));
  const fournisseur = await prisma.fournisseur.create({ data: { nom, logo: { create: { donnees: Buffer.from("logo") } } } });
  const f = { fournisseurId: fournisseur.id };
  // Bon facturé et bon ouvert : leurs aperçus aussi sont vérifiés
  const bon = await prisma.bonTravail.create({ data: { numero: "BON-TREMBLAY", clientId: client.id, vehiculeId: vehicule.id, statut: "TERMINE", problemes: { create: { description: "Essai" } } }, include: { problemes: true } });
  const facture = await prisma.facture.create({ data: { bonId: bon.id, numero: "FAC-TREMBLAY", totalPieces: 0, totalMainOeuvre: 100, totalFacture: 100, tauxHoraireUtilise: 100, heuresFacturees: 1, tpsMontant: 5, tvqMontant: 9.98, totalAvecTaxes: 114.98 } });
  const ouvert = await prisma.bonTravail.create({ data: { numero: "BON-TREMBLAY-2", clientId: client.id, vehiculeId: vehicule.id, statut: "EN_COURS", problemes: { create: { description: "Essai" } } }, include: { problemes: true } });
  const creees = [
    ["probleme", ouvert.problemes[0]], ["bonTravail", ouvert], ["facture", facture], ["probleme", bon.problemes[0]], ["bonTravail", bon],
    ["depense", await prisma.depense.create({ data: { ...f, description: nom, montant: 10, dateFacture: new Date(), fichiers: { create: { nom: "facture.pdf", typeMime: "application/pdf", taille: 8, donnees: Buffer.from("%PDF-1.4") } } } })],
    ["commandeFournisseur", await prisma.commandeFournisseur.create({ data: { ...f, numero: "CMD-TREMBLAY" } })],
    ["piece", await prisma.piece.create({ data: { nom, numero: "PIECE-TREMBLAY", prix: 10 } })],
    ["soumission", await prisma.soumission.create({ data: { numero: "SOU-TREMBLAY", clientId: client.id, clientNom: nom, vehiculeId: vehicule.id } })],
    ["rendezVous", await prisma.rendezVous.create({ data: { clientId: client.id, clientNom: nom, date: new Date(), motif: "Essai" } })],
    ["jeuPneus", await prisma.jeuPneus.create({ data: { numero: "PN-TREMBLAY", clientId: client.id, vehiculeId: vehicule.id, saison: "HIVER" } })],
    ["vehiculeVente", await prisma.vehiculeVente.create({ data: { numero: "VAV-TREMBLAY", vehiculeId: aVendre.id } })],
    ["vehicule", vehicule], ["vehicule", aVendre], ["fournisseur", fournisseur], ["client", client],
  ];
  return async () => { for (const [table, { id }] of creees) await prisma[table].deleteMany({ where: { id } }); };
}

const DEMOS = ["immobilier", "copropriete", "elevage"]; // données de démonstration (Administrateur)
const REGLAGES = { OR: [{ cle: { startsWith: "role_defaut_" } }, { cle: { startsWith: "module_" } }] };
const regler = (valeurs) => prisma.$transaction(Object.entries(valeurs).map(([cle, valeur]) => prisma.parametre.upsert({ where: { cle }, create: { cle, valeur }, update: { valeur } })));
const ROLES = ["GERANT", "SECRETAIRE", "MECANICIEN"];
const MODULES = ["calendrier", "comptabilite", "paie", "inspection", "pneus", "productivite", "quarts", "notifications", "documents", "jobs_deplacement", "elevage", "elevage_comptabilite", "copropriete", "copropriete_comptabilite", "immobilier", "immobilier_comptabilite", "abonnements", "abonnements_comptabilite"];
const ENTREES = ["/", "/gerant", "/secretaire", "/mecanicien", "/gerant/parametres", "/immobilier", "/copropriete", "/elevage", "/abonnements", "/mes-taches"];

const avant = await prisma.parametre.findMany({ where: REGLAGES });
try {
  const employes = await Promise.all(ROLES.map(async (role) => {
    const u = await prisma.user.findFirst({ where: { role, actif: true }, select: { id: true, role: true, nom: true } });
    assert.ok(u, `Aucun compte ${role} actif : lance d'abord « npm run seed ».`);
    return u;
  }));
  const developpeur = { id: "developpeur", role: "DEVELOPPEUR", nom: "Développeur" };
  const tous = [...employes, developpeur];

  // 1. Réglages de départ du profil, puis des accès et modules retirés
  for (const u of tous) await verifier("Réglages de départ", u, ENTREES);
  await regler(Object.fromEntries(ROLES.map((r) => [`role_defaut_${r}`, ""])));
  for (const u of employes) await verifier("Aucune section permise", u, ENTREES);
  await prisma.parametre.deleteMany({ where: { cle: { startsWith: "role_defaut_" } } });
  await regler(Object.fromEntries(MODULES.map((m) => [`module_${m}`, "inactif"])));
  for (const u of tous) await verifier("Modules inactifs", u, ENTREES);

  // 2. Tous les modules actifs : chaque page qu'on peut atteindre s'ouvre
  await regler(Object.fromEntries(MODULES.map((m) => [`module_${m}`, "actif"])));
  for (const u of [developpeur, ...employes]) {
    const n = await explorer("Tous les modules", u, ENTREES);
    console.log(`  ${u.role} : ${n} pages ouvertes`);
  }

  // 3. Recherche rapide, avec des fiches de chaque module
  const chargees = [];
  const retirerFiches = await fichesGarage();
  for (const d of DEMOS) if ((await api(developpeur, `/api/administrateur/${d}-demo`, { method: "POST" })).ok) chargees.push(d);
  try {
    for (const u of [developpeur, ...employes]) await verifierRecherche("Recherche rapide", u);
    await regler(Object.fromEntries(ROLES.map((r) => [`role_defaut_${r}`, ""])));
    for (const u of employes) await verifierRecherche("Recherche sans section permise", u);
    if ((await api(null, "/api/recherche?q=tremblay")).status !== 401) problemes.push("La recherche répond sans connexion");
    const { id } = await prisma.facture.findUnique({ where: { numero: "FAC-TREMBLAY" }, select: { id: true } });
    if ((await api(null, `/api/factures/${id}`)).ok) problemes.push("L'aperçu d'une facture répond sans connexion");
  } finally {
    await retirerFiches();
    for (const d of chargees) await api(developpeur, `/api/administrateur/${d}-demo`, { method: "DELETE" });
  }

  // 4. Sans connexion : la page de connexion et la santé répondent
  const connexion = await ouvrir(null, "/login");
  if (connexion.statut !== 200 || connexion.plante) problemes.push(`Page de connexion : statut ${connexion.statut}`);
  const sante = await ouvrir(null, "/api/sante");
  if (sante.statut !== 200) problemes.push(`/api/sante : statut ${sante.statut}`);
} finally {
  await prisma.parametre.deleteMany({ where: REGLAGES });
  await prisma.parametre.createMany({ data: avant });
  await prisma.$disconnect();
}

if (problemes.length) {
  console.error(`\n${problemes.length} problème${problemes.length > 1 ? "s" : ""} :`);
  for (const p of problemes) console.error(`  ✗ ${p}`);
  process.exitCode = 1;
} else {
  console.log(`\n${nb} pages ouvertes, aucun problème.`);
}
