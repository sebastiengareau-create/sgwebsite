import EnTete from "../../components/EnTete";
import { lireReglagesCoproAuto, dernierResultatCoproAuto } from "@/lib/coproprieteAuto";
import { notificationsActives } from "@/lib/notifications";
import { exigerAccesCopro } from "../acces";
import AutomatisationsClient from "./AutomatisationsClient";

// Copropriété → Automatisations (lib/coproprieteAuto.js) : cotisations du
// mois, avis de retard, avis aux gestionnaires et la vérification du jour
export default async function AutomatisationsCopro() {
  const session = await exigerAccesCopro();
  const [reglages, dernier, notifications] = await Promise.all([lireReglagesCoproAuto(), dernierResultatCoproAuto(), notificationsActives()]);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <AutomatisationsClient reglages={reglages} dernier={dernier} courriel={Boolean(process.env.RESEND_API_KEY)} notifications={notifications} />
    </div>
  );
}
