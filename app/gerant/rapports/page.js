import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { aAccesSection, nomAffichageRole, obtenirSession, ROLES_VALIDES } from "@/lib/auth";
import { estJour } from "@/lib/calendrierVisuel";
import { productiviteActif } from "@/lib/productivite";
import { chargerJour } from "@/lib/tableauProductivite";
import { dateAujourdhuiQuebec } from "@/lib/temps";
import EnTete from "../../components/EnTete";
import ProductiviteClient from "./ProductiviteClient";

// Productivité par employés : la journée de l'équipe (?date=AAAA-MM-JJ,
// aujourd'hui sinon ; ?vue=bons : le travail bon par bon ; ?employe=<id> :
// ouvrir la sienne). La rentabilité sur une période : rentabilite/
export default async function Productivite(props) {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "jobs-temps-reel"))) redirect("/gerant");
  if (!(await productiviteActif())) redirect("/gerant");

  const { date, vue, employe } = (await props.searchParams) || {}, aujourdhui = dateAujourdhuiQuebec();
  const jour = typeof date === "string" && estJour(date) && date < aujourdhui ? date : aujourdhui;
  const [donnees, noms, temoins] = await Promise.all([chargerJour(session, jour), Promise.all(ROLES_VALIDES.map(async (r) => [r, await nomAffichageRole(r)])), cookies()]);
  const demande = donnees.personnes.some((p) => p.id === employe) ? employe : null;
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <ProductiviteClient key={`${jour} ${demande || ""}`} {...donnees} nomsRoles={Object.fromEntries(noms)} moi={session.nom} vueDepart={vue === "bons" ? "BONS" : "JOUR"} employeDepart={demande} cacheDepart={temoins.get("productivite_cache")?.value === "1"} />
    </div>
  );
}
