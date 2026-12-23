import LogoClient from "./LogoClient";
import { obtenirInfosEntreprise } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import { lireParametres } from "@/lib/parametres";
import { obtenirSession, obtenirFicheSession, aAccesSection, estGerantOuDev, nomAffichageRole, CLES_MODULES } from "@/lib/auth";
import MenuHamburger from "./MenuHamburger";
import { versionEnLigne } from "@/lib/version";
import BarreLaterale from "./BarreLaterale";
import MinuteurInactivite from "./MinuteurInactivite";
import Cloche from "./Cloche";
import AssistantSG from "./AssistantSG";
import { STATUTS_ACTIFS } from "@/lib/statutsEnvoi";
import { destinatairesPermis } from "@/lib/documentsServeur";
import TitreEntete from "./TitreEntete";
import RechercheRapide from "./RechercheRapide";
import { momentQuebec } from "@/lib/immobilierVisuel";
import { accesTextos } from "@/lib/textosAuto";
import { SECTIONS_EMPRUNTABLES, moduleActif } from "@/lib/sectionsMenu";

// Date du jour au Québec, pour la carte de l'entreprise du menu : « sam. 28 novembre »
const dateDuJour = () => new Intl.DateTimeFormat("fr-CA", { weekday: "short", day: "numeric", month: "long", timeZone: "America/Toronto" }).format(new Date());

export default async function EnTete({ nom, role }) {
  const session = await obtenirSession();

  // Réglages déjà lus d'avance avec la session (lib/auth.js) : en mémoire
  const [dictModules, labelRole, { nomEntreprise }, fiche] = await Promise.all([
    lireParametres(CLES_MODULES),
    nomAffichageRole(role),
    obtenirInfosEntreprise(),
    obtenirFicheSession(session),
  ]);

  const estSuperAdmin = role === "DEVELOPPEUR" || !!fiche?.estSuperAdmin;
  const mesTachesOffertes = session?.id && session.role !== "DEVELOPPEUR" && dictModules.module_jobs_deplacement === "actif";
  // Notifications (cloche 🔔) : tout employé, si le module est actif — le
  // développeur n'a pas de fiche employé, donc rien à recevoir
  const notificationsActives = dictModules.module_notifications !== "inactif";
  const estEmploye = notificationsActives && session?.id && session.role !== "DEVELOPPEUR";
  const sectionsOffertes = SECTIONS_EMPRUNTABLES.filter((section) => moduleActif(section, dictModules));

  // Le reste en parallèle : compteurs, accès à chaque section du menu
  const textosOfferts = dictModules.module_textos === "actif";
  const [nbMesTaches, nbNonLues, accesSections, documentsPermis, accesNotifications, nbTextos, textosPermis] = await Promise.all([
    mesTachesOffertes ? prisma.envoiBon.count({ where: { employeId: session.id, statut: { in: STATUTS_ACTIFS } } }) : 0,
    estEmploye ? prisma.notification.count({ where: { employeId: session.id, lue: false } }) : 0,
    // Sections empruntables — vérifiées une par une via le même système que
    // les pages elles-mêmes utilisent, pour que le menu corresponde toujours
    // exactement à ce que la personne peut vraiment ouvrir
    Promise.all(sectionsOffertes.map((section) => aAccesSection(session, section.cle))),
    // Documents (lettres aux employés ou aux clients) : section Documents,
    // avec Employés ou Clients — voir lib/documentsServeur.js
    destinatairesPermis(session),
    notificationsActives ? aAccesSection(session, "notifications") : false,
    // Réponses de clients pas encore lues (module Textos automatiques)
    textosOfferts ? prisma.texto.count({ where: { direction: "ENTRANT", lu: false } }) : 0,
    // Page Textos : section Clients du garage, ou les Abonnements (accesTextos)
    textosOfferts ? accesTextos(session) : false,
  ]);

  const liens = [];

  // Bons envoyés à cet employé (section « Jobs en déplacement ») — lien
  // offert à tous quand le module est actif, peu importe les sections :
  // c'est là aussi qu'on active les notifications, avant le premier envoi
  if (mesTachesOffertes) liens.push({ href: "/mes-taches", label: "Mes tâches", icone: "presse", groupe: "Accueil", accent: nbMesTaches > 0, badge: nbMesTaches });

  sectionsOffertes.forEach((section, i) => {
    if (accesSections[i]) liens.push({ href: section.href, label: section.label, icone: section.icone, groupe: section.groupe });
  });

  // Textos (module Textos automatiques) : juste après les Clients du garage,
  // sinon après les Abonnements (installation sans garage, comme kontrolshop)
  if (textosPermis) {
    const apres = ["/secretaire/clients", "/abonnements"].map((href) => liens.findIndex((l) => l.href === href)).find((i) => i >= 0);
    liens.splice(apres >= 0 ? apres + 1 : liens.length, 0, { href: "/textos", label: "Textos", icone: "bulle", groupe: "Opérations", badge: nbTextos, accent: nbTextos > 0 });
  }

  if (documentsPermis.length > 0) liens.push({ href: "/gerant/documents", label: "Documents", icone: "document", groupe: "Finances" });

  if (estEmploye || accesNotifications) liens.push({ href: "/notifications", label: "Notifications", icone: "cloche", groupe: "Accueil", badge: nbNonLues });

  if (estSuperAdmin) liens.push({ href: "/gerant/administrateur", label: "Administrateur", icone: "bouclier", groupe: "Configuration", accent: true, couleur: "#d97706" });

  // Couleurs de la déclinaison : --marque et --marque-degrade (app/layout.js)
  const date = dateDuJour();
  const { moment } = momentQuebec();

  return (
    <div className="entete-app">
      <MinuteurInactivite />
      <BarreLaterale liens={liens} nomEntreprise={nomEntreprise} version={versionEnLigne()} nom={nom} role={labelRole} date={date} moment={moment} />
      <div className="entete-barre" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "12px 16px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
          <div className="cacher-sur-bureau">
            <MenuHamburger liens={liens} version={versionEnLigne()} nomEntreprise={nomEntreprise} nom={nom} role={labelRole} date={date} moment={moment} />
          </div>
          <span className="cacher-sur-bureau" style={{ flexShrink: 0 }}><LogoClient alt={nomEntreprise} width={56} height={38} /></span>
          <TitreEntete liens={liens} nom={nom} role={labelRole} />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <RechercheRapide liens={liens} gerant={estGerantOuDev(session)} personne={session?.id || ""} />
          <AssistantSG />
          {estEmploye && <Cloche nonLuesInitial={nbNonLues} />}
        </div>
      </div>
    </div>
  );
}
