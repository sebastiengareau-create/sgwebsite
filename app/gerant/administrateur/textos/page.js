import { redirect } from "next/navigation";
import { obtenirSession, estAdministrateur } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sectionRetiree } from "@/lib/client";
import { dateAujourdhuiQuebec, limitesMoisQuebec } from "@/lib/temps";
import { textosActifs, lireReglagesTextos, numeroEnvoi } from "@/lib/textosAuto";
import { segmentsTexto } from "@/lib/textos";
import { immobilierActif } from "@/lib/immobilier";
import { coproprieteActive } from "@/lib/copropriete";
import { abonnementsActif } from "@/lib/abonnements";
import EnTete from "../../../components/EnTete";
import ModuleInactif from "../ModuleInactif";
import TextosSection from "./TextosSection";

// Administrateur → Textos (Twilio) : réglages, compte du mois et derniers
// textos — développeur et super-administrateur seulement
export default async function ReglagesTextos() {
  const session = await obtenirSession();
  if (!session) redirect("/login");
  if (!(await estAdministrateur(session))) redirect("/gerant");

  if (!(await textosActifs())) return <ModuleInactif session={session} titre="Textos" adresse="/gerant/administrateur/textos" phrase="Le module est inactif. Active-le dans Modules ; il exige les clés de Twilio dans Railway." />;

  const [annee, mois] = dateAujourdhuiQuebec().split("-").map(Number);
  const { debut, fin } = limitesMoisQuebec(annee, mois);
  const [recents, duMois, nbRefus, reglages, immobilier, copropriete, abonnements] = await Promise.all([
    prisma.texto.findMany({ orderBy: { creeLe: "desc" }, take: 30 }),
    prisma.texto.findMany({ where: { creeLe: { gte: debut, lte: fin } }, select: { direction: true, statut: true, corps: true } }),
    prisma.refusTextos.count(),
    lireReglagesTextos(),
    immobilierActif(),
    coproprieteActive(),
    abonnementsActif(),
  ]);
  const clients = await prisma.client.findMany({ where: { id: { in: [...new Set(recents.map((t) => t.clientId).filter(Boolean))] } }, select: { id: true, nom: true } });
  const factures = duMois.filter((t) => t.statut !== "ECHEC");

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <TextosSection
        numeroEnvoi={numeroEnvoi()}
        adresseEntrant={`${(process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "")}/api/twilio/entrant`}
        reglagesInit={reglages}
        journal={recents.map((t) => ({ ...t, clientNom: clients.find((c) => c.id === t.clientId)?.nom || null }))}
        mois={{
          envoyes: factures.filter((t) => t.direction === "SORTANT").length,
          recus: duMois.filter((t) => t.direction === "ENTRANT").length,
          echecs: duMois.filter((t) => t.statut === "ECHEC").length,
          segments: factures.reduce((n, t) => n + segmentsTexto(t.corps), 0),
        }}
        nbRefus={nbRefus}
        atelier={!sectionRetiree("operations")}
        memos={immobilier || copropriete}
        abonnements={abonnements}
        conversations={!sectionRetiree("clients") || abonnements}
      />
    </div>
  );
}
