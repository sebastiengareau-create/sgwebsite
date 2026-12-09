import { prisma } from "@/lib/prisma";
import EnTete from "../../components/EnTete";
import { lireReglagesImmoAuto, dernierResultatImmoAuto } from "@/lib/immobilierAuto";
import { notificationsActives } from "@/lib/notifications";
import { lireRegles, journalRegles, attenteRegles } from "@/lib/immobilierRegles";
import { exigerAccesImmo } from "../acces";
import AutomatisationsClient from "./AutomatisationsClient";
import { lireReglagesInterac } from "@/lib/interac";
import ReglagesInterac from "../../components/ReglagesInterac";

export default async function AutomatisationsImmo() {
  const session = await exigerAccesImmo();
  const [reglages, dernier, notifications, regles, journal, attente, nbReguliers, interac] = await Promise.all([
    lireReglagesImmoAuto(), dernierResultatImmoAuto(), notificationsActives(), lireRegles(), journalRegles(), attenteRegles(),
    // Baux en cours payés par prélèvement préautorisé ou chèques postdatés
    prisma.bailImmo.count({ where: { statut: "ACTIF", OR: [{ modePaiement: "PREAUTORISE" }, { chequesPostdates: true }] } }),
    lireReglagesInterac("IMMO"),
  ]);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <AutomatisationsClient regles={regles} journal={journal} attente={attente} reglages={reglages} dernier={dernier} courriel={Boolean(process.env.RESEND_API_KEY)} notifications={notifications} nbReguliers={nbReguliers}>
        <div id="interac"><ReglagesInterac module="IMMO" reglages={interac} qui="locataires" ou="Loyers" /></div>
      </AutomatisationsClient>
    </div>
  );
}
