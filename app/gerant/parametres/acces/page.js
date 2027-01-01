import { redirect } from "next/navigation";
import { obtenirSession, peutGererRoles, estNiveauMaxOuDev, niveauRole, DEFAUTS_INITIAUX_ROLE, ROLES_VALIDES, nomAffichageRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { liensReglages } from "@/lib/menuReglages";
import EnTete from "../../../components/EnTete";
import AccesEmployesClient from "./AccesEmployesClient";
import { TOUTES_LES_SECTIONS } from "./sections";
import { sectionsOffertes } from "@/lib/sectionsOffertes";

// NIVEAU4 (accès total, non configurable — voir AccesEmployesClient) n'a pas
// de défauts de sections à charger, contrairement aux autres rôles.
const ROLES_CONFIGURABLES = ["GERANT", "SECRETAIRE", "MECANICIEN"];

export default async function AccesEmployes() {
  const session = await obtenirSession();
  if (!session) redirect("/login");

  // Développeur, niveau 4 ou super-administrateur
  if (!(await peutGererRoles(session))) redirect("/gerant");

  const [employes, parametres, nomsRoles, offertes, liens] = await Promise.all([
    prisma.user.findMany({ where: { role: { in: ROLES_VALIDES } }, select: { id: true, nom: true, role: true }, orderBy: { nom: "asc" } }),
    prisma.parametre.findMany({
      where: { cle: { in: ROLES_CONFIGURABLES.map((r) => `role_defaut_${r}`) } },
    }),
    Promise.all(ROLES_VALIDES.map(async (r) => [r, await nomAffichageRole(r)])).then(Object.fromEntries),
    // Seulement les sections de cette version : ni retirées du profil, ni
    // d'un module inactif (lib/sectionsOffertes.js)
    sectionsOffertes(TOUTES_LES_SECTIONS.map((s) => s.cle)),
    liensReglages(session),
  ]);

  const dict = Object.fromEntries(parametres.map((p) => [p.cle, p.valeur]));

  const defautsRoles = Object.fromEntries(ROLES_CONFIGURABLES.map((r) => [
    r,
    dict[`role_defaut_${r}`] !== undefined
      ? dict[`role_defaut_${r}`].split(",").map((s) => s.trim()).filter(Boolean)
      : (DEFAUTS_INITIAUX_ROLE[r] || []),
  ]));

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <AccesEmployesClient niveauMax={estNiveauMaxOuDev(session) ? 99 : niveauRole(session.role)} sectionsOffertes={offertes} employes={employes} defautsRolesInit={defautsRoles} nomsRolesInit={nomsRoles} liens={liens} />
    </div>
  );
}
