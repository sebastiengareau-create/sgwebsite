import { redirect } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { textosActifs, listerConversations, nbTextosNonLus, numeroRefuse, clientParNumero, accesTextos } from "@/lib/textosAuto";
import { pageAccueil } from "@/lib/accueil";
import { numeroE164 } from "@/lib/textos";
import { semaineTextos } from "@/lib/textosVisuel";
import EnTete from "../components/EnTete";
import BandeauPhoto from "../components/BandeauPhoto";
import TextosClient from "./TextosClient";

export const metadata = { title: "Textos" };

// Textos (module Textos automatiques, lib/textosAuto.js) : les conversations
// avec les clients, du numéro de l'atelier — réponses reçues, textos
// automatiques et envoyés depuis l'appli. Accès : section Clients, ou les
// Abonnements (accesTextos) — le dossier du client s'ouvre alors dans les
// Abonnements, et les textos de facture mènent à leur facture.
export default async function PageTextos(props) {
  const session = await obtenirSession();
  if (!session) redirect("/login");
  if (!(await accesTextos(session))) redirect(await pageAccueil(session));
  const { numero: numeroParam, q } = await props.searchParams;

  if (!(await textosActifs())) {
    return (
      <div>
        <EnTete nom={session.nom} role={session.role} />
        <div className="conteneur-page-large" style={{ margin: "0 auto", padding: "12px 16px 40px" }}>
          <BandeauPhoto decor="textos" titre="Textos" phrase="Les textos automatiques ne sont pas actifs. Ils s'activent dans Administrateur, Modules, avec un compte Twilio.">
            <div className="rangee"><Link className="bouton-bandeau second" href={await pageAccueil(session)}>Retour</Link></div>
          </BandeauPhoto>
        </div>
      </div>
    );
  }

  const recherche = typeof q === "string" ? q.slice(0, 80) : "";
  const numero = typeof numeroParam === "string" ? numeroE164(numeroParam) : null;
  const maintenant = new Date();
  const [conversations, nonLus, semaine, clients] = await Promise.all([
    listerConversations({ recherche, limite: 200 }), nbTextosNonLus(),
    prisma.texto.findMany({ where: { creeLe: { gte: new Date(maintenant - 8 * 86400000) } }, select: { direction: true, creeLe: true, employeNom: true } }),
    aAccesSection(session, "clients"),
  ]);

  let fil = null;
  if (numero) {
    const [derniers, refuse] = await Promise.all([
      prisma.texto.findMany({ where: { telephone: numero }, orderBy: { creeLe: "desc" }, take: 200 }),
      numeroRefuse(numero),
    ]);
    const textos = derniers.reverse();
    const clientId = [...textos].reverse().find((t) => t.clientId)?.clientId;
    const client = clientId
      ? await prisma.client.findUnique({ where: { id: clientId }, select: { id: true, nom: true } })
      : await clientParNumero(numero);
    const bonIds = [...new Set(textos.map((t) => t.bonId).filter(Boolean))];
    const bons = bonIds.length ? await prisma.bonTravail.findMany({ where: { id: { in: bonIds } }, select: { id: true, numero: true } }) : [];
    const factureIds = [...new Set(textos.map((t) => t.factureAboId).filter(Boolean))];
    const factures = factureIds.length ? await prisma.factureAbonnement.findMany({ where: { id: { in: factureIds } }, select: { id: true, numero: true } }) : [];
    // Dossier du client : celui du garage, sinon celui des Abonnements
    const dossierClient = client && (clients ? `/secretaire/clients/${client.id}` : `/abonnements/clients/${client.id}`);
    fil = {
      numero, refuse,
      client: client ? { id: client.id, nom: client.nom, dossier: dossierClient } : null,
      bons: Object.fromEntries(bons.map((b) => [b.id, b.numero])),
      factures: Object.fromEntries(factures.map((x) => [x.id, x.numero])),
      textos: textos.map((t) => ({
        id: t.id, direction: t.direction, corps: t.corps, type: t.type, statut: t.statut, erreur: t.erreur,
        employeNom: t.employeNom, bonId: t.bonId, factureAboId: t.factureAboId, lu: t.lu, creeLe: t.creeLe.toISOString(),
      })),
    };
  }

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <TextosClient
        conversations={conversations.map((c) => ({ ...c, dernier: { ...c.dernier, creeLe: new Date(c.dernier.creeLe).toISOString() } }))}
        fil={fil} recherche={recherche} nonLus={nonLus} semaine={semaineTextos(semaine, maintenant)} dossiers={clients ? "/secretaire/clients" : "/abonnements/clients"} heure={maintenant.toISOString()}
      />
    </div>
  );
}
