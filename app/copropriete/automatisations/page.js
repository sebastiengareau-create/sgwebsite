import EnTete from "../../components/EnTete";
import { lireReglagesCoproAuto, dernierResultatCoproAuto } from "@/lib/coproprieteAuto";
import { notificationsActives } from "@/lib/notifications";
import { exigerAccesCopro } from "../acces";
import AutomatisationsClient from "./AutomatisationsClient";
import { lireReglagesInterac } from "@/lib/interac";
import ReglagesInterac from "../../components/ReglagesInterac";
import ReglagesPrelevement from "../../components/ReglagesPrelevement";
import { lireReglagesPrelevement } from "@/lib/prelevements";
import { paiementEnLigneActif } from "@/lib/paiementEnLigne";

// Copropriété → Automatisations (lib/coproprieteAuto.js) : cotisations du
// mois, avis de retard, avis aux gestionnaires et la vérification du jour
export default async function AutomatisationsCopro() {
  const session = await exigerAccesCopro();
  const [reglages, dernier, notifications, interac] = await Promise.all([lireReglagesCoproAuto(), dernierResultatCoproAuto(), notificationsActives(), lireReglagesInterac("COPRO")]);
  const [prelevement, stripe] = await Promise.all([lireReglagesPrelevement("COPRO"), paiementEnLigneActif()]);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <AutomatisationsClient reglages={reglages} dernier={dernier} courriel={Boolean(process.env.RESEND_API_KEY)} notifications={notifications}>
        <div id="interac"><ReglagesInterac module="COPRO" reglages={interac} qui="copropriétaires" ou="Charges → Comptes à recevoir" /></div>
        <div id="prelevement"><ReglagesPrelevement module="COPRO" actif={prelevement.actif} stripe={stripe} /></div>
      </AutomatisationsClient>
    </div>
  );
}
