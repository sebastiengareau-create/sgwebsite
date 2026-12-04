import EnTete from "../../components/EnTete";
import { aujourdhuiQuebec } from "@/lib/abonnementsCalculs";
import { listerDepenses, contexteDepenses } from "@/lib/abonnements";
import { exigerAccesAbo, simple } from "../acces";
import DepensesClient from "./DepensesClient";

// Dépenses engagées pour les clients des abonnements, réparties entre eux
export default async function DepensesAbonnements(props) {
  const session = await exigerAccesAbo();
  const params = await props.searchParams;
  const [depenses, contexte] = await Promise.all([listerDepenses(), contexteDepenses()]);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <DepensesClient {...simple({ depenses, ...contexte, aujourdhui: aujourdhuiQuebec(), nouvelle: params?.nouvelle === "1" })} />
    </div>
  );
}
