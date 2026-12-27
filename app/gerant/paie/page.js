import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { accesPaieActif } from "@/lib/accesPaie";
import { obtenirSession } from "@/lib/auth";
import { chargerPaie } from "@/lib/tableauPaie";
import EnTete from "../../components/EnTete";
import PaieClient from "./PaieClient";

const VUES = { toutes: "TOUTES", annee: "ANNEE" };

// Paie : celle qui n'est pas finie, sinon la prochaine à calculer, sinon la
// dernière. ?lot= : une autre paie ; ?paie= : la paie (ou la personne) à
// ouvrir ; ?nouveau=1 : en préparer une (&debut=&fin=&versement=, &genre=vacances,
// &qui=<employé> pour lui seul) ; &corriger=1 avec ?paie= : demander tout de
// suite s'il faut la corriger ; ?vue=toutes|annee, &annee=
export default async function Paie(props) {
  const session = await obtenirSession();
  if (!(await accesPaieActif(session))) redirect("/gerant");
  const { lot, paie, nouveau, debut, fin, versement, genre, qui, vue, annee, corriger } = (await props.searchParams) || {};
  const donnees = await chargerPaie(session, { lot, nouveau, debut, fin, versement, genre, seul: qui, annee });
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <PaieClient
        key={[donnees.lot?.id, donnees.preparation?.debut, donnees.preparation?.fin, genre, qui, vue, donnees.annee.annee].join(" ")} {...donnees}
        vueDepart={VUES[vue] || "PAIE"} paieDepart={paie || null} corrigerDepart={corriger === "1"} cacheDepart={(await cookies()).get("paie_cache")?.value === "1"} moi={session.nom}
      />
    </div>
  );
}
