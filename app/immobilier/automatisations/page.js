import { prisma } from "@/lib/prisma";
import EnTete from "../../components/EnTete";
import { lireReglagesImmoAuto, dernierResultatImmoAuto } from "@/lib/immobilierAuto";
import { notificationsActives } from "@/lib/notifications";
import { lireRegles, journalRegles, attenteRegles } from "@/lib/immobilierRegles";
import { exigerAccesImmo } from "../acces";
import AutomatisationsClient from "./AutomatisationsClient";

export default async function AutomatisationsImmo() {
  const session = await exigerAccesImmo();
  const [reglages, dernier, notifications, regles, journal, attente, nbReguliers] = await Promise.all([
    lireReglagesImmoAuto(), dernierResultatImmoAuto(), notificationsActives(), lireRegles(), journalRegles(), attenteRegles(),
    // Baux en cours payés par prélèvement préautorisé ou chèques postdatés
    prisma.bailImmo.count({ where: { statut: "ACTIF", OR: [{ modePaiement: "PREAUTORISE" }, { chequesPostdates: true }] } }),
  ]);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <AutomatisationsClient regles={regles} journal={journal} attente={attente} reglages={reglages} dernier={dernier} courriel={Boolean(process.env.RESEND_API_KEY)} notifications={notifications} nbReguliers={nbReguliers} />
    </div>
  );
}
