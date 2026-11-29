import { redirect } from "next/navigation";
import { obtenirSession, estGerantOuDev, aAccesSection } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assurerPlanComptable } from "@/lib/comptabilite";
import { dateAujourdhuiQuebec, dateQuebecStr, limitesJourQuebec, limitesMoisQuebec } from "@/lib/temps";
import { momentQuebec } from "@/lib/immobilierVisuel";
import { douzeDerniersMois, pilesDesMois, phraseMois, aFaireCompta } from "@/lib/comptaVisuel";
import EnTete from "../../components/EnTete";
import PlanComptableClient from "./PlanComptableClient";

const NORMAL_DEBIT = ["ACTIF", "DEPENSE"]; // ces types augmentent au débit
const LABELS_TYPE = { ACTIF: "Actif", PASSIF: "Passif", CAPITAUX_PROPRES: "Capitaux propres", REVENU: "Revenus", DEPENSE: "Dépenses" };
const NOMS_MOIS_COURTS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juill.", "août", "sept.", "oct.", "nov.", "déc."];

export default async function Comptabilite() {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "comptabilite"))) redirect("/gerant");

  const moduleComptabilite = await prisma.parametre.findUnique({ where: { cle: "module_comptabilite" } });
  if (moduleComptabilite?.valeur === "inactif") redirect("/gerant");

  await assurerPlanComptable(); // crée le plan standard au besoin, sans dupliquer

  const comptes = await prisma.compte.findMany({
    where: { actif: true },
    include: { lignes: { include: { ecriture: { select: { date: true } } } } },
    orderBy: { numero: "asc" },
  });

  const comptesAvecSolde = comptes.map((c) => {
    const totalDebit = c.lignes.reduce((s, l) => s + l.debit, 0);
    const totalCredit = c.lignes.reduce((s, l) => s + l.credit, 0);
    const solde = NORMAL_DEBIT.includes(c.type) ? totalDebit - totalCredit : totalCredit - totalDebit;
    return { id: c.id, numero: c.numero, nom: c.nom, type: c.type, solde, nbEcritures: c.lignes.length, typeCharge: c.typeCharge };
  });

  // Renommer un poste (nom seulement, jamais le numéro) est réservé au
  // développeur — même règle que dans app/api/comptabilite/comptes/[id]/route.js
  let estDeveloppeur = session.role === "DEVELOPPEUR";
  if (!estDeveloppeur) {
    const moi = await prisma.user.findUnique({ where: { id: session.id }, select: { estSuperAdmin: true } });
    estDeveloppeur = moi?.estSuperAdmin || false;
  }

  const aujourdhui = dateAujourdhuiQuebec();
  const [annee, mois, jour] = aujourdhui.split("-");
  const dateLabel = `${parseInt(jour, 10)} ${NOMS_MOIS_COURTS[parseInt(mois, 10) - 1]} ${annee}`;

  // Trésorerie : solde aux livres des comptes bancaires + date de la
  // dernière conciliation — affichage seulement, aucune donnée modifiée.
  const tresorerie = await prisma.compteTresorerie.findMany({
    where: { actif: true, categorie: "BANQUE" },
    select: { compteId: true },
  });
  const idsBanque = new Set(tresorerie.map((t) => t.compteId));
  const soldeBancaire = comptesAvecSolde.filter((c) => idsBanque.has(c.id)).reduce((s, c) => s + c.solde, 0);
  const derniereConciliation = await prisma.rapprochementBancaire.findFirst({
    orderBy: { dateRapprochement: "desc" },
    select: { dateRapprochement: true },
  });
  const dateConciliation = derniereConciliation
    ? (() => {
        const [a, m, j] = dateQuebecStr(derniereConciliation.dateRapprochement).split("-");
        return `${parseInt(j, 10)} ${NOMS_MOIS_COURTS[parseInt(m, 10) - 1]} ${a}`;
      })()
    : null;

  // Revenus et dépenses par mois (heure du Québec), des lignes déjà lues :
  // les 12 derniers mois pour les piles de l'en-tête, et l'année en cours
  const an = Number(annee);
  const mo = Number(mois);
  const parMois = new Map();
  for (const c of comptes) {
    if (c.type !== "REVENU" && c.type !== "DEPENSE") continue;
    for (const l of c.lignes) {
      const cle = dateQuebecStr(l.ecriture.date).slice(0, 7);
      const m = parMois.get(cle) || { revenus: 0, depenses: 0 };
      if (c.type === "REVENU") m.revenus += l.credit - l.debit;
      else m.depenses += l.debit - l.credit;
      parMois.set(cle, m);
    }
  }
  const cleMois = (a, m) => `${a}-${String(m).padStart(2, "0")}`;
  const historique = douzeDerniersMois(an, mo).map((m) => ({ ...m, ...(parMois.get(cleMois(m.annee, m.mois)) || { revenus: 0, depenses: 0 }) }));
  const annuel = { revenus: 0, depenses: 0 };
  for (let m = 1; m <= mo; m++) {
    const v = parMois.get(cleMois(an, m));
    if (v) { annuel.revenus += v.revenus; annuel.depenses += v.depenses; }
  }
  const duMois = historique[historique.length - 1];
  const moisPasse = historique[historique.length - 2];

  // Soldes des comptes : à recevoir (clients, loyers, cotisations), à payer
  // (fournisseurs), TPS et TVQ, retenues sur la paie — mêmes comptes que les
  // Remises à payer
  const soldeDe = (numeros) => comptesAvecSolde.filter((c) => numeros.includes(c.numero)).reduce((s, c) => s + c.solde, 0);
  const aRecevoir = soldeDe(["1100", "1150", "1160"]);
  const aPayer = soldeDe(["2100"]);
  const taxes = soldeDe(["2000", "2010"]);
  const retenues = soldeDe(["2020", "2030", "2040", "2050", "2060", "2080", "2085", "2090", "2095", "2096"]);

  const { debut: debutJour } = limitesJourQuebec(aujourdhui);
  const ilYA30Jours = new Date(Date.now() - 30 * 86400000);
  const prec = moisPasse;
  const limitesPrec = limitesMoisQuebec(prec.annee, prec.mois);
  const [aExaminer, echues, enRetard, periodePrec, ecrituresPrec, accesFactures] = await Promise.all([
    prisma.transactionBancaire.count({ where: { statut: "A_EXAMINER" } }),
    prisma.depense.aggregate({ where: { statut: "IMPAYEE", dateEcheance: { lt: debutJour } }, _sum: { montant: true }, _count: true }),
    prisma.facture.aggregate({ where: { statut: "IMPAYEE", dateEmission: { lte: ilYA30Jours } }, _sum: { totalAvecTaxes: true, montantPaye: true }, _count: true }),
    prisma.periodeComptable.findUnique({ where: { annee_mois: { annee: prec.annee, mois: prec.mois } }, select: { statut: true } }),
    prisma.ecritureComptable.count({ where: { date: { gte: limitesPrec.debut, lte: limitesPrec.fin } } }),
    aAccesSection(session, "operations"),
  ]);
  const aFaire = aFaireCompta({
    aExaminer,
    comptesBanque: idsBanque.size,
    derniereConciliation: derniereConciliation?.dateRapprochement || null,
    aujourdhui: new Date(),
    depensesEchues: { nombre: echues._count, montant: echues._sum.montant || 0 },
    facturesEnRetard: { nombre: enRetard._count, montant: (enRetard._sum.totalAvecTaxes || 0) - (enRetard._sum.montantPaye || 0) },
    taxes,
    retenues,
    periodePrecedente: { mois: prec.mois, ouverte: (periodePrec?.statut || "OUVERTE") !== "FERMEE", ecritures: ecrituresPrec },
    hrefFactures: accesFactures ? "/secretaire/factures" : null,
  });

  const tableau = {
    visuel: { ...momentQuebec(), prenom: (session.nom || "").trim().split(/\s+/)[0] || "" },
    phrase: phraseMois({ mois: mo, revenus: duMois.revenus, depenses: duMois.depenses, enCours: true }),
    piles: pilesDesMois(historique),
    duMois, moisPasse, annuel, aRecevoir, aPayer, aFaire,
  };

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <PlanComptableClient
        comptes={comptesAvecSolde} labelsType={LABELS_TYPE} estDeveloppeur={estDeveloppeur} dateLabel={dateLabel}
        tresorerie={idsBanque.size > 0 ? { solde: soldeBancaire, dateConciliation } : null}
        tableau={tableau}
      />
    </div>
  );
}
