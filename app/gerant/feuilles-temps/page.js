import { redirect } from "next/navigation";
import { aAccesSection, nomAffichageRole, obtenirSession, ROLES_VALIDES } from "@/lib/auth";
import { accesPaieActif, paieActive } from "@/lib/accesPaie";
import { sectionRetiree } from "@/lib/client";
import { productiviteActif } from "@/lib/productivite";
import { prisma } from "@/lib/prisma";
import { paieDesFeuilles } from "@/lib/paieDesFeuilles";
import { accesFeuillesTemps, chargerFeuillesTemps, periodeParDefaut } from "@/lib/quarts";
import { cleJourQuebec } from "@/lib/regroupementDates";
import { dateAujourdhuiQuebec, limitesJourQuebec } from "@/lib/temps";
import { chargerReglagesDisponibilites } from "@/lib/disponibilites";
import EnTete from "../../components/EnTete";
import FeuillesTempsClient from "./FeuillesTempsClient";

const FORMAT = /^\d{4}-\d{2}-\d{2}$/;

// Ses travaux restés en marche un autre jour : fermés avec sa sortie oubliée
// (/api/poincons-oublies, avec l'accès à Productivité par employés)
async function chargerChronos({ debut }, aujourdhui) {
  const requete = { where: { fin: null, debut: { gte: limitesJourQuebec(debut).debut, lt: limitesJourQuebec(aujourdhui).debut } }, select: { id: true, employeId: true, debut: true } };
  const [bons, internes] = await Promise.all([prisma.entreeTemps.findMany(requete), prisma.entreeTempsInterne.findMany(requete)]);
  const chrono = (genre) => (p) => ({ ...p, genre, jour: cleJourQuebec(p.debut) });
  return [...bons.map(chrono("bon")), ...internes.map(chrono("interne"))];
}

// Feuilles de temps (module Pointage de quart, lib/quarts.js) : les heures de
// chacun pour une période de paie, ce qui est à corriger, les corrections,
// l'approbation et les rapports pour la paie. ?debut=&fin= : la période ;
// ?employe=<id> : la feuille à ouvrir.
export default async function FeuillesTemps(props) {
  const session = await obtenirSession();
  if (!(await accesFeuillesTemps(session))) redirect("/gerant");

  const recherche = await props.searchParams;
  let periode = { debut: recherche?.debut, fin: recherche?.fin };
  if (!FORMAT.test(periode.debut || "") || !FORMAT.test(periode.fin || "") || periode.fin < periode.debut) {
    periode = await periodeParDefaut();
  }

  const aujourdhui = dateAujourdhuiQuebec(), charge = new Date();
  const productivite = (await aAccesSection(session, "jobs-temps-reel")) && (await productiviteActif()) && !sectionRetiree("jobs-temps-reel");
  const [{ periode: enregistree, reglages, feuilles, retirees }, journal, employes, { heures, diner }, paie, noms, chronos] = await Promise.all([
    chargerFeuillesTemps(periode.debut, periode.fin),
    prisma.correctionQuart.findMany({ where: { jour: { gte: periode.debut, lte: periode.fin } }, orderBy: { creeLe: "desc" }, take: 300 }),
    prisma.user.findMany({ select: { id: true, nom: true, role: true, actif: true, photo: { select: { ajouteLe: true } } }, orderBy: { nom: "asc" } }),
    // Heures d'ouverture du commerce (Paramètres) : les jours montrés, et les
    // heures proposées pour un pointage ajouté ou corrigé
    chargerReglagesDisponibilites(),
    accesPaieActif(session),
    Promise.all(ROLES_VALIDES.map(async (r) => [r, await nomAffichageRole(r)])),
    productivite ? chargerChronos(periode, aujourdhui) : [],
  ]);
  // La paie de ces dates est-elle faite, et correspond-elle encore aux feuilles ?
  const signe = (await paieActive()) ? await paieDesFeuilles(periode, feuilles, { montants: paie }) : null;

  // Dates en texte : les composants du navigateur ne reçoivent que du JSON —
  // et rien du salaire, que la page ne montre pas
  const donnees = JSON.parse(JSON.stringify({
    journal, chronos,
    feuilles: feuilles.map(({ taux, employe: { tauxHoraireEmploye, typeRemuneration, ...employe }, ...f }) => ({ ...f, employe })), // eslint-disable-line no-unused-vars
    employes: employes.map(({ photo, ...e }) => ({ ...e, photoLe: photo?.ajouteLe || null })),
  }));

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <FeuillesTempsClient
        key={`${periode.debut} ${periode.fin} ${recherche?.employe || ""}`} {...donnees} periode={periode} reglages={reglages} signe={signe}
        verrou={enregistree?.statut === "VERROUILLEE" ? { par: enregistree.approuvePar, le: enregistree.approuveLe?.toISOString() } : null}
        retirees={retirees.map((f) => ({ id: f.employe.id, nom: f.employe.nom }))}
        regles={{ heures, diner, minutes: reglages.dureeDinerMinutes, dinerPaye: reglages.dinerPaye }}
        acces={{ paie, productivite, bons: !sectionRetiree("operations") }} nomsRoles={Object.fromEntries(noms)}
        aujourdhui={aujourdhui} charge={charge.toISOString()} moi={session.nom}
        employeInitial={donnees.feuilles.some((f) => f.employe.id === recherche?.employe) ? recherche.employe : null}
      />
    </div>
  );
}
