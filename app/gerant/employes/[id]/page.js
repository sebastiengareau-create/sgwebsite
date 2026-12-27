import { obtenirSession, aAccesSection, nomAffichageRole, estGerantOuDev, estNiveauMaxOuDev, niveauRole, ROLES_VALIDES } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import EnTete from "../../../components/EnTete";
import EmployeDetailClient from "./EmployeDetailClient";
import { peutGererDestinataire } from "@/lib/documentsServeur";
import { texteDerniereActivite } from "@/lib/presence";
import { voisinsFiche } from "@/lib/navigationFiches";
import { apercuEmploye, chargerEmployes, heuresParJour } from "@/lib/tableauEmployes";
import NavigationFiches from "../../../components/NavigationFiches";

// La fiche complète d'un employé : ce qu'il fait en ce moment, ses heures, ses
// paies et tout son dossier. ?modifier=1 : le formulaire déjà ouvert.
export default async function DetailEmploye(props) {
  const params = await props.params;
  const { modifier } = (await props.searchParams) || {};
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "employes"))) redirect("/gerant");

  // Le NAS n'est lu qu'avec l'accès à la Paie (feuillets T4 / RL-1)
  const [peutVoirNas, donnees] = await Promise.all([aAccesSection(session, "paie"), chargerEmployes(session, { paies: false })]);
  const acces = { ...donnees.acces, ouvrirBons: await aAccesSection(session, "operations") };
  const [employeComplet, paies, retenues] = await Promise.all([
    prisma.user.findUnique({ where: { id: params.id }, omit: { pin: false, nas: !peutVoirNas } }),
    // Ses paies et ses retenues (REER, assurance collective…) : avec l'accès à la Paie seulement
    acces.paie ? prisma.paie.findMany({ where: { employeId: params.id }, orderBy: { periodeFin: "desc" }, take: 10, select: { id: true, periodeFin: true, typePaie: true, statut: true, salaireNet: true, vacancesAccumulees: true } }) : [],
    acces.paie ? prisma.retenueEmploye.findMany({ where: { employeId: params.id, actif: true }, orderBy: { creeLe: "asc" } }) : [],
  ]);
  if (!employeComplet || !donnees.employes.some((e) => e.id === params.id)) notFound();
  // Jamais envoyer au navigateur le mot de passe (même haché) ni le NIP —
  // seulement si un NIP est défini.
  const { motDePasse, pin, ...employeSansSecrets } = employeComplet;
  const employe = { ...employeSansSecrets, pin: !!pin };

  const dernierePaie = paies.find((p) => p.statut !== "CORRIGEE" && p.typePaie !== "VACANCES");
  const depuisPaie = dernierePaie && acces.pointage ? await heuresParJour(params.id, new Date(dernierePaie.periodeFin.getTime() + 1)) : null;

  const nomsRoles = Object.fromEntries(await Promise.all(ROLES_VALIDES.map(async (r) => [r, await nomAffichageRole(r)])));
  // Même règle que la création : un employé (même un GERANT) ne peut ni
  // assigner un rôle au-dessus du sien, ni gérer (modifier, changer le rôle,
  // désactiver, supprimer) la fiche de quelqu'un dont le niveau actuel
  // dépasse déjà le sien — seul le niveau 4/développeur passe toujours
  // (gerable, chargerEmployes).
  const rolesAssignables = estNiveauMaxOuDev(session) ? ROLES_VALIDES : ROLES_VALIDES.filter((r) => niveauRole(r) <= niveauRole(session.role));
  // Ordre par défaut de la liste : par nom, sans les comptes désactivés
  // (seulement avec eux depuis l'un d'eux)
  const ordre = [...donnees.employes].filter((e) => e.actif || !employe.actif).sort((a, b) => b.actif - a.actif);

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <EmployeDetailClient
        key={employe.id} {...donnees} acces={acces} employe={employe} detail={await apercuEmploye(params.id, acces)} paies={paies} depuisPaie={depuisPaie} retenues={retenues}
        estMoi={employe.id === session.id} modifierInitial={modifier === "1"} nomsRoles={nomsRoles} rolesAssignables={rolesAssignables} peutModifierTheme={estGerantOuDev(session)}
        peutRedigerLettre={await peutGererDestinataire(session, "EMPLOYE")} peutVoirNas={peutVoirNas}
        activite={session.role === "DEVELOPPEUR" ? texteDerniereActivite(employeComplet.derniereActivite) : null}
      />
      <NavigationFiches cle="employes" idCourant={employe.id} base="/gerant/employes" voisinsParDefaut={voisinsFiche(ordre.map((e) => e.id), employe.id)} />
    </div>
  );
}
