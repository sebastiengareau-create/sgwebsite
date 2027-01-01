import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection, estNiveauMaxOuDev, nomAffichageRole, ROLES_VALIDES } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { clePubliqueVapid, tousLesRolesParType, notificationsActives } from "@/lib/notifications";
import { lireParametres } from "@/lib/parametres";
import { sectionRetiree } from "@/lib/client";
import { modulesDesTypes, typesOfferts } from "@/lib/typesNotifications";
import EnTete from "../components/EnTete";
import NotificationsClient from "./NotificationsClient";

const MAX_AVIS = 200;

// Notifications : les avis de l'employé connecté et l'activation sur son
// téléphone. Avec la section « Notifications » (Paramètres → Rôles et accès,
// gérant par défaut) : l'envoi d'un message et les notifications cédulées (voir
// lib/notificationsCedulees.js). Niveau 4 seulement : qui reçoit quoi, et ses
// propres préférences (voir lib/typesNotifications.js). ?voir=<id> : l'avis à
// montrer d'abord
export default async function Notifications({ searchParams }) {
  const session = await obtenirSession();
  if (!session) redirect("/login");
  if (!(await notificationsActives())) redirect("/");
  const { voir } = await searchParams;
  const estEmploye = session.role !== "DEVELOPPEUR";
  const peutEnvoyer = await aAccesSection(session, "notifications");
  const peutRegler = estNiveauMaxOuDev(session);

  // Types d'avis qui ont un sens ici : l'Immobilier ne voit pas ceux des
  // bons, soumissions et pièces du garage (offertSi, lib/typesNotifications.js)
  const modules = await lireParametres(modulesDesTypes());
  const types = typesOfferts({ sectionPresente: (cle) => !sectionRetiree(cle), modules });

  const [avis, nonLues, moi, clePublique] = estEmploye
    ? await Promise.all([
      prisma.notification.findMany({ where: { employeId: session.id }, orderBy: { creeLe: "desc" }, take: MAX_AVIS, select: { id: true, type: true, titre: true, corps: true, url: true, lue: true, creeLe: true } }),
      prisma.notification.count({ where: { employeId: session.id, lue: false } }),
      prisma.user.findUnique({ where: { id: session.id }, select: { notificationsCoupees: true, abonnementsPush: { select: { id: true, appareil: true, creeLe: true }, orderBy: { creeLe: "asc" } } } }),
      clePubliqueVapid(),
    ])
    : [[], 0, null, null];

  let gestion = null;
  if (peutEnvoyer || peutRegler) {
    const [rolesParType, employes, roles, cedulees] = await Promise.all([
      tousLesRolesParType(),
      prisma.user.findMany({
        where: { actif: true },
        select: { id: true, nom: true, role: true, photo: { select: { ajouteLe: true } }, abonnementsPush: { select: { id: true, appareil: true, creeLe: true }, orderBy: { creeLe: "asc" } } },
        orderBy: { nom: "asc" },
      }),
      Promise.all(ROLES_VALIDES.map(async (r) => ({ cle: r, nom: await nomAffichageRole(r) }))),
      peutEnvoyer ? prisma.notificationCedulee.findMany({ orderBy: [{ heure: "asc" }, { creeLe: "asc" }] }) : [],
    ]);
    const equipe = employes.map(({ abonnementsPush, photo, ...e }) => ({ ...e, photoLe: photo?.ajouteLe.toISOString() || null, appareils: abonnementsPush }));
    gestion = { rolesParType, equipe, roles, cedulees, peutEnvoyer, peutRegler };
  }

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <NotificationsClient
        moi={estEmploye ? { id: session.id, role: session.role, appareils: moi?.abonnementsPush || [], coupees: moi?.notificationsCoupees || [] } : null}
        avis={avis} nonLues={nonLues} complet={avis.length < MAX_AVIS} voir={typeof voir === "string" ? voir : null}
        clePublique={clePublique} gestion={gestion} types={types} heure={new Date().toISOString()}
      />
    </div>
  );
}
