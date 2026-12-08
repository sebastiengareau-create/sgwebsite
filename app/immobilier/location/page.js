import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import EnTete from "../../components/EnTete";
import { donneesLocation } from "@/lib/relocation";
import { exigerAccesImmo, simple } from "../acces";
import LocationClient from "./LocationClient";

// À louer (lib/relocation.js) : logements à relouer, annonces et demandes.
// ?logement=<id> (« 📌 Louer » d'une fiche) : son annonce en cours, s'il en
// a une, sinon sa ligne en évidence dans les logements à relouer.
export default async function LocationImmo(props) {
  const session = await exigerAccesImmo();
  const params = await props.searchParams;
  const logement = typeof params?.logement === "string" ? params.logement : null;
  if (logement) {
    const enCours = await prisma.annonceImmo.findFirst({ where: { logementId: logement, statut: { in: ["BROUILLON", "PUBLIEE"] } }, select: { id: true } });
    if (enCours) redirect(`/immobilier/location/${enCours.id}`);
  }
  const { aLouer, annonces } = await donneesLocation();
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <LocationClient {...simple({ aLouer, annonces })} logementInitial={logement} />
    </div>
  );
}
