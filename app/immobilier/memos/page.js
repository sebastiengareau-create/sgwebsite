import EnTete from "../../components/EnTete";
import PageMemos from "../../components/PageMemos";
import BandeauImmo from "../BandeauImmo";
import { NavImmo } from "../ui";
import { donneesPageMemos } from "@/lib/memos";
import { exigerAccesImmo, simple } from "../acces";

// Mémos internes de l'Immobilier : appels, visites, plaintes, ententes… (lib/memos.js)
export default async function MemosImmo(props) {
  const session = await exigerAccesImmo();
  const params = await props.searchParams;
  const donnees = await donneesPageMemos("IMMO", session);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <PageMemos
        entete={<><BandeauImmo icone="📌" titre="Mémos" sousTitre="Appels, visites, plaintes et ententes avec tes locataires — internes, jamais sur le portail." /><NavImmo actif="/immobilier/memos" /></>}
        {...simple(donnees)} memoChoisi={params?.memo || null} rappelsInitial={["DUS", "A_FAIRE"].includes(params?.rappels) ? params.rappels : ""} mesInitial={params?.mes === "1"}
      />
    </div>
  );
}
