import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { pageAccueil } from "@/lib/accueil";
import { sectionRetiree } from "@/lib/client";
import { chargerHorodateur } from "@/lib/tableauHorodateur";
import EnTete from "../components/EnTete";
import HorodateurClient from "./HorodateurClient";
import SansAtelier from "./SansAtelier";

// Horodateur : son quart, ses chronos et les travaux à prendre ; pour le
// gérant, qui fait quoi en ce moment. Tout le monde voit tous les bons non
// terminés : n'importe qui peut travailler sur n'importe quel bon, selon la
// tâche. Au téléphone, la page s'ouvre sur les travaux, pour le gérant aussi.
export default async function EspaceMecanicien() {
  const session = await obtenirSession();
  if (!session) redirect("/login");
  // Sans l'horodateur (décoché dans Rôles et accès, ou retiré du profil) :
  // sa page d'arrivée, une section qu'il peut ouvrir
  if (!(await aAccesSection(session, "horodateur"))) redirect(await pageAccueil(session));

  const sansAtelier = sectionRetiree("operations"), telephone = /Mobi/i.test((await headers()).get("user-agent") || "");
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      {/* Dates en texte, comme les reçoit une page qui se relit */}
      {sansAtelier ? <SansAtelier session={session} /> : <HorodateurClient telephone={telephone} d={JSON.parse(JSON.stringify(await chargerHorodateur(session)))} />}
    </div>
  );
}
