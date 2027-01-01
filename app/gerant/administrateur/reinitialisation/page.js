import { redirect } from "next/navigation";
import { obtenirSession, estAdministrateur } from "@/lib/auth";
import EnTete from "../../../components/EnTete";
import ReinitialisationClient from "./ReinitialisationClient";

export default async function Reinitialisation() {
  const session = await obtenirSession();
  if (!session) redirect("/login");
  if (!(await estAdministrateur(session))) redirect("/gerant");
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <ReinitialisationClient />
    </div>
  );
}
