// Page introuvable : adresse erronée, ou fiche supprimée (notFound())
import PageProbleme from "./components/PageProbleme";
import { obtenirSession } from "@/lib/auth";

export default async function PageIntrouvable() {
  const session = await obtenirSession();
  return session ? (
    <PageProbleme icone="loupe" titre="Page introuvable" actions={<a className="principal" href="/">Retour à l&apos;accueil</a>}>
      <p>L&apos;adresse n&apos;est pas la bonne, ou la fiche a été supprimée.</p>
    </PageProbleme>
  ) : (
    <PageProbleme icone="loupe" titre="Page introuvable">
      <p>Ce lien n&apos;est pas valide ou ne l&apos;est plus. Vérifiez l&apos;adresse, ou communiquez avec nous pour en recevoir un nouveau.</p>
    </PageProbleme>
  );
}
