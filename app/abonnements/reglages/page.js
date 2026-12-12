import EnTete from "../../components/EnTete";
import { lireReglagesAbo } from "@/lib/abonnements";
import { lireReglagesAboAuto, dernierResultatAboAuto } from "@/lib/abonnementsAuto";
import { lireParametre } from "@/lib/parametres";
import { exigerAccesAbo, simple } from "../acces";
import ReglagesClient from "./ReglagesClient";
import { lireReglagesInterac } from "@/lib/interac";
import { lireReglagesPrelevement, prelevementsGestion } from "@/lib/prelevements";
import { paiementEnLigneActif } from "@/lib/paiementEnLigne";

// Réglages des abonnements : taxes, paiement (Interac, prélèvement
// automatique), entente type, automatisations
export default async function ReglagesAbonnements() {
  const session = await exigerAccesAbo();
  const [reglages, auto, dernier, tpsNumero, tvqNumero, interac, reglagesPrelevement, stripe, prelevements] = await Promise.all([
    lireReglagesAbo(), lireReglagesAboAuto(), dernierResultatAboAuto(), lireParametre("tps_numero"), lireParametre("tvq_numero"), lireReglagesInterac("ABO"),
    lireReglagesPrelevement("ABO"), paiementEnLigneActif(), prelevementsGestion("ABO"),
  ]);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <ReglagesClient {...simple({ reglages, auto, dernier, numeros: Boolean(tpsNumero && tvqNumero), courriel: Boolean(process.env.RESEND_API_KEY), interac, prelevement: { actif: reglagesPrelevement.actif, stripe, gestion: prelevements } })} />
    </div>
  );
}
