import { notFound } from "next/navigation";
import EnTete from "../../components/EnTete";
import { parcOffert, lireParc, lienComparaison, depotGithub } from "@/lib/parcInstallations";
import { exigerAccesAbo, simple } from "../acces";
import ParcClient from "./ParcClient";

// Parc des installations : l'appli de chaque client — en ligne, version qui
// roule et modifications en attente, sauvegarde, base, modules
// (installation kontrolshop, réglage parcInstallations du profil)
export default async function ParcInstallations() {
  const session = await exigerAccesAbo();
  if (!parcOffert()) notFound();
  const installations = await lireParc();
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <ParcClient
        {...simple({
          installations: installations.map((i) => ({ ...i, lienGithub: lienComparaison(i) })),
          maintenant: new Date().toISOString(),
          github: { depot: depotGithub(), jeton: Boolean(process.env.GITHUB_TOKEN) },
        })}
      />
    </div>
  );
}
