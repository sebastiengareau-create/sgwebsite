import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { estGerantOuDev, nomAffichageRole, obtenirSession, ROLES_VALIDES } from "@/lib/auth";
import { estJour } from "@/lib/calendrierVisuel";
import { productiviteActif } from "@/lib/productivite";
import { chargerRentabilite } from "@/lib/tableauProductivite";
import { dateAujourdhuiQuebec } from "@/lib/temps";
import EnTete from "../../../components/EnTete";
import RentabiliteClient from "./RentabiliteClient";

// Rentabilité par employé, pour le gérant : ?debut=&fin= (journées du Québec) ;
// une date mal écrite reprend le mois en cours, et des dates inversées
// s'échangent. ?employe=<id> : ouvrir la sienne
const jourDe = (texte) => (typeof texte === "string" && estJour(texte) && new Date(`${texte}T12:00:00Z`).toISOString().slice(0, 10) === texte ? texte : null);

export default async function Rentabilite(props) {
  const session = await obtenirSession();
  if (!estGerantOuDev(session)) redirect("/gerant");
  if (!(await productiviteActif())) redirect("/gerant");

  const recherche = (await props.searchParams) || {}, aujourdhui = dateAujourdhuiQuebec();
  const [debut, fin] = [jourDe(recherche.debut) || `${aujourdhui.slice(0, 7)}-01`, jourDe(recherche.fin) || aujourdhui].sort();
  const [donnees, noms, temoins] = await Promise.all([chargerRentabilite(session, debut, fin), Promise.all(ROLES_VALIDES.map(async (r) => [r, await nomAffichageRole(r)])), cookies()]);
  const demande = donnees.donnees.some((d) => d.employe.id === recherche.employe) ? recherche.employe : null;
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <RentabiliteClient key={`${debut} ${fin} ${demande || ""}`} {...donnees} periode={{ debut, fin }} aujourdhui={aujourdhui} charge={new Date().toISOString()} nomsRoles={Object.fromEntries(noms)} employeDepart={demande} cacheDepart={temoins.get("productivite_cache")?.value === "1"} />
    </div>
  );
}
