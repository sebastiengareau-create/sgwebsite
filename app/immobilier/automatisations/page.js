import EnTete from "../../components/EnTete";
import { lireReglagesImmoAuto, dernierResultatImmoAuto } from "@/lib/immobilierAuto";
import { notificationsActives } from "@/lib/notifications";
import { lireRegles, journalRegles, attenteRegles } from "@/lib/immobilierRegles";
import { exigerAccesImmo } from "../acces";
import AutomatisationsClient from "./AutomatisationsClient";

export default async function AutomatisationsImmo() {
  const session = await exigerAccesImmo();
  const [reglages, dernier, notifications, regles, journal, attente] = await Promise.all([lireReglagesImmoAuto(), dernierResultatImmoAuto(), notificationsActives(), lireRegles(), journalRegles(), attenteRegles()]);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <AutomatisationsClient regles={regles} journal={journal} attente={attente} reglages={reglages} dernier={dernier} courriel={Boolean(process.env.RESEND_API_KEY)} notifications={notifications} />
    </div>
  );
}
