import EnTete from "../../components/EnTete";
import PageMemos from "../../components/PageMemos";
import BandeauCopro from "../BandeauCopro";
import { NavCopro } from "../ui";
import { donneesPageMemos } from "@/lib/memos";
import { exigerAccesCopro, simple } from "../acces";

// Mémos internes de la Copropriété : appels, visites, plaintes, ententes… (lib/memos.js)
export default async function MemosCopro(props) {
  const session = await exigerAccesCopro();
  const params = await props.searchParams;
  const donnees = await donneesPageMemos("COPRO", session);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <PageMemos
        entete={<><BandeauCopro icone="📌" titre="Mémos" sousTitre="Appels, visites, plaintes et ententes avec les copropriétaires — internes, jamais sur le portail." /><NavCopro actif="/copropriete/memos" /></>}
        {...simple(donnees)} memoChoisi={params?.memo || null} rappelsInitial={["DUS", "A_FAIRE"].includes(params?.rappels) ? params.rappels : ""} mesInitial={params?.mes === "1"}
      />
    </div>
  );
}
