import EnTete from "../../components/EnTete";
import { lireReglagesAbo } from "@/lib/abonnements";
import { lireReglagesAboAuto, dernierResultatAboAuto } from "@/lib/abonnementsAuto";
import { lireParametre } from "@/lib/parametres";
import { exigerAccesAbo, simple } from "../acces";
import ReglagesClient from "./ReglagesClient";
import { lireReglagesInterac } from "@/lib/interac";

// Réglages des abonnements : taxes, paiement, entente type, automatisations
export default async function ReglagesAbonnements() {
  const session = await exigerAccesAbo();
  const [reglages, auto, dernier, tpsNumero, tvqNumero, interac] = await Promise.all([
    lireReglagesAbo(), lireReglagesAboAuto(), dernierResultatAboAuto(), lireParametre("tps_numero"), lireParametre("tvq_numero"), lireReglagesInterac("ABO"),
  ]);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <ReglagesClient {...simple({ reglages, auto, dernier, numeros: Boolean(tpsNumero && tvqNumero), courriel: Boolean(process.env.RESEND_API_KEY), interac })} />
    </div>
  );
}
