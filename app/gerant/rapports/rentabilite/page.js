import { obtenirSession, estGerantOuDev, ROLES_VALIDES } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { dateAujourdhuiQuebec, limitesJourQuebec } from "@/lib/temps";
import { obtenirInfosEntreprise } from "@/lib/config";
import { momentQuebec } from "@/lib/immobilierVisuel";
import { chargerHoraireOuverture } from "@/lib/paie";
import { chargerHeuresJour, heuresJoursTravailles } from "@/lib/heuresJour";
import { productiviteActif } from "@/lib/productivite";
import EnTete from "../../../components/EnTete";
import RentabiliteClient from "./RentabiliteClient";

// "YYYY-MM-DD" d'une vraie journée (pas 2026-13-99)
const dateValide = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T12:00:00Z`)) && new Date(`${s}T12:00:00Z`).toISOString().slice(0, 10) === s;

function dureeHeures(debutISO, finISO) {
  return (new Date(finISO) - new Date(debutISO)) / 3600000;
}

export default async function RapportRentabilite(props) {
  const searchParams = await props.searchParams;
  const session = await obtenirSession();
  if (!estGerantOuDev(session)) redirect("/gerant");
  if (!(await productiviteActif())) redirect("/gerant");

  const aujourdhui = dateAujourdhuiQuebec();
  const [an, mois] = aujourdhui.split("-");
  // Période en journées civiles du Québec (le serveur tourne en UTC) ; une
  // date mal écrite reprend le mois en cours, et les dates inversées
  // s'échangent
  let debutStr = dateValide(searchParams?.debut) ? searchParams.debut : `${an}-${mois}-01`;
  let finStr = dateValide(searchParams?.fin) ? searchParams.fin : aujourdhui;
  if (debutStr > finStr) [debutStr, finStr] = [finStr, debutStr];
  const debut = limitesJourQuebec(debutStr).debut;
  const fin = limitesJourQuebec(finStr).fin;

  const [employes, entreesBon, entreesInternes, parametreCout, parametreTauxClient, horaire, heuresJour, entreprise] = await Promise.all([
    prisma.user.findMany({ where: { actif: true, role: { in: ROLES_VALIDES } }, orderBy: { nom: "asc" } }),
    prisma.entreeTemps.findMany({
      where: { fin: { not: null }, debut: { gte: debut, lte: fin } },
      // Seulement le taux réel de la facture du bon, s'il est facturé
      include: { probleme: { select: { bon: { select: { facture: { select: { tauxHoraireUtilise: true } } } } } } },
    }),
    prisma.entreeTempsInterne.findMany({ where: { fin: { not: null }, debut: { gte: debut, lte: fin } } }),
    prisma.parametre.findUnique({ where: { cle: "cout_horaire_mecanicien" } }),
    prisma.parametre.findUnique({ where: { cle: "taux_horaire_client" } }),
    chargerHoraireOuverture(),
    chargerHeuresJour(debutStr, finStr),
    obtenirInfosEntreprise(),
  ]);

  // Coût réel : toujours le coût horaire inscrit dans les paramètres
  // (cout_horaire_mecanicien), pas le salaire propre à chaque employé.
  const tauxCout = Number(parametreCout?.valeur || 95);
  const tauxClientDefaut = Number(parametreTauxClient?.valeur || 195);

  const parEmploye = employes.map((e) => {
    const siennesBon = entreesBon.filter((t) => t.employeId === e.id);
    const siennesInternes = entreesInternes.filter((t) => t.employeId === e.id);

    const heuresBon = siennesBon.reduce((s, t) => s + dureeHeures(t.debut, t.fin), 0);
    const heuresInternes = siennesInternes.reduce((s, t) => s + dureeHeures(t.debut, t.fin), 0);
    const heuresTotales = heuresBon + heuresInternes;

    // Le revenu compte toutes les heures liées à un bon : au taux RÉEL de
    // la facture quand le bon est déjà facturé, sinon au taux horaire
    // client par défaut — pour donner une marge estimée presque en temps
    // réel plutôt qu'un trou dans les chiffres tant que la facture n'est
    // pas encore émise (le montant se corrige tout seul une fois facturé).
    const siennesFacturees = siennesBon.filter((t) => t.probleme.bon.facture);
    const siennesNonFacturees = siennesBon.filter((t) => !t.probleme.bon.facture);
    const heuresEstimees = siennesNonFacturees.reduce((s, t) => s + dureeHeures(t.debut, t.fin), 0);
    const heuresFacturables = heuresBon;
    const revenuGenere =
      siennesFacturees.reduce((s, t) => s + dureeHeures(t.debut, t.fin) * t.probleme.bon.facture.tauxHoraireUtilise, 0) +
      heuresEstimees * tauxClientDefaut;

    // Heures réelles : seulement les jours où le poinçon a été enclenché,
    // chacun compté pour l'horaire prévu CE jour-là (ex. lundi + mardi
    // poinçonnés = 16h) — ou pour les heures réellement travaillées si le
    // gérant les a entrées ce jour-là (Productivité par employés, lib/heuresJour.js).
    // Même règle pour tous les rôles dans ce rapport, contrairement à la paie
    // (où la secrétaire, le gérant et le niveau 4 sont payés pour tout
    // l'horaire d'ouverture).
    const heuresPayees = heuresJoursTravailles(e.id, [...siennesBon, ...siennesInternes], debut, fin, horaire, heuresJour);
    const coutReel = heuresPayees * tauxCout;
    // Tâches internes : heures × coût horaire du garage (comprises dans le
    // coût réel — montrées à part)
    const coutInternes = heuresInternes * tauxCout;
    const marge = revenuGenere - coutReel;

    return {
      // Seulement ce que l'écran affiche : jamais la fiche complète (salaire,
      // date de naissance, adresse…) dans la page envoyée au navigateur
      employe: { id: e.id, nom: e.nom, role: e.role },
      heuresTotales,
      heuresPayees,
      heuresFacturables,
      heuresEstimees,
      heuresInternes,
      coutInternes,
      revenuGenere,
      coutReel,
      marge,
      tauxCout,
    };
  })
    // Seulement les employés qui ont démarré l'horodateur sur un bon et ont
    // donc des heures facturables sur la période — les autres (seulement du
    // temps interne, ou aucun poinçon) ne sont pas affichés.
    .filter((d) => d.heuresFacturables > 0);

  parEmploye.sort((a, b) => b.marge - a.marge);

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <RentabiliteClient
        donnees={parEmploye} debutStr={debutStr} finStr={finStr} aujourdhui={aujourdhui} nomEntreprise={entreprise.nomEntreprise}
        // En-tête illustré : ciel du moment au Québec, salutation par le prénom
        visuel={{ ...momentQuebec(), prenom: (session.nom || "").trim().split(/\s+/)[0] || "" }}
      />
    </div>
  );
}
