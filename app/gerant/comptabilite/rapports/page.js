import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import EnTete from "../../../components/EnTete";
import { Rang } from "../../../components/CadrePage";
import { Section } from "../../../components/PiecesPage";
import PageCompta from "../PageCompta";
import ExportJournal from "./ExportJournal";

const C = "/gerant/comptabilite", R = `${C}/rapports`, VERT = "#2f8f4f", BLEU = "#2563a8", AMBRE = "#b7791f";
const IMPRIMABLES = [
  [`${R}/etat-resultats`, "graphique", VERT, "État des résultats", "Revenus, dépenses et bénéfice d'une période"],
  [`${R}/bilan`, "balance", VERT, "Bilan", "Ce que tu as, ce que tu dois"],
  [`${R}/balance-verification`, "liste", VERT, "Balance de vérification", "Tous les comptes, débits et crédits"],
  [`${R}/tps-tvq`, "document", BLEU, "TPS et TVQ à remettre", "Le net d'une période, pour ta déclaration"],
  [`${R}/das`, "banque", BLEU, "Retenues sur la paie à remettre", "ARC et Revenu Québec : impôts, RRQ, RQAP, assurance-emploi"],
  [`${R}/comptes-clients`, "personne", AMBRE, "Comptes à recevoir", "Qui te doit quoi, et depuis quand"],
  [`${R}/comptes-fournisseurs`, "camion", AMBRE, "Comptes à payer", "À qui tu dois quoi, et depuis quand"],
];
const AUTRES = [
  [`${C}/immobilisations`, "outils", "Équipements", "Valeur et amortissement"],
  [`${C}/ouverture`, "drapeau", "Soldes d'ouverture", "Les montants au départ"],
  [`${C}/procedure`, "presse", "Marche à suivre", "Les étapes de la fin de mois"],
];

export default async function RapportsComptables() {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "comptabilite"))) redirect("/gerant");
  const moduleComptabilite = await prisma.parametre.findUnique({ where: { cle: "module_comptabilite" } });
  if (moduleComptabilite?.valeur === "inactif") redirect("/gerant");

  const papiers = [IMPRIMABLES[0], IMPRIMABLES[1], IMPRIMABLES[3]].map(([href, , , nom]) => ({ id: href, href, entete: "Rapport", nom, tampon: "À imprimer", couleur: "#1f5a9c", texte: nom }));
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <PageCompta actif="rapports" bandeau={{ titre: "Rapports", phrase: "À imprimer ou à enregistrer en PDF, pour ton comptable, ta banque ou tes dossiers.", papiers }}>
        <div className="cadre-deux">
          <section className="factures-liste bons-liste" aria-label="Rapports à imprimer">{IMPRIMABLES.map(([href, icone, couleur, titre, sous]) => <Rang key={href} href={href} nouvelOnglet icone={icone} couleur={couleur} titre={titre} sous={sous} />)}</section>
          <div>
            <Section icone="grille" titre="Pour ton comptable" sous="Le journal complet dans un fichier qui s'ouvre avec Excel."><ExportJournal /></Section>
            <section className="factures-liste bons-liste" aria-label="Autres pages">{AUTRES.map(([href, icone, titre, sous]) => <Rang key={href} href={href} icone={icone} couleur={BLEU} titre={titre} sous={sous} />)}</section>
          </div>
        </div>
      </PageCompta>
    </div>
  );
}
