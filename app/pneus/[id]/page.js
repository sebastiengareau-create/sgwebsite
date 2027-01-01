import { notFound } from "next/navigation";
import { aAccesSection } from "@/lib/auth";
import { obtenirInfosEntreprise } from "@/lib/config";
import { courrielConfigure } from "@/lib/courrielDocuments";
import { lireParametre } from "@/lib/parametres";
import { bonsPourSortie, emplacementsOccupes, lirePlanEntrepot, lireSeuilsPneus } from "@/lib/pneus";
import { saisonAVenir } from "@/lib/pneusCalculs";
import { prisma } from "@/lib/prisma";
import { autresJeux, apercuDuJeu } from "@/lib/tableauPneus";
import EnTete from "../../components/EnTete";
import { exigerAccesPneus, simple } from "../acces";
import JeuClient from "./JeuClient";

// Fiche d'un jeu de pneus : où il est, son usure pneu par pneu, ce qu'on en
// fait (le sortir sur un bon de travail, l'entreposer, le déplacer, le
// remettre), ses photos, son reçu, ses étiquettes et son historique. Le code QR
// des étiquettes mène ici. ?geste=sortir | entreposer : ouvert d'avance
export default async function FicheJeu(props) {
  const session = await exigerAccesPneus();
  const { id } = await props.params;
  const { geste } = (await props.searchParams) || {};
  const jeu = await apercuDuJeu(id);
  if (!jeu) notFound();
  const ici = jeu.statut === "ENTREPOSE";
  const [vehicules, autres, plan, seuils, occupes, operations, calendrier, moduleCalendrier, { nomEntreprise }] = await Promise.all([
    prisma.vehicule.findMany({ where: { clientId: jeu.clientId }, select: { id: true, annee: true, marque: true, modele: true, version: true, plaque: true }, orderBy: { creeLe: "desc" } }),
    autresJeux(jeu), lirePlanEntrepot(), lireSeuilsPneus(), emplacementsOccupes(),
    aAccesSection(session, "operations"), aAccesSection(session, "calendrier"), lireParametre("module_calendrier"), obtenirInfosEntreprise(),
  ]);
  const bons = ici && operations ? await bonsPourSortie(jeu) : [];
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <JeuClient
        key={jeu.id} {...simple({ jeu, vehicules, autres, aVenir: saisonAVenir() })} {...{ plan, seuils, nomEntreprise }} heure={new Date().toISOString()} courrielPret={courrielConfigure()}
        occupes={occupes.filter((e) => e !== jeu.emplacement || !ici)} acces={{ operations, calendrier: calendrier && moduleCalendrier !== "inactif" }}
        surFiche={{ peutBon: operations, bons: simple(bons), geste: geste === "sortir" && ici ? "poser" : geste === "entreposer" && !ici ? "entreposer" : null }}
      />
    </div>
  );
}
