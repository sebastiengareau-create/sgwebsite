import EnTete from "../../components/EnTete";
import { exigerAccesCopro, simple } from "../acces";
import { chargerCarnets } from "@/lib/carnetEntretien";
import CarnetClient from "./CarnetClient";

// Carnet d'entretien de la Loi 16 (art. 1070.2 C.c.Q.) : un par bâtiment
export default async function CarnetCopro(props) {
  const searchParams = await props.searchParams;
  const session = await exigerAccesCopro();
  const groupes = await chargerCarnets();
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <CarnetClient groupes={simple(groupes)} batimentInitial={searchParams?.batiment} />
    </div>
  );
}
