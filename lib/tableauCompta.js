// Page Comptabilité (app/gerant/comptabilite), côté serveur : les comptes avec
// ce que chaque mois leur ajoute, les mois et leur fermeture, ce qui est dû aux
// gouvernements, la banque à classer, les factures en retard et la liste « À
// faire ». Les calculs et les textes : lib/comptaVisuel.js. Tout ce qui sort
// d'ici est du JSON. Les écritures se chargent à part (lib/ecrituresCompta.js).

import { accesPaieActif } from "./accesPaie";
import { aAccesSection, estGerantOuDev } from "./auth";
import { obtenirChecklist } from "./checklistFermeture";
import { assurerCategoriesDepense, CODE_CATEGORIE_INVENTAIRE } from "./comptabilite";
import { decalerCleMois, etapesFermeture, FREQUENCES, joursEntre, lireFrequence, listeAFaire, moisDesLivres, remisesDues } from "./comptaVisuel";
import { calculerPrevisionTresorerie } from "./previsions";
import { prisma } from "./prisma";
import { comptesBanqueRemise, NUMEROS_REMISE } from "./remisesGouvernementales";
import { dateAujourdhuiQuebec, dateQuebecStr, FUSEAU, limitesJourQuebec } from "./temps";
import { assurerComptesTresorerie } from "./tresorerie";
import { calculerSuggestions, reparerStatuts } from "./transactionsBancaires";

const NORMAL_DEBIT = ["ACTIF", "DEPENSE"]; // ces genres de compte augmentent au débit
const EN_RETARD = 30; // jours depuis l'émission d'une facture de client
const r2 = (n) => Math.round((n || 0) * 100) / 100;
const jourUtc = (d) => (d ? new Date(d).toISOString().slice(0, 10) : null); // relevés de banque : journées ancrées à midi UTC

// Ce que chaque mois (heure du Québec) ajoute à chaque compte, au débit et au
// crédit ; et le nombre d'écritures de chaque mois
const fluxParMois = () => prisma.$queryRaw`
  SELECT l."compteId" AS id, to_char(e.date AT TIME ZONE 'UTC' AT TIME ZONE ${FUSEAU}, 'YYYY-MM') AS mois, SUM(l.debit)::float AS debit, SUM(l.credit)::float AS credit, COUNT(*)::int AS nb
  FROM "LigneEcriture" l JOIN "EcritureComptable" e ON e.id = l."ecritureId" GROUP BY 1, 2`;
const ecrituresParMois = () => prisma.$queryRaw`
  SELECT to_char(date AT TIME ZONE 'UTC' AT TIME ZONE ${FUSEAU}, 'YYYY-MM') AS mois, COUNT(*)::int AS nb FROM "EcritureComptable" GROUP BY 1`;

// Ce qui a été remis aux gouvernements (ou au régime, à l'assureur) : les
// écritures qui ne touchent que des comptes à remettre et un compte de banque.
// Une paie annulée ou une dépense avec taxes n'en sont pas
async function versementsParMois() {
  const lignes = await prisma.$queryRaw`
    SELECT c.numero, to_char(e.date AT TIME ZONE 'UTC' AT TIME ZONE ${FUSEAU}, 'YYYY-MM') AS mois, SUM(l.debit - l.credit)::float AS montant
    FROM "LigneEcriture" l JOIN "EcritureComptable" e ON e.id = l."ecritureId" JOIN "Compte" c ON c.id = l."compteId"
    WHERE c.numero = ANY(${NUMEROS_REMISE})
      AND EXISTS (SELECT 1 FROM "LigneEcriture" b JOIN "CompteTresorerie" t ON t."compteId" = b."compteId" WHERE b."ecritureId" = e.id)
      AND NOT EXISTS (
        SELECT 1 FROM "LigneEcriture" x JOIN "Compte" xc ON xc.id = x."compteId" LEFT JOIN "CompteTresorerie" xt ON xt."compteId" = xc.id
        WHERE x."ecritureId" = e.id AND xt.id IS NULL AND xc.numero <> '1000' AND NOT (xc.numero = ANY(${NUMEROS_REMISE})))
    GROUP BY 1, 2`;
  const par = {};
  for (const { numero, mois, montant } of lignes) (par[numero] ||= {})[mois] = r2(montant);
  return par;
}

// Les transactions importées pas encore classées, avec la proposition de
// l'appli pour chacune ; et ce qu'il faut pour les classer autrement
async function banqueAClasser(tresorerie) {
  const orphelines = await prisma.transactionBancaire.findMany({ where: { statut: { in: ["ASSOCIEE", "AJOUTEE"] }, lignes: { none: {} } }, distinct: ["compteTresorerieId"], select: { compteTresorerieId: true } });
  for (const o of orphelines) await reparerStatuts(o.compteTresorerieId); // l'écriture a été supprimée : elles reviennent
  const toutes = await prisma.transactionBancaire.findMany({ where: { statut: "A_EXAMINER", compteTresorerie: { actif: true } }, orderBy: [{ date: "desc" }, { description: "asc" }] });
  if (!toutes.length) return { transactions: [], classer: null };
  const parCompte = tresorerie.map((t) => [t, toutes.filter((x) => x.compteTresorerieId === t.id)]).filter(([, l]) => l.length);
  const suggestions = Object.assign({}, ...(await Promise.all(parCompte.map(([t, l]) => calculerSuggestions(t, l)))));
  await assurerCategoriesDepense();
  const [fournisseurs, categories, comptesGl, derniers, parametres] = await Promise.all([
    prisma.fournisseur.findMany({ where: { actif: true }, select: { id: true, nom: true }, orderBy: { nom: "asc" } }),
    prisma.categorieDepense.findMany({ where: { actif: true, code: { not: CODE_CATEGORIE_INVENTAIRE } }, select: { id: true, nom: true }, orderBy: { nom: "asc" } }),
    prisma.compte.findMany({ where: { actif: true }, select: { numero: true, nom: true, type: true }, orderBy: { numero: "asc" } }),
    prisma.depense.findMany({ distinct: ["fournisseurId"], orderBy: { creeLe: "desc" }, select: { fournisseurId: true, lignes: { select: { categorieDepenseId: true }, take: 1 } } }),
    prisma.parametre.findMany({ where: { cle: { in: ["tps_taux", "tvq_taux"] } } }),
  ]);
  const taux = Object.fromEntries(parametres.map((p) => [p.cle, Number(p.valeur)]));
  return {
    transactions: toutes.map((t) => ({ id: t.id, compte: t.compteTresorerieId, date: jourUtc(t.date), montant: t.montant, description: t.description, reference: t.reference, suggestion: suggestions[t.id] || null })),
    classer: {
      fournisseurs, categories, comptesGl, tpsTaux: taux.tps_taux || 5, tvqTaux: taux.tvq_taux || 9.975,
      dernierPosteParFournisseur: Object.fromEntries(derniers.filter((d) => d.lignes[0]).map((d) => [d.fournisseurId, d.lignes[0].categorieDepenseId])),
    },
  };
}
// Reconnues à coup sûr, ou classées comme la dernière fois : elles s'acceptent
// d'un coup
const reconnue = (t) => !!t.suggestion && (t.suggestion.certitude === "SURE" || t.suggestion.type === "REGLE");

export async function chargerCompta(session) {
  const aujourdhui = dateAujourdhuiQuebec(), courant = aujourdhui.slice(0, 7), passe = decalerCleMois(courant, -1);
  await assurerComptesTresorerie();
  const tresorerie = await prisma.compteTresorerie.findMany({ where: { actif: true }, select: { id: true, nom: true, categorie: true, compteId: true, compte: { select: { numero: true } } }, orderBy: [{ ordre: "asc" }, { nom: "asc" }] });

  const [
    fiches, flux, parMois, versements, lignesPeriodes, conciliations, releves, banque, depenses, factures, prevision, parametres, comptesRemise, moi,
    operations, fournisseurs, inventaire, fichesClients, paie,
  ] = await Promise.all([
    prisma.compte.findMany({ select: { id: true, numero: true, nom: true, type: true, typeCharge: true, actif: true }, orderBy: { numero: "asc" } }),
    fluxParMois(), ecrituresParMois(), versementsParMois(),
    prisma.periodeComptable.findMany({ select: { annee: true, mois: true, statut: true, statutParNom: true, statutLe: true } }),
    prisma.rapprochementBancaire.groupBy({ by: ["compteTresorerieId"], _max: { dateRapprochement: true } }),
    prisma.transactionBancaire.groupBy({ by: ["compteTresorerieId"], _max: { date: true } }),
    banqueAClasser(tresorerie),
    prisma.depense.findMany({ where: { statut: "IMPAYEE", dateEcheance: { lt: limitesJourQuebec(aujourdhui).debut } }, select: { id: true, montant: true, dateEcheance: true, fournisseur: { select: { nom: true, telephone: true } } }, orderBy: { dateEcheance: "asc" } }),
    prisma.facture.findMany({ where: { statut: "IMPAYEE" }, select: { numero: true, bonId: true, totalAvecTaxes: true, montantPaye: true, dateEmission: true, bon: { select: { client: { select: { nom: true, telephone: true } } } } }, orderBy: { dateEmission: "asc" } }),
    calculerPrevisionTresorerie(),
    prisma.parametre.findMany({ where: { cle: { in: Object.values(FREQUENCES).map((f) => f.cle) } } }),
    comptesBanqueRemise(),
    prisma.user.findUnique({ where: { id: session.id }, select: { estSuperAdmin: true } }),
    ...["operations", "fournisseurs", "inventaire", "clients"].map((s) => aAccesSection(session, s)), accesPaieActif(session),
  ]);

  // Les comptes : les actifs, et ceux retirés qui ont encore des écritures
  const parFiche = {}, taxes = {};
  for (const f of flux) (parFiche[f.id] ||= []).push(f);
  const comptes = fiches.filter((c) => c.actif || parFiche[c.id]).map((c) => {
    const lignes = parFiche[c.id] || [], sens = NORMAL_DEBIT.includes(c.type) ? 1 : -1;
    if (c.numero === "2000" || c.numero === "2010") taxes[c.numero] = Object.fromEntries(lignes.map((l) => [l.mois, [r2(l.debit), r2(l.credit)]]));
    return { ...c, nb: lignes.reduce((t, l) => t + l.nb, 0), flux: Object.fromEntries(lignes.map((l) => [l.mois, r2(sens * (l.debit - l.credit))])) };
  });
  const parCompte = Object.fromEntries(comptes.map((c) => [c.id, c]));

  const periodes = Object.fromEntries(lignesPeriodes.map((p) => [`${p.annee}-${String(p.mois).padStart(2, "0")}`, { statut: p.statut, par: p.statutParNom, le: p.statutLe ? dateQuebecStr(p.statutLe) : null }]));
  const mois = moisDesLivres(comptes, { nbParMois: Object.fromEntries(parMois.map((m) => [m.mois, m.nb])), periodes, aujourdhui });

  const derniere = Object.fromEntries(conciliations.map((c) => [c.compteTresorerieId, dateQuebecStr(c._max.dateRapprochement)])), releve = Object.fromEntries(releves.map((r) => [r.compteTresorerieId, jourUtc(r._max.date)]));
  const banques = tresorerie.map((t) => {
    const l = banque.transactions.filter((x) => x.compte === t.id);
    return { id: t.id, nom: t.nom, categorie: t.categorie, numero: t.compte.numero, compteId: t.compteId, aClasser: l.length, reconnues: l.filter(reconnue).length, derniere: derniere[t.id] || null, releve: releve[t.id] || null, nb: parCompte[t.compteId]?.nb || 0 };
  });

  const jours = (date) => joursEntre(dateQuebecStr(date), aujourdhui);
  const echues = depenses.map((d) => ({ id: d.id, nom: d.fournisseur.nom, telephone: d.fournisseur.telephone, montant: r2(d.montant), date: dateQuebecStr(d.dateEcheance), jours: jours(d.dateEcheance) }));
  const dues = factures.map((f) => ({ bon: f.bonId, numero: f.numero, nom: f.bon.client?.nom || "Client", telephone: f.bon.client?.telephone, montant: r2(f.totalAvecTaxes - f.montantPaye), date: dateQuebecStr(f.dateEmission), jours: jours(f.dateEmission) })).filter((f) => f.montant > 0.005);
  const enTranche = (min, max) => r2(dues.filter((f) => f.jours >= min && f.jours <= max).reduce((t, f) => t + f.montant, 0));
  const clients = dues.filter((f) => f.jours > EN_RETARD);

  const reglages = Object.fromEntries(parametres.map((p) => [p.cle, p.valeur])), frequences = Object.fromEntries(Object.entries(FREQUENCES).map(([genre, f]) => [genre, lireFrequence(genre, reglages[f.cle])]));
  const remises = remisesDues({ comptes, versements, taxes, frequences, aujourdhui });

  // Les étapes pour fermer le mois passé ; celles d'un autre mois se lisent
  // quand on l'ouvre
  const aFermer = mois.find((m) => m.cle === passe && ["A_FERMER", "VERROUILLE"].includes(m.etat));
  const enBanque = banques.filter((b) => b.categorie !== "CAISSE" && b.nb > 0);
  const etapes = aFermer ? etapesFermeture({ checklist: await obtenirChecklist(...passe.split("-").map(Number)), banques: enBanque, cle: passe }) : [];

  return {
    aujourdhui, comptes, mois, periodes, banques, remises, frequences, echues, clients, nbDues: dues.length, etapes: { [passe]: etapes },
    ages: [["0 à 30 jours", enTranche(-Infinity, 30)], ["31 à 60 jours", enTranche(31, 60)], ["61 à 90 jours", enTranche(61, 90)], ["Plus de 90 jours", enTranche(91, Infinity)]],
    transactions: banque.transactions, classer: banque.classer, comptesRemise, prevision,
    liste: listeAFaire({ remises, echues, clients, banques, mois, etapes, aujourdhui }),
    acces: { operations, fournisseurs, paie, inventaire, clients: fichesClients, reglages: estGerantOuDev(session), renommer: session.role === "DEVELOPPEUR" || !!moi?.estSuperAdmin },
  };
}
