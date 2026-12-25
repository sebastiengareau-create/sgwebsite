import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assurerPlanComptable, assurerCategoriesDepense, assurerCategorieInventairePieces, CODE_CATEGORIE_INVENTAIRE } from "@/lib/comptabilite";
import { assurerComptesTresorerie, obtenirComptesTresoreriePourSelection } from "@/lib/tresorerie";
import { lectureFactureConfiguree } from "@/lib/lectureFacture";
import { lireTaux } from "@/lib/parametres";
import { cleMoisQuebec } from "@/lib/regroupementDates";
import { apercuDepense, depensesAPayer, depensesPayeesDuMois, moisDePaiement } from "@/lib/tableauDepenses";
import EnTete from "../../../components/EnTete";
import ComptesAPayerClient from "./ComptesAPayerClient";

const VUES = { payees: "PAYEES", toutes: "LISTE" };
const TRANCHES = { retard: "RETARD", semaine: "SEMAINE", mois: "MOIS", "plus-tard": "PLUS_TARD" };

// Comptes à payer : le tableau des factures impayées par échéance, à côté de
// l'aperçu de celle choisie, et les payées, classées par mois. ?voir=<id> :
// celle à montrer ; ?fournisseur=<id> : les siennes seulement ;
// ?vue=payees|toutes ; ?tranche=retard|semaine|mois|plus-tard : la liste,
// filtrée (« factures échues ») ; ?nouvelle=1 : le formulaire ouvert, pour ce
// fournisseur (depuis les Fournisseurs)
export default async function ComptesAPayer(props) {
  const { voir, fournisseur, vue, tranche, nouvelle } = (await props.searchParams) || {};
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "fournisseurs"))) redirect("/gerant");

  await assurerPlanComptable();
  await assurerCategoriesDepense();
  await assurerCategorieInventairePieces();
  await assurerComptesTresorerie();

  const moisCourant = cleMoisQuebec(new Date());
  const [cartes, payees, moisPayes, demandee, fournisseurs, categoriesBrutes, comptesDepense, taux, comptesTresorerie, pieces] = await Promise.all([
    depensesAPayer(), depensesPayeesDuMois(moisCourant), moisDePaiement(), typeof voir === "string" ? apercuDepense(voir) : null,
    prisma.fournisseur.findMany({ where: { actif: true }, select: { id: true, nom: true }, orderBy: { nom: "asc" } }),
    // Classés par numéro de poste (compte), puis par nom
    prisma.categorieDepense.findMany({ where: { actif: true }, orderBy: [{ compteDepenseNumero: "asc" }, { nom: "asc" }] }),
    prisma.compte.findMany({ where: { type: "DEPENSE", actif: true }, orderBy: { numero: "asc" } }),
    lireTaux(), obtenirComptesTresoreriePourSelection(),
    prisma.piece.findMany({ where: { actif: true, estKit: false }, select: { id: true, nom: true, numero: true, qte: true }, orderBy: { nom: "asc" } }),
  ]);
  const qui = typeof fournisseur === "string" && fournisseur ? fournisseur : null;
  const premiere = (qui && cartes.find((d) => d.fournisseurId === qui)) || cartes[0] || payees[0];
  // Le poste « Réception d'inventaire » est assigné automatiquement quand une
  // ligne est liée à une pièce — jamais choisi à la main dans la liste
  const categorieInventaire = categoriesBrutes.find((c) => c.code === CODE_CATEGORIE_INVENTAIRE);

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <ComptesAPayerClient
        key={`${demandee?.id || ""}-${qui || ""}-${vue || ""}-${tranche || ""}`} cartes={cartes} payees={payees} moisPayes={moisPayes} moisCourant={moisCourant}
        apercuInitial={demandee || (premiere ? await apercuDepense(premiere.id) : null)} demandee={!!demandee} fournisseurInitial={qui} nouvelleInitiale={nouvelle === "1"}
        vueInitiale={TRANCHES[tranche] ? "LISTE" : VUES[vue] || "TABLEAU"} trancheInitiale={TRANCHES[tranche] || ""}
        fournisseurs={fournisseurs} categories={categoriesBrutes.filter((c) => c !== categorieInventaire)} comptesDepense={comptesDepense} pieces={pieces} categorieInventaireId={categorieInventaire?.id}
        tpsTaux={taux.tps} tvqTaux={taux.tvq} comptesTresorerie={comptesTresorerie} lectureFacture={lectureFactureConfiguree()} heure={new Date().toISOString()}
      />
    </div>
  );
}
