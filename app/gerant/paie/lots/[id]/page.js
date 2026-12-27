import { redirect } from "next/navigation";

// L'ancienne page d'un lot de paie : il s'ouvre maintenant sur la page Paie
// (favoris, liens déjà envoyés)
export default async function LotPaie(props) {
  redirect(`/gerant/paie?lot=${encodeURIComponent((await props.params).id)}`);
}
