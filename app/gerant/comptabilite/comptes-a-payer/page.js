import { redirect } from "next/navigation";
import { obtenirSession, estGerantOuDev, aAccesSection } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assurerPlanComptable, assurerCategoriesDepense, assurerCategorieInventairePieces, CODE_CATEGORIE_INVENTAIRE } from "@/lib/comptabilite";
import { assurerComptesTresorerie, obtenirComptesTresoreriePourSelection } from "@/lib/tresorerie";
import EnTete from "../../../components/EnTete";
import ComptesAPayerClient from "./ComptesAPayerClient";
import { lectureFactureConfiguree } from "@/lib/lectureFacture";
import { obtenirInfosEntreprise } from "@/lib/config";
import { limitesMoisQuebec } from "@/lib/temps";
import { cleMoisQuebec } from "@/lib/regroupementDates";
import { momentQuebec } from "@/lib/immobilierVisuel";

// Comptes à payer : en-tête illustré (le casier des factures à payer par
// échéance, CasierAPayer.js), choix À payer / Payées / Toutes
// (?vue=a-payer|payees|toutes, ?tranche=retard|semaine|mois|plus-tard) et
// liste

export default async function ComptesAPayer(props) {
  const searchParams = await props.searchParams;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "fournisseurs"))) redirect("/gerant");

  await assurerPlanComptable();
  await assurerCategoriesDepense();
  await assurerCategorieInventairePieces();
  await assurerComptesTresorerie();

  // Pour l'en-tête : toutes les payées (la liste n'a que les 50 dernières)
  // et celles payées ce mois-ci
  const [an, mois] = cleMoisQuebec(new Date()).split("-").map(Number);
  const { debut, fin } = limitesMoisQuebec(an, mois);
  const [fournisseurs, categoriesBrutes, comptesDepense, depenses, parametres, comptesTresorerie, pieces, payees, payeMois, entreprise] = await Promise.all([
    prisma.fournisseur.findMany({ where: { actif: true }, orderBy: { nom: "asc" } }),
    // Classés par numéro de poste (compte), puis par nom
    prisma.categorieDepense.findMany({ where: { actif: true }, orderBy: [{ compteDepenseNumero: "asc" }, { nom: "asc" }] }),
    prisma.compte.findMany({ where: { type: "DEPENSE", actif: true }, orderBy: { numero: "asc" } }),
    // Toutes les impayées (jamais tronquées — sinon le total dû serait faux),
    // plus les 50 dernières payées pour l'historique
    Promise.all([
      prisma.depense.findMany({ where: { statut: "IMPAYEE" }, include: { fournisseur: true, lignes: { include: { categorieDepense: true } } }, orderBy: { dateFacture: "desc" } }),
      prisma.depense.findMany({ where: { statut: { not: "IMPAYEE" } }, include: { fournisseur: true, lignes: { include: { categorieDepense: true } } }, orderBy: { dateFacture: "desc" }, take: 50 }),
    ]).then(([impayees, payees]) => [...impayees, ...payees]),
    prisma.parametre.findMany({ where: { cle: { in: ["tps_taux", "tvq_taux"] } } }),
    obtenirComptesTresoreriePourSelection(),
    prisma.piece.findMany({ where: { actif: true, estKit: false }, select: { id: true, nom: true, numero: true, qte: true }, orderBy: { nom: "asc" } }),
    prisma.depense.aggregate({ where: { statut: { not: "IMPAYEE" } }, _count: true, _sum: { montant: true } }),
    prisma.depense.aggregate({ where: { statut: { not: "IMPAYEE" }, datePaiement: { gte: debut, lte: fin } }, _count: true, _sum: { montant: true } }),
    obtenirInfosEntreprise(),
  ]);
  const dict = Object.fromEntries(parametres.map((p) => [p.cle, p.valeur]));
  // Le poste "Réception d'inventaire" est assigné automatiquement quand une
  // ligne est liée à une pièce — jamais choisi manuellement dans la liste.
  const categorieInventaire = categoriesBrutes.find((c) => c.code === CODE_CATEGORIE_INVENTAIRE);
  const categories = categoriesBrutes.filter((c) => c.code !== CODE_CATEGORIE_INVENTAIRE);

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <ComptesAPayerClient
        fournisseurs={fournisseurs} categories={categories} comptesDepense={comptesDepense} depenses={depenses}
        tpsTaux={Number(dict.tps_taux || 5)} tvqTaux={Number(dict.tvq_taux || 9.975)}
        comptesTresorerie={comptesTresorerie} pieces={pieces} categorieInventaireId={categorieInventaire?.id}
        fournisseurInitial={typeof searchParams?.fournisseur === "string" ? searchParams.fournisseur : null}
        lectureFacture={lectureFactureConfiguree()}
        payees={{ n: payees._count, total: payees._sum.montant || 0 }}
        payeMois={{ n: payeMois._count, total: payeMois._sum.montant || 0 }}
        nomEntreprise={entreprise.nomEntreprise}
        // En-tête illustré : ciel du moment au Québec, salutation par le prénom
        visuel={{ ...momentQuebec(), prenom: (session.nom || "").trim().split(/\s+/)[0] || "" }}
        vueInitiale={typeof searchParams?.vue === "string" ? searchParams.vue : "a-payer"}
        trancheInitiale={typeof searchParams?.tranche === "string" ? searchParams.tranche : ""}
      />
    </div>
  );
}
