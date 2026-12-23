import { redirect } from "next/navigation";
import { obtenirSession } from "@/lib/auth";
import { pageAccueil } from "@/lib/accueil";
import { prisma } from "@/lib/prisma";
import { STATUTS_ACTIFS } from "@/lib/statutsEnvoi";
import { peutGererJobsDeplacement } from "@/lib/envois";
import EnTete from "../../components/EnTete";
import BandeauSection from "../../components/BandeauSection";
import { CarteChiffre } from "../../components/StyleSection";
import EnvoisClient from "./EnvoisClient";
import CarteSuivi from "./CarteSuivi";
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
        employe: { select: { nom: true } },
        bon: { select: { id: true, numero: true, client: { select: { nom: true } } } },
      },
      orderBy: { envoyeLe: "desc" },
      take: 200,
    }),
  ]);

  const nbActifs = envois.filter((e) => STATUTS_ACTIFS.includes(e.statut)).length;
  const nbNotifs = employes.filter((e) => e._count.abonnementsPush > 0).length;

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <div className="conteneur-page-large" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        <BandeauSection icone="🚐" titre="Jobs en déplacement" sousTitre="Envoie un bon à des employés précis, avertis-les par notification et suis leurs déplacements." />
        <div className="grille-trois" style={{ marginBottom: 4 }}>
          <CarteChiffre titre="En cours" montant={String(nbActifs)} teinte="var(--accent)" couleur={nbActifs > 0 ? "var(--accent-ombre)" : "var(--text)"} note="Bons envoyés, pas encore terminés" />
          <CarteChiffre titre="Joignables par notification" montant={`${nbNotifs} / ${employes.length}`} teinte="var(--success)" note="Les autres reçoivent un courriel" />
          <CarteChiffre titre="Fermés — 7 jours" montant={String(envois.length - nbActifs)} teinte="var(--bleu)" note="Terminés ou annulés" />
        </div>
      </div>
      <EnvoisClient
        bons={bons}
        employes={employes}
        envois={envois}
        bonInitial={searchParams?.bon || ""}
      />
      <CarteSuivi employes={employes.map(({ id, nom }) => ({ id, nom }))} />
    </div>
  );
}
