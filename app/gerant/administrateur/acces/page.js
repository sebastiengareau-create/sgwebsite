import { redirect } from "next/navigation";

// Rôles et accès a déménagé dans Paramètres : l'ancienne adresse y mène
export default function AncienneAdresseAcces() {
  redirect("/gerant/parametres/acces");
}
