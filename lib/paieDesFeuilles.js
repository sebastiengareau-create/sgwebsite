// Entre les Feuilles de temps et la Paie : la paie de ces dates est-elle faite,
// qui n'y est pas, et chez qui les heures (ou la prime) ont changé après. Les
// textes et les états : lib/quartsVisuel.js (Le signe de la paie).
//
// Un changement se remarque quand deux choses sont vraies : la feuille a bougé
// après le calcul de la paie (le journal des corrections, ou une paie calculée
// avant la fin de sa période), et la paie donnerait autre chose aujourd'hui.
// Changer les règles de calcul ne fait donc pas ressortir les vieilles paies.

import { paieActive } from "./accesPaie";
import { notifier } from "./notifications";
import { calculerPaiePourEmploye } from "./paie";
import { primesFeuilles } from "./preparationPaie";
import { prisma } from "./prisma";
import { chargerJoursParEmploye, journaliser, quartsActif } from "./quarts";
import { ecartEnClair, heuresAPayer, periodeCourte, texteReglee } from "./quartsVisuel";
import { decalerCle } from "./regroupementDates";
import { dateAujourdhuiQuebec, dateQuebecStr, limitesJourQuebec } from "./temps";

export const ECART_HEURES = 0.02; // sous ce seuil, les heures n'ont pas changé
const JOURS_SURVEILLES = 90; // la page Paie remonte jusque-là
const CORRECTIONS = ["AJOUT", "MODIFICATION", "SUPPRESSION", "PAYE", "ACCEPTATION"];
const r2 = (n) => Math.round((n || 0) * 100) / 100;
const midi = (cle) => new Date(`${cle}T12:00:00Z`);
const cleJour = (d) => new Date(d).toISOString().slice(0, 10); // journées civiles, ancrées à midi UTC
const PAIE = {
  id: true, employeId: true, statut: true, creeLe: true, periodeDebut: true, periodeFin: true, dateVersement: true, heuresTravaillees: true, heuresSupplementaires: true, heuresHorodateur: true, boni: true,
  employe: { select: { nom: true, typeRemuneration: true } }, lot: { select: { id: true, numero: true, statut: true, dateVersementPrevue: true, comptabiliseLe: true, creeLe: true } },
};
// Les paies régulières qui touchent ces dates
const paiesEntre = (debut, fin, plus = {}) => prisma.paie.findMany({ where: { typePaie: "REGULIERE", periodeDebut: { lte: midi(fin) }, periodeFin: { gte: midi(debut) }, ...plus }, select: PAIE, orderBy: { creeLe: "asc" } });

// Heures de la période, aujourd'hui, telles que la paie les lit : présence des
// quarts, ou durée des poinçons. Map employeId → heures
export async function heuresDuJour(debut, fin, quarts) {
  const bornes = { debut: limitesJourQuebec(debut).debut, fin: limitesJourQuebec(fin).fin };
  if (quarts) {
    const { parEmploye } = await chargerJoursParEmploye(bornes.debut, bornes.fin);
    return new Map([...parEmploye].map(([id, jours]) => [id, [...jours.values()].filter((j) => !j.enCours && j.dateStr >= debut && j.dateStr <= fin).reduce((t, j) => t + j.payees, 0)]));
  }
  const requete = { where: { fin: { not: null }, debut: { gte: bornes.debut, lte: bornes.fin } }, select: { employeId: true, debut: true, fin: true } };
  const heures = new Map();
  for (const e of (await Promise.all([prisma.entreeTemps.findMany(requete), prisma.entreeTempsInterne.findMany(requete)])).flat()) heures.set(e.employeId, (heures.get(e.employeId) || 0) + (e.fin - e.debut) / 3600000);
  return heures;
}

// Celles qui ne correspondent plus aux feuilles de temps. paies : PAIE.
// → [{ paieId, lotId, numero, debut, fin, employeId, nom, paye, maintenant (en
// heures, congés fériés compris), prime: { avant, maintenant } | null }]
async function ecartsDesPaies(paies) {
  const aujourdhui = dateAujourdhuiQuebec();
  const siennes = paies.filter((p) => p.statut !== "CORRIGEE").map((p) => ({ ...p, debut: cleJour(p.periodeDebut), fin: cleJour(p.periodeFin) })).filter((p) => p.fin < aujourdhui);
  if (!siennes.length) return [];
  const journal = await prisma.correctionQuart.findMany({
    where: { employeId: { in: [...new Set(siennes.map((p) => p.employeId))] }, action: { in: [...CORRECTIONS, "PRIME", "PAIE_REGLEE"] }, jour: { gte: siennes.map((p) => p.debut).sort()[0], lte: siennes.map((p) => p.fin).sort().at(-1) } },
    orderBy: { creeLe: "desc" }, select: { employeId: true, jour: true, action: true, ancienne: true, nouvelle: true, creeLe: true },
  });
  const depuis = (p, actions, jours = (j) => j >= p.debut && j <= p.fin) => journal.some((c) => c.employeId === p.employeId && actions.includes(c.action) && jours(c.jour) && c.creeLe > p.creeLe);
  const heures = new Map(), primes = new Map(); // par période : relues une seule fois
  const lire = (carte, p, geste) => { const cle = `${p.debut} ${p.fin}`; if (!carte.has(cle)) carte.set(cle, geste(p.debut, p.fin)); return carte.get(cle); };

  const ecarts = [];
  for (const p of siennes) {
    const e = { paieId: p.id, lotId: p.lot?.id || null, numero: p.lot?.numero || null, debut: p.debut, fin: p.fin, employeId: p.employeId, nom: p.employe.nom, paye: 0, maintenant: 0, prime: null };
    if (p.employe.typeRemuneration !== "SALAIRE" && p.heuresHorodateur != null && (depuis(p, CORRECTIONS) || p.creeLe < limitesJourQuebec(p.fin).fin)) {
      // Des heures changées à la main dans la paie n'en font pas partie : on
      // compare d'abord ce qui était pointé au moment du calcul
      const pointees = (await lire(heures, p, (d, f) => heuresDuJour(d, f, true))).get(p.employeId) || 0;
      const r = Math.abs(pointees - p.heuresHorodateur) > ECART_HEURES && (await calculerPaiePourEmploye(p.employeId, { periodeDebut: p.periodeDebut, periodeFin: p.periodeFin, dateVersement: p.dateVersement || p.lot?.dateVersementPrevue || p.periodeFin, typePaie: "REGULIERE" }));
      if (r && !r.erreur) {
        const feries = (r.feries || []).reduce((t, f) => t + f.heures, 0), paye = r2(p.heuresTravaillees + p.heuresSupplementaires + feries), maintenant = r2(r.heuresTravaillees + r.heuresSupplementaires + feries);
        if (Math.abs(maintenant - paye) > ECART_HEURES) Object.assign(e, { paye, maintenant });
      }
    }
    if (depuis(p, ["PRIME"], (j) => j === p.debut)) {
      const prime = (await lire(primes, p, primesFeuilles))[p.employeId] || 0;
      if (Math.abs(prime - (p.boni || 0)) > 0.005) e.prime = { avant: r2(p.boni), maintenant: prime };
    }
    if (e.paye === e.maintenant && !e.prime) continue;
    // Réglé autrement (à la paie suivante…) : ne revient que si ça change encore
    const reglee = journal.find((c) => c.employeId === p.employeId && c.action === "PAIE_REGLEE" && c.ancienne === (e.numero || p.id));
    if (reglee?.nouvelle !== texteReglee(e)) ecarts.push(e);
  }
  return ecarts.sort((a, b) => Math.abs(b.maintenant - b.paye) - Math.abs(a.maintenant - a.paye));
}

// Pour la page Paie : les paies déjà versées des trois derniers mois, et celles
// du lot affiché
export async function paiesARevoir(lotId = null) {
  if (!(await quartsActif())) return [];
  const debut = decalerCle(dateAujourdhuiQuebec(), -JOURS_SURVEILLES);
  return ecartsDesPaies(await prisma.paie.findMany({ where: { typePaie: "REGULIERE", statut: "VERSEE", OR: [{ periodeFin: { gte: midi(debut) } }, ...(lotId ? [{ lotId }] : [])] }, select: PAIE }));
}

// Pour la page Feuilles de temps : où en est la paie de cette période, ou null.
// feuilles : chargerFeuillesTemps ; montants : l'accès à la page Paie. Sans lui,
// le signe seulement, sans prime ni lien
export async function paieDesFeuilles({ debut, fin }, feuilles, { montants }) {
  const paies = await paiesEntre(debut, fin);
  if (!paies.length) return null;
  const comptent = paies.filter((p) => p.statut !== "CORRIGEE"), ids = (l) => [...new Set(l.map((p) => p.employeId))];
  // La période est-elle payée en entier (une paie, ou deux qui se suivent) ?
  let couverte = comptent.length > 0;
  for (let j = debut; couverte && j <= fin; j = decalerCle(j, 1)) couverte = comptent.some((p) => cleJour(p.periodeDebut) <= j && cleJour(p.periodeFin) >= j);
  // Celle de l'équipe, pas celle refaite ensuite pour une seule personne
  const lots = new Map();
  for (const p of paies) { const cle = p.lot?.id || p.id; lots.set(cle, [...(lots.get(cle) || []), p]); }
  const equipe = [...lots.values()].filter((l) => l.some((p) => p.statut !== "CORRIGEE")).sort((a, b) => b.length - a.length || b[0].periodeFin - a[0].periodeFin)[0] || paies, { lot } = equipe[0];
  const faite = lot ? lot.statut === "COMPTABILISEE" : equipe.some((p) => p.statut === "VERSEE"), versement = cleJour(lot?.dateVersementPrevue || equipe[0].dateVersement || equipe[0].periodeFin);
  const etat = couverte ? (faite ? "FAITE" : "PREPARATION") : null;

  // Des heures à payer, et aucune paie
  let oublies = etat && fin < dateAujourdhuiQuebec() ? feuilles.filter((f) => f.employe.typeRemuneration !== "SALAIRE" && heuresAPayer(f) > 0 && !paies.some((p) => p.employeId === f.employe.id)).map((f) => f.employe.id) : [];
  if (oublies.length) {
    // Quelqu'un qui pointe depuis longtemps sans jamais être payé ici (le
    // propriétaire…) n'est pas oublié
    const dejaPayes = new Set((await prisma.paie.findMany({ where: { employeId: { in: oublies } }, distinct: ["employeId"], select: { employeId: true } })).map((p) => p.employeId));
    const avant = await prisma.lotPaie.findFirst({ where: { typePaie: "REGULIERE", statut: "COMPTABILISEE", periodeFin: { lt: midi(debut) } }, orderBy: { periodeFin: "desc" }, select: { periodeFin: true } });
    const anciens = avant ? await prisma.quart.findMany({ where: { employeId: { in: oublies }, debut: { lte: limitesJourQuebec(cleJour(avant.periodeFin)).fin } }, distinct: ["employeId"], select: { employeId: true } }) : [];
    oublies = oublies.filter((id) => dejaPayes.has(id) || !anciens.some((q) => q.employeId === id));
  }
  const ecarts = (await ecartsDesPaies(comptent)).map(({ employeId, paieId, lotId, paye, maintenant, prime }) => ({ employeId, paye, maintenant, prime: prime && (montants ? prime : {}), ...(montants && { paieId, lotId }) }));
  return {
    etat, numero: lot?.numero || null, le: lot?.comptabiliseLe ? dateQuebecStr(lot.comptabiliseLe) : versement, versement, ...(montants && { lotId: lot?.id || null }),
    debut: cleJour(equipe[0].periodeDebut), fin: cleJour(equipe[0].periodeFin), payes: ids(comptent.filter((p) => p.statut === "VERSEE")), traiter: faite ? ids(comptent.filter((p) => p.statut === "BROUILLON")) : [],
    refaire: ids(paies).filter((id) => !comptent.some((p) => p.employeId === id)), oublies, ecarts,
  };
}

// La paie de quelqu'un, versée : ce qui a changé depuis, ou null
export async function ecartDeLaPaie(id) {
  const paie = await prisma.paie.findUnique({ where: { id }, select: { ...PAIE, typePaie: true } });
  return paie?.typePaie === "REGULIERE" ? { paie, ecart: (await ecartsDesPaies([paie]))[0] || null } : { paie, ecart: null };
}
// « C'est réglé » : l'écart est noté au journal, la paie ne change pas
export async function reglerEcart(session, id) {
  const { paie, ecart } = await ecartDeLaPaie(id);
  if (!paie) return false;
  if (ecart) await journaliser(session, { employe: { id: ecart.employeId, nom: ecart.nom }, jour: ecart.debut, action: "PAIE_REGLEE", ancienne: ecart.numero || ecart.paieId, nouvelle: texteReglee(ecart) });
  await oublierAvis([id]);
  return true;
}

const adressePaie = (e) => `/gerant/paie?${e.lotId ? `lot=${e.lotId}&` : ""}paie=${e.paieId}`;
// L'avis d'un écart n'est plus à lire quand il est réglé, ou remplacé
const oublierAvis = (ids) => prisma.notification.deleteMany({ where: { type: "PAIE_A_REVOIR", lue: false, OR: ids.map((id) => ({ url: { endsWith: `paie=${id}` } })) } });
// Après une correction : la cloche, si sa paie est déjà versée et ne correspond
// plus. Une seule fois par paie : le dernier avis remplace le précédent. Ne
// lance jamais d'erreur : la correction est faite.
export async function aviserPaieARevoir(session, employeId, jour) {
  try {
    if (!(await paieActive())) return;
    const paies = await paiesEntre(jour, jour, { employeId, statut: "VERSEE" });
    if (!paies.length) return;
    const ecarts = await ecartsDesPaies(paies);
    await oublierAvis(paies.map((p) => p.id));
    for (const e of ecarts) {
      await notifier("PAIE_A_REVOIR", {
        sauf: [session.id], titre: `${e.nom} : ${ecartEnClair(e).court.replace(/^./, (c) => c.toLowerCase())}`,
        corps: `Sa feuille de temps a été corrigée par ${session.nom} après sa paie du ${periodeCourte(e)}${e.numero ? ` (${e.numero})` : ""}.`, url: adressePaie(e), tag: `paie-${e.paieId}`,
      });
    }
  } catch (err) {
    console.error("Paie à revoir, avis non envoyé :", err.message || err);
  }
}
