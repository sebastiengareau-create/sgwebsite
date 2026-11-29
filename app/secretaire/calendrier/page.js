import { obtenirInfosEntreprise } from "@/lib/config";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { dateAujourdhuiQuebec, limitesJourQuebec } from "@/lib/temps";
import { chargerReglagesDisponibilites } from "@/lib/disponibilites";
import { momentQuebec } from "@/lib/immobilierVisuel";
import EnTete from "../../components/EnTete";
import CalendrierClient from "./CalendrierClient";

export default async function Calendrier(props) {
  const searchParams = await props.searchParams;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "calendrier"))) redirect("/mecanicien");

  const parametreCalendrier = await prisma.parametre.findUnique({ where: { cle: "module_calendrier" } });
  if (parametreCalendrier?.valeur === "inactif") redirect("/secretaire");

  const dateStr = searchParams?.date || dateAujourdhuiQuebec();

  // Détermine le lundi de la semaine contenant dateStr (calcul en UTC pour
  // éviter tout problème de fuseau horaire)
  const [an, mois, jour] = dateStr.split("-").map(Number);
  const dateRef = new Date(Date.UTC(an, mois - 1, jour));
  const jourSemaine = dateRef.getUTCDay(); // 0=dim .. 6=sam
  const decalageLundi = jourSemaine === 0 ? -6 : 1 - jourSemaine;
  const lundi = new Date(dateRef);
  lundi.setUTCDate(lundi.getUTCDate() + decalageLundi);

  const jours = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(lundi);
    d.setUTCDate(d.getUTCDate() + i);
    return d.toISOString().slice(0, 10);
  });

  const { debut } = limitesJourQuebec(jours[0]);
  const { fin } = limitesJourQuebec(jours[6]);

  const [rendezVous, indisponibles, reglages] = await Promise.all([
    prisma.rendezVous.findMany({
      where: { date: { gte: debut, lte: fin } },
      orderBy: { date: "asc" },
      // Fichiers joints : noms seulement, jamais leur contenu
      // Bon créé : son véhicule, dessiné comme dans l'atelier (en-tête, carte)
      include: { fichiers: { select: { id: true, nom: true }, orderBy: { creeLe: "asc" } }, bon: { select: { vehiculeId: true } } },
    }),
    prisma.periodeIndisponible.findMany({
      where: { debut: { lte: fin }, fin: { gte: debut } },
      orderBy: { debut: "asc" },
    }),
    chargerReglagesDisponibilites(),
  ]);

  // Heures d'ouverture de chacun des 7 jours affichés (null = fermé).
  const cleJour = ["dim", "lun", "mar", "mer", "jeu", "ven", "sam"];
  const heuresParJour = Object.fromEntries(
    jours.map((j) => [j, reglages.heures[cleJour[new Date(`${j}T12:00:00Z`).getUTCDay()]]])
  );

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <CalendrierClient
        jours={jours}
        rendezVous={rendezVous}
        indisponibles={indisponibles}
        heuresParJour={heuresParJour}
        capacite={reglages.capacite}
        dateSelectionnee={dateStr}
        nomEntreprise={(await obtenirInfosEntreprise()).nomEntreprise}
        visuel={{ ...momentQuebec(), prenom: (session.nom || "").trim().split(/\s+/)[0] || "" }}
      />
    </div>
  );
}
