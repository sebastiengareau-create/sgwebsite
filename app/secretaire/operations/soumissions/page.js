import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { obtenirInfosEntreprise } from "@/lib/config";
import EnTete from "../../../components/EnTete";
import OperationsTabs from "../../../components/OperationsTabs";
import FacturationPeriodes from "../../../components/FacturationPeriodes";
import SoumissionsListe from "./SoumissionsListe";
import { momentQuebec } from "@/lib/immobilierVisuel";
import { reparerEcrituresFacturesSoumissions } from "@/lib/soumissions";
import { assurerComptesTresorerie, obtenirComptesTresoreriePourSelection } from "@/lib/tresorerie";

// Accueil des Soumissions : en-tête illustré (le bureau des estimés), choix
// En attente / Acceptées / Toutes (?vue=attente|acceptees|toutes) et liste
export default async function ListeSoumissions(props) {
  const searchParams = await props.searchParams;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "operations"))) redirect("/login");
  await reparerEcrituresFacturesSoumissions(session.nom);
  const [soumissions, parametres] = await Promise.all([
    prisma.soumission.findMany({
      include: {
        taches: { include: { pieces: true } },
        client: { select: { courriel: true, telephone: true } }, // envoi par courriel ou texto
        // Dépôts reçus (lib/depots.js)
        depots: {
          include: { compteTresorerie: { select: { nom: true } }, paiementFacture: { select: { montant: true } }, creditClient: { select: { montant: true } } },
          orderBy: { datePaiement: "asc" },
        },
      },
      orderBy: { creeLe: "desc" },
    }),
    prisma.parametre.findMany(),
  ]);
  const dict = Object.fromEntries(parametres.map((p) => [p.cle, p.valeur]));
  // Soumissions facturées : la facture est-elle encore en vigueur ? Annulée
  // (ou supprimée), la soumission peut revenir en attente.
  const bonIdsFactures = soumissions.filter((s) => s.statut === "FACTUREE" && s.bonId).map((s) => s.bonId);
  const facturesEnVigueur = new Set((await prisma.facture.findMany({
    where: { bonId: { in: bonIdsFactures }, statut: { not: "ANNULEE" } },
    select: { bonId: true },
  })).map((f) => f.bonId));
  const soumissionsAvecFacture = soumissions.map((s) => ({ ...s, factureEnVigueur: s.statut === "FACTUREE" && facturesEnVigueur.has(s.bonId) }));
  const { nomEntreprise } = await obtenirInfosEntreprise();
  await assurerComptesTresorerie();
  const comptesTresorerie = await obtenirComptesTresoreriePourSelection();
  const tauxHoraireClient = Number(dict.taux_horaire_client || 195);
  const tpsTaux = Number(dict.tps_taux || 5);
  const tvqTaux = Number(dict.tvq_taux || 9.975);

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <SoumissionsListe
        soumissions={soumissionsAvecFacture} comptesTresorerie={comptesTresorerie} tauxHoraireClient={tauxHoraireClient} tpsTaux={tpsTaux} tvqTaux={tvqTaux} nomEntreprise={nomEntreprise}
        // En-tête illustré : ciel du moment au Québec, salutation par le prénom
        visuel={{ ...momentQuebec(), prenom: (session.nom || "").trim().split(/\s+/)[0] || "" }}
        vueInitiale={searchParams?.vue || "attente"}
        entre={<><OperationsTabs bandeau={false} /><FacturationPeriodes /></>}
      />
    </div>
  );
}
