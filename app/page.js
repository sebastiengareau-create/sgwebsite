import { redirect } from "next/navigation";
import { obtenirSession } from "@/lib/auth";
import { pageAccueil } from "@/lib/accueil";

export default async function Accueil() {
  const session = await obtenirSession();
  redirect(await pageAccueil(session));
}
