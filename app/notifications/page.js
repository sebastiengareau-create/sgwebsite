import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection, estNiveauMaxOuDev, nomAffichageRole, ROLES_VALIDES } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { clePubliqueVapid, tousLesRolesParType, notificationsActives } from "@/lib/notifications";
import { lireParametres } from "@/lib/parametres";
import { sectionRetiree } from "@/lib/client";
import { typesOfferts } from "@/lib/typesNotifications";
import EnTete from "../components/EnTete";
import NotificationsClient from "./NotificationsClient";

// Notifications : historique et activation sur le téléphone de l'employé
// connecté. Avec la section « Notifications » (Administrateur → Rôles et
// accès, gérant par défaut) : l'envoi d'un message et les notifications
// cédulées (voir lib/notificationsCedulees.js). Niveau 4 seulement :
// ses préférences et le choix de qui reçoit quoi (voir lib/typesNotifications.js)
const CLES_MODULES_NOTIFS = ["module_jobs_deplacement", "module_calendrier", "module_inspection", "module_paiement_en_ligne", "module_textos", "module_comptabilite", "module_copropriete", "module_immobilier", "module_abonnements"];

export default async function Notifications() {
  const session = await obtenirSession();
  if (!session) redirect("/login");
  if (!(await notificationsActives())) redirect("/");
  const estEmploye = session.role !== "DEVELOPPEUR";
  const peutEnvoyer = await aAccesSection(session, "notifications");
  const peutRegler = estNiveauMaxOuDev(session);

  // Types d'avis qui ont un sens ici : l'Immobilier ne voit pas ceux des
  // bons, soumissions et pièces du garage (offertSi, lib/typesNotifications.js)
  const modules = await lireParametres(CLES_MODULES_NOTIFS);
  const types = typesOfferts({ sectionPresente: (cle) => !sectionRetiree(cle), modules });

  const [notifications, moi] = estEmploye
    ? await Promise.all([
      prisma.notification.findMany({ where: { employeId: session.id }, orderBy: { creeLe: "desc" }, take: 100 }),
      prisma.user.findUnique({ where: { id: session.id }, select: { notificationsCoupees: true } }),
    ])
    : [[], null];

  let gestion = null;
  if (peutEnvoyer || peutRegler) {
    const [rolesParType, employes, nomsRoles, cedulees] = await Promise.all([
      tousLesRolesParType(),
      prisma.user.findMany({
        where: { actif: true },
        select: { id: true, nom: true, role: true, abonnementsPush: { select: { id: true, appareil: true, creeLe: true }, orderBy: { creeLe: "asc" } } },
        orderBy: { nom: "asc" },
      }),
      Promise.all(ROLES_VALIDES.map(async (r) => ({ cle: r, nom: await nomAffichageRole(r) }))),
      peutEnvoyer ? prisma.notificationCedulee.findMany({ orderBy: [{ heure: "asc" }, { creeLe: "asc" }] }) : [],
    ]);
    // Appareils abonnés de chaque employé : section « Qui a activé les
    // notifications » — gardés à part pour ne pas les envoyer ailleurs
    const abonnes = employes.map(({ abonnementsPush, ...e }) => ({ ...e, appareils: abonnementsPush }));
    const equipe = employes.map(({ abonnementsPush, ...e }) => e);
    gestion = { rolesParType, employes: equipe.filter((e) => e.id !== session.id), equipe, abonnes, roles: nomsRoles, cedulees, peutEnvoyer, peutRegler };
  }

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <NotificationsClient
        estEmploye={estEmploye}
        notificationsInitiales={notifications}
        coupeesInitiales={moi?.notificationsCoupees || []}
        clePublique={estEmploye ? await clePubliqueVapid() : null}
        gestion={gestion}
        types={types}
      />
    </div>
  );
}
