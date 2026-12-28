import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { pageAccueil } from "@/lib/accueil";
import { obtenirInfosEntreprise } from "@/lib/config";
import { bonsFacturesCourants, moisAnciensBons } from "@/lib/listeBons";
import { apercuDuBon, bonsOuverts, chiffresBons } from "@/lib/tableauBons";
import { colonneDe, etapeDe } from "@/lib/bonsVisuel";
import EnTete from "../components/EnTete";
import BonsClient from "./BonsClient";

// ?statut= : l'étape à montrer d'abord (liens de la Vue d'ensemble) ;
// TERMINE ouvre les bons facturés
const ETAPES = { PLANIFIE: "PLANIFIE", EN_ATTENTE: "ATTENTE", EN_COURS: "COURS", PRET: "PRET" };

// Accueil des Bons de commande : le tableau des bons ouverts à côté de
// l'aperçu du bon choisi, et les bons facturés, classés par mois
export default async function EspaceSecretaire(props) {
  const { statut } = (await props.searchParams) || {};
  const session = await obtenirSession();
  if (!session) redirect("/login");
  if (!(await aAccesSection(session, "operations"))) redirect(await pageAccueil(session));

  const [cartes, factures, moisAnciens, chiffres, { nomEntreprise }] = await Promise.all([
    bonsOuverts(), bonsFacturesCourants(), moisAnciensBons(), chiffresBons(), obtenirInfosEntreprise(),
  ]);
  const etape = ETAPES[statut] || null;
  const premier = cartes.find((c) => !etape || etapeDe(c.etat) === etape) || cartes[0];

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <BonsClient
        cartes={cartes} factures={factures} moisAnciens={moisAnciens} chiffres={chiffres} apercuInitial={premier ? await apercuDuBon(premier.id) : null}
        colonneInitiale={etape && colonneDe(etape)} vueInitiale={statut === "TERMINE" ? "FACTURES" : "TABLEAU"} nomEntreprise={nomEntreprise} heure={new Date().toISOString()}
        cacheDepart={(await cookies()).get("bons_cache")?.value === "1"}
      />
    </div>
  );
}
