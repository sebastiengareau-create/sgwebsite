import { redirect } from "next/navigation";
import { obtenirSession, estAdministrateur } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { obtenirInfosEntreprise } from "@/lib/config";
import EnTete from "../../components/EnTete";
import AdministrateurClient from "./AdministrateurClient";
import { MODULES } from "./modules";
import { etatTroupeauDemo } from "@/lib/elevageDemo";
import { etatAtelierDemo } from "@/lib/atelierDemo";
import { etatCoproDemo } from "@/lib/coproprieteDemo";
import { etatImmoDemo } from "@/lib/immobilierDemo";
import { etatPaieDemo } from "@/lib/paieDemo";
import { etatQuartsDemo } from "@/lib/quartsDemo";
import { CLIENT } from "@/lib/client";

export default async function Administrateur() {
  const session = await obtenirSession();
  if (!session) redirect("/login");
  if (!(await estAdministrateur(session))) redirect("/gerant");

  const cles = MODULES.flatMap((m) => [m, ...(m.options || [])]).map((m) => `module_${m.id}`);
  const [parametres, { nomEntreprise }] = await Promise.all([
    prisma.parametre.findMany({ where: { cle: { in: [...cles, "compte_verrouille", "theme_developpeur", "taille_texte_developpeur"] } } }),
    obtenirInfosEntreprise(),
  ]);
  const dict = Object.fromEntries(parametres.map((p) => [p.cle, p.valeur]));
  // Un module de départ reste actif tant qu'on ne l'a pas retiré
  const actifs = Object.fromEntries(MODULES.flatMap((m) => [[m.id, m.depart ? dict[`module_${m.id}`] !== "inactif" : dict[`module_${m.id}`] === "actif"], ...(m.options || []).map((o) => [o.id, dict[`module_${o.id}`] === "actif"])]));

  // Données de démonstration : celles des modules actifs, et l'atelier au
  // modèle de base seulement (réglage atelierDemo du profil)
  const demo = async (oui, lire) => (oui ? lire() : null);
  const [atelier, paie, quarts, troupeau, copro, immo] = await Promise.all([
    demo(CLIENT.atelierDemo, etatAtelierDemo), demo(actifs.paie, etatPaieDemo), demo(actifs.quarts, etatQuartsDemo),
    demo(actifs.elevage, etatTroupeauDemo), demo(actifs.copropriete, etatCoproDemo), demo(actifs.immobilier, etatImmoDemo),
  ]);

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <AdministrateurClient
        actifs={actifs} demos={{ atelier, paie, quarts, troupeau, copro, immo }} entreprise={nomEntreprise}
        verrouille={dict.compte_verrouille === "actif"} estDeveloppeur={session.role === "DEVELOPPEUR"}
        theme={dict.theme_developpeur === "sombre" ? "sombre" : "clair"} taille={dict.taille_texte_developpeur === "grand" ? "grand" : "normal"}
      />
    </div>
  );
}
