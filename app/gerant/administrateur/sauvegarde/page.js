import { redirect } from "next/navigation";
import { obtenirSession, estGerantOuDev } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CLE_COURRIEL, CLE_DERNIER_RESULTAT } from "@/lib/planificateurSauvegarde";
import { liensReglages } from "@/lib/menuReglages";
import EnTete from "../../../components/EnTete";
import SauvegardeClient from "./SauvegardeClient";

export default async function Sauvegarde() {
  const session = await obtenirSession();
  if (!estGerantOuDev(session)) redirect("/gerant");

  // Le gérant peut restaurer et régler la sauvegarde automatique ; la
  // réinitialisation complète reste au développeur et au super-administrateur
  const [parametreCourriel, parametreResultat, liens] = await Promise.all([
    prisma.parametre.findUnique({ where: { cle: CLE_COURRIEL } }),
    prisma.parametre.findUnique({ where: { cle: CLE_DERNIER_RESULTAT } }),
    liensReglages(session),
  ]);
  let dernierResultat = null;
  try {
    dernierResultat = parametreResultat?.valeur ? JSON.parse(parametreResultat.valeur) : null;
  } catch {}

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <SauvegardeClient courrielInit={parametreCourriel?.valeur || ""} dernierInit={dernierResultat} liens={liens} />
    </div>
  );
}
