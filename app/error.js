"use client";

// Une page a planté : ce que la personne voit à la place, avec « Réessayer ».
// Le plantage est noté pour kontrolshop (useErreurPage.js, lib/plantages.js).
import { useTransition } from "react";
import { usePathname } from "next/navigation";
import PageProbleme from "./components/PageProbleme";
import { useErreurPage } from "./components/useErreurPage";
import { estPagePublique, versionPerimee } from "@/lib/plantagesCalculs";

export default function Erreur({ error, retry }) {
  const recharge = useErreurPage(error);
  const publique = estPagePublique(usePathname()); // portail d'un client : on vouvoie
  const [enCours, reessayer] = useTransition();
  if (recharge) return <PageProbleme icone="horloge" titre="Mise à jour de l'appli"><p>Un instant, la page se recharge.</p></PageProbleme>;
  // Ancienne version de la page : seul un rechargement complet la remplace
  const essayer = () => (versionPerimee(error) ? window.location.reload() : reessayer(() => retry()));
  return (
    <PageProbleme
      icone="alerte"
      titre="Cette page n'a pas pu s'afficher"
      actions={<>
        <button type="button" className="principal" onClick={essayer} disabled={enCours}>{enCours ? "Un instant…" : "Réessayer"}</button>
        {!publique && <a href="/">Retour à l&apos;accueil</a>}
      </>}
      note={error?.digest ? `Référence : ${error.digest}` : null}
    >
      {publique
        ? <p>Réessayez dans un instant. Si le problème persiste, communiquez avec nous. Vérifiez avant de refaire un paiement ou un envoi : il a peut‑être déjà été reçu.</p>
        : <p>Réessaie dans un instant. Si tu venais d&apos;enregistrer quelque chose, vérifie avant de le refaire : c&apos;est peut‑être déjà fait.</p>}
    </PageProbleme>
  );
}
