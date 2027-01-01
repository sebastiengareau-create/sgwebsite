import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { pageAccueil } from "@/lib/accueil";
import { prisma } from "@/lib/prisma";
import { STATUTS_ACTIFS } from "@/lib/statutsEnvoi";
import { peutGererJobsDeplacement } from "@/lib/envois";
import EnTete from "../../components/EnTete";
import DeplacementsClient from "./DeplacementsClient";
import { TACHES_SEULEMENT } from "@/lib/piecesSoumission";
import { ORDRE_TACHES } from "@/lib/ordreTaches";

export default async function JobsEnDeplacement(props) {
  const searchParams = await props.searchParams;
  const session = await obtenirSession();
  if (!session) redirect("/login");
  // Section « Jobs en déplacement » : module actif (Administrateur → Modules)
  // et section accordée au rôle (Paramètres → Rôles et accès)
  if (!(await peutGererJobsDeplacement(session))) redirect(await pageAccueil(session));

  const [bons, employes, envois] = await Promise.all([
    prisma.bonTravail.findMany({
      where: { statut: { not: "TERMINE" } },
      select: {
        id: true, numero: true, datePrevue: true,
        client: { select: { nom: true, adresse: true, ville: true } },
        vehicule: { select: { annee: true, marque: true, modele: true } },
        problemes: { where: TACHES_SEULEMENT, orderBy: ORDRE_TACHES, select: { description: true } },
      },
      orderBy: { creeLe: "desc" },
    }),
    prisma.user.findMany({
      where: { actif: true },
      select: { id: true, nom: true, telephone: true, assignation: true, _count: { select: { abonnementsPush: true } } },
      orderBy: { nom: "asc" },
    }),
    // Envois en cours, et ceux fermés dans les 7 derniers jours
    prisma.envoiBon.findMany({
      where: {
        OR: [
          { statut: { in: STATUTS_ACTIFS } },
          { termineLe: { gte: new Date(Date.now() - 7 * 86400000) } },
        ],
      },
      include: {
        employe: { select: { id: true, nom: true, telephone: true } },
        bon: {
          select: {
            id: true, numero: true, datePrevue: true,
            client: { select: { nom: true, telephone: true, adresse: true, ville: true, codePostal: true } },
            vehicule: { select: { annee: true, marque: true, modele: true, plaque: true } },
            problemes: { where: TACHES_SEULEMENT, orderBy: ORDRE_TACHES, select: { description: true } },
          },
        },
      },
      orderBy: { envoyeLe: "desc" },
      take: 200,
    }),
  ]);

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <DeplacementsClient
        bons={bons} envois={envois} bonInitial={typeof searchParams?.bon === "string" ? searchParams.bon : ""} heure={new Date().toISOString()}
        employes={employes.map(({ _count, ...e }) => ({ ...e, joignable: _count.abonnementsPush > 0 }))} ouvreBons={await aAccesSection(session, "operations")}
      />
    </div>
  );
}
