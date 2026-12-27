// Les écritures comptables, telles que la Comptabilité les montre : celles d'un
// mois, ou les dernières d'un compte, chacune avec la page de la pièce d'où elle
// vient ; et la vérification d'une écriture faite à la main (nouvelle ou
// corrigée).

import { aAccesSection } from "./auth";
import { argent } from "./format";
import { prisma } from "./prisma";
import { dateQuebecStr, limitesMoisQuebec } from "./temps";

const r2 = (n) => Math.round((n || 0) * 100) / 100;
const C = "/gerant/comptabilite";
const base = (source) => String(source || "MANUEL").replace(/_CORRECTION$/, "");

// Les pages qui ne dépendent pas de la pièce
const PAGES = {
  TRANSACTION_BANCAIRE: ["Voir la banque", `${C}/transactions-bancaires`], OUVERTURE: ["Voir les soldes d'ouverture", `${C}/ouverture`], REMISE_GOUVERNEMENTALE: ["Voir les remises", `${C}/remise-gouvernementale`],
  AMORTISSEMENT: ["Voir les équipements", `${C}/immobilisations`], IMMOBILISATION_ACQUISE: ["Voir les équipements", `${C}/immobilisations`],
};
const MODULES = [[/^IMMO_/, "Ouvrir l'Immobilier", "/immobilier/comptabilite"], [/^COPRO_/, "Ouvrir la Copropriété", "/copropriete/comptabilite"], [/^ABO_/, "Ouvrir les Abonnements", "/abonnements/comptabilite"], [/^ELEVAGE_/, "Ouvrir la Ferme", "/elevage/comptabilite"]];

// { id de l'écriture: { texte, page } } — seulement les pages que la personne
// peut ouvrir, et les pièces qui existent encore
async function liensDesPieces(ecritures, session) {
  const ids = (...sources) => [...new Set(ecritures.filter((e) => e.sourceId && sources.includes(base(e.source))).map((e) => e.sourceId))];
  const lire = (modele, liste, select, si = true) => (si && liste.length ? prisma[modele].findMany({ where: { id: { in: liste } }, select: { id: true, ...select } }) : []);
  const [operations, fournisseurs, paie, inventaire, clients] = await Promise.all(["operations", "fournisseurs", "paie", "inventaire", "clients"].map((s) => aAccesSection(session, s)));
  const [factures, depenses, paies, ventes, depots, credits] = await Promise.all([
    lire("facture", ids("FACTURE_EMISE", "FACTURE_PAYEE"), { bonId: true }, operations), lire("depense", ids("DEPENSE_RECUE", "DEPENSE_PAYEE"), {}, fournisseurs), lire("paie", ids("PAIE"), { lotId: true }, paie),
    lire("factureVente", ids("VENTE_VEHICULE_EMISE", "VENTE_VEHICULE_PAYEE"), { vehiculeVenteId: true }, inventaire), lire("depotClient", ids("DEPOT_CLIENT"), { bonId: true, soumissionId: true }, operations), lire("creditClient", ids("CREDIT_CLIENT"), { clientId: true }, clients),
  ]);
  const par = (liste, page) => Object.fromEntries(liste.map((x) => [x.id, page(x)]));
  const pages = {
    facture: par(factures, (f) => ["Ouvrir la facture", `/bons/${f.bonId}`]), depense: par(depenses, (d) => ["Ouvrir la facture", `${C}/comptes-a-payer?voir=${d.id}`]),
    paie: par(paies, (p) => ["Ouvrir la paie", p.lotId ? `/gerant/paie?lot=${p.lotId}&paie=${p.id}` : `/gerant/paie/${p.id}/talon`]), vente: par(ventes, (v) => ["Ouvrir la vente", `/secretaire/inventaire/vehicules/${v.vehiculeVenteId}`]),
    depot: par(depots, (d) => (d.bonId ? ["Ouvrir le bon", `/bons/${d.bonId}`] : d.soumissionId ? ["Ouvrir la soumission", `/secretaire/operations/soumissions/${d.soumissionId}/modifier`] : null)), credit: par(credits, (c) => ["Ouvrir le client", `/secretaire/clients/${c.clientId}`]),
  };
  const DE = { FACTURE_EMISE: "facture", FACTURE_PAYEE: "facture", DEPENSE_RECUE: "depense", DEPENSE_PAYEE: "depense", PAIE: "paie", VENTE_VEHICULE_EMISE: "vente", VENTE_VEHICULE_PAYEE: "vente", DEPOT_CLIENT: "depot", CREDIT_CLIENT: "credit" };
  return Object.fromEntries(ecritures.map((e) => {
    const source = base(e.source), module = MODULES.find(([motif]) => motif.test(source));
    const lien = DE[source] ? pages[DE[source]][e.sourceId] : PAGES[source] || (module && module.slice(1));
    return [e.id, lien ? { texte: lien[0], page: lien[1] } : null];
  }));
}

const LIGNES = { select: { debit: true, credit: true, rapproche: true, transactionBancaireId: true, compteId: true, compte: { select: { numero: true, nom: true } } } };

// mois : { annee, mois } ; ou compteId : les dernières de ce compte (limite).
// → [{ id, numero, date (jour du Québec), description, reference, source,
// creePar, total, montant (sur ce compte : débit − crédit), conciliee, lignes:
// [{ numero, nom, debit, credit }], lien: { texte, page } ou null }], la plus
// récente d'abord
export async function chargerEcritures(session, { mois, compteId, limite }) {
  const { debut, fin } = mois ? limitesMoisQuebec(mois.annee, mois.mois) : {};
  const ecritures = await prisma.ecritureComptable.findMany({
    where: mois ? { date: { gte: debut, lte: fin } } : { lignes: { some: { compteId } } },
    include: { lignes: LIGNES }, orderBy: [{ date: "desc" }, { creeLe: "desc" }], ...(limite && { take: limite }),
  });
  const liens = await liensDesPieces(ecritures, session);
  return ecritures.map((e) => ({
    id: e.id, numero: e.numero, date: dateQuebecStr(e.date), description: e.description, reference: e.reference, source: e.source, creePar: e.creePar,
    total: r2(e.lignes.reduce((t, l) => t + l.debit, 0)), conciliee: e.lignes.some((l) => l.rapproche || l.transactionBancaireId),
    ...(compteId && { montant: r2(e.lignes.filter((l) => l.compteId === compteId).reduce((t, l) => t + l.debit - l.credit, 0)) }),
    lignes: e.lignes.map((l) => ({ numero: l.compte.numero, nom: l.compte.nom, debit: r2(l.debit), credit: r2(l.credit) })).sort((a, b) => (b.debit > 0) - (a.debit > 0) || b.debit + b.credit - a.debit - a.credit),
    lien: liens[e.id],
  }));
}

// Le jour écrit (« 2027-01-01 »), à midi UTC : le même jour partout au Québec.
// (À minuit UTC, une écriture du 1er tombait dans le mois d'avant.)
const JOUR = /^\d{4}-\d{2}-\d{2}$/;
const lireJour = (date) => new Date(JOUR.test(date) ? `${date}T12:00:00Z` : date);
// L'inverse, pour corriger : celles d'avant sont à minuit UTC pile
const jourEcrit = (date) => (date.toISOString().slice(11, 19) === "00:00:00" ? date.toISOString().slice(0, 10) : dateQuebecStr(date));

// Une écriture à corriger ou à copier (page « Écriture »), ou null. corriger :
// seulement une faite à la main, pas encore reliée au relevé de banque
export async function lireModele(id, corriger) {
  const e = await prisma.ecritureComptable.findUnique({ where: { id }, include: { lignes: LIGNES } });
  if (!e || (corriger && (e.source !== "MANUEL" || e.lignes.some((l) => l.rapproche || l.transactionBancaireId)))) return null;
  return { id: e.id, numero: e.numero, date: jourEcrit(e.date), reference: e.reference || "", description: e.description, lignes: e.lignes.map((l) => ({ compteNumero: l.compte.numero, debit: l.debit ? String(r2(l.debit)) : "", credit: l.credit ? String(r2(l.credit)) : "" })) };
}

// Une écriture faite à la main : { erreur } ou { ecriture: { date, reference,
// description, lignes: [{ compteNumero, debit, credit, description }] } }
export function lireEcritureManuelle({ date, reference, description, lignes } = {}) {
  if (!date || Number.isNaN(lireJour(date).getTime())) return { erreur: "Date requise." };
  if (!description || !String(description).trim()) return { erreur: "Description requise." };
  if (!Array.isArray(lignes) || lignes.length < 2) return { erreur: "Au moins deux lignes sont requises (un débit et un crédit)." };
  const valides = [];
  for (const l of lignes) {
    const debit = Number(l.debit) || 0, credit = Number(l.credit) || 0;
    if (!l.compteNumero) return { erreur: "Chaque ligne doit avoir un compte." };
    if (debit > 0 && credit > 0) return { erreur: "Une ligne ne peut pas avoir un débit ET un crédit." };
    if (debit <= 0 && credit <= 0) return { erreur: "Chaque ligne doit avoir un débit ou un crédit supérieur à 0." };
    valides.push({ compteNumero: String(l.compteNumero), debit, credit, description: l.description || null });
  }
  const totalDebit = valides.reduce((s, l) => s + l.debit, 0), totalCredit = valides.reduce((s, l) => s + l.credit, 0);
  if (Math.abs(totalDebit - totalCredit) > 0.02) return { erreur: `Écriture déséquilibrée : débit ${argent(totalDebit)} ≠ crédit ${argent(totalCredit)}.` };
  return { ecriture: { date: lireJour(date), reference: String(reference || "").trim() || null, description: String(description).trim(), lignes: valides } };
}
