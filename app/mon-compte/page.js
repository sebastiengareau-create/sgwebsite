import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection, nomAffichageRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { listerCles } from "@/lib/clesAcces";
import { lireMaSignature } from "@/lib/signatureImmo";
import EnTete from "../components/EnTete";
import MonCompteClient from "./MonCompteClient";

// Mon compte : la personne connectée, ses clés d'accès (lib/clesAcces.js)
// et sa signature enregistrée (lib/signatureImmo.js)
export default async function MonCompte() {
  const session = await obtenirSession();
  if (!session) redirect("/login");
  const developpeur = session.role === "DEVELOPPEUR";
  const [moi, cles, role, maSignature, voitEmployes] = await Promise.all([
    developpeur ? null : prisma.user.findUnique({ where: { id: session.id }, select: { nom: true, courriel: true } }),
    developpeur ? [] : listerCles(session.id),
    nomAffichageRole(session.role),
    lireMaSignature(session.id),
    aAccesSection(session, "employes"),
  ]);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <MonCompteClient
        moi={{ nom: moi?.nom || session.nom, courriel: moi?.courriel || null, role, developpeur, fiche: !developpeur && voitEmployes ? `/gerant/employes/${session.id}` : null }}
        cles={JSON.parse(JSON.stringify(cles))}
        maSignature={maSignature}
      />
    </div>
  );
}
