import { prisma } from "@/lib/prisma";
import EnTete from "../../components/EnTete";
import { lireReglagesImmoAuto, dernierResultatImmoAuto } from "@/lib/immobilierAuto";
import { notificationsActives } from "@/lib/notifications";
import { lireRegles, journalRegles, attenteRegles } from "@/lib/immobilierRegles";
import { exigerAccesImmo } from "../acces";
import AutomatisationsClient from "./AutomatisationsClient";
import { lireReglagesInterac } from "@/lib/interac";
import ReglagesInterac from "../../components/ReglagesInterac";
import ReglagesPrelevement from "../../components/ReglagesPrelevement";
import { lireReglagesPrelevement } from "@/lib/prelevements";
import { paiementEnLigneActif } from "@/lib/paiementEnLigne";

export default async function AutomatisationsImmo() {
  const session = await exigerAccesImmo();
  const [reglages, dernier, notifications, regles, journal, attente, nbReguliers, interac] = await Promise.all([
    lireReglagesImmoAuto(), dernierResultatImmoAuto(), notificationsActives(), lireRegles(), journalRegles(), attenteRegles(),
    // Baux en cours payés par prélèvement préautorisé ou chèques postdatés
    prisma.bailImmo.count({ where: { statut: "ACTIF", OR: [{ modePaiement: "PREAUTORISE" }, { chequesPostdates: true }] } }),
    lireReglagesInterac("IMMO"),
  ]);
  const [prelevement, stripe] = await Promise.all([lireReglagesPrelevement("IMMO"), paiementEnLigneActif()]);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <AutomatisationsClient regles={regles} journal={journal} attente={attente} reglages={reglages} dernier={dernier} courriel={Boolean(process.env.RESEND_API_KEY)} notifications={notifications} nbReguliers={nbReguliers}>
        <div id="interac"><ReglagesInterac module="IMMO" reglages={interac} qui="locataires" ou="Loyers" /></div>
        <div id="prelevement"><ReglagesPrelevement module="IMMO" actif={prelevement.actif} stripe={stripe} qui="locataires" quoi="le loyer et les frais du mois" ou="Loyers" /></div>
      </AutomatisationsClient>
    </div>
  );
}
