import { redirect } from "next/navigation";

// L'ancienne page « Nouveau lot de paie » : une paie se prépare maintenant sur
// la page Paie. ?debut=&fin= : sa période (favoris, liens déjà envoyés)
export default async function NouvellePaie(props) {
  const { debut, fin } = (await props.searchParams) || {};
  const q = new URLSearchParams({ nouveau: "1", ...(debut && fin && { debut, fin }) });
  redirect(`/gerant/paie?${q}`);
}
