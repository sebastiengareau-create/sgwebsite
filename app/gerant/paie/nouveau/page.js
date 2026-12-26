import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection, ROLES_VALIDES } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import EnTete from "../../../components/EnTete";
import NouveauLotClient from "./NouveauLotClient";
import Link from "next/link";
import { quartsActif } from "@/lib/quarts";

// ?debut=&fin= : la période, depuis les Feuilles de temps approuvées
export default async function NouveauLotPaie(props) {
  const { debut, fin } = (await props.searchParams) || {};
  const date = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d || "") ? d : null);
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "paie"))) redirect("/gerant");

  const modulePaie = await prisma.parametre.findUnique({ where: { cle: "module_paie" } });
  if (modulePaie?.valeur !== "actif") redirect("/gerant");

  const employes = await prisma.user.findMany({
    where: { actif: true, role: { in: ROLES_VALIDES } },
    orderBy: { nom: "asc" },
  });

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      {/* Module Pointage de quart : les heures de la paie viennent des feuilles de temps */}
      {(await quartsActif()) && (
        <div className="conteneur-page conteneur-formulaire" style={{ paddingBottom: 0 }}>
          <div style={{ border: "1px solid var(--border)", borderRadius: 12, padding: "10px 14px", fontSize: 13, background: "var(--surface)" }}>
            🕒 Les heures de tous les employés payés à l'heure, quel que soit leur rôle, viennent de leurs quarts pointés (présence réelle, dîner et arrondi compris) — un jour sans quart, de leurs poinçons sur les bons et les tâches internes ; sans quart ni poinçon, pas d'heures.{" "}
            <Link href="/gerant/feuilles-temps" style={{ fontWeight: 700, color: "var(--accent-ombre)" }}>Approuve et verrouille la feuille de temps</Link> de la période avant de calculer la paie : un départ non pointé compte pour zéro tant qu'il n'est pas corrigé.
          </div>
        </div>
      )}
      <NouveauLotClient employes={employes} debut={date(debut)} fin={date(fin)} />
    </div>
  );
}
