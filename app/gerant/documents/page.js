import { redirect } from "next/navigation";
import { obtenirSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assurerModelesDocuments } from "@/lib/documents";
import { destinatairesPermis } from "@/lib/documentsServeur";
import { obtenirInfosEntreprise } from "@/lib/config";
import { momentQuebec } from "@/lib/immobilierVisuel";
import EnTete from "../../components/EnTete";
import DocumentsClient from "./DocumentsClient";

// ?pour=<id>&destinataire=EMPLOYE|CLIENT : venu de la fiche d'un employé ou
// d'un client — seuls ses modèles sont offerts, et « Rédiger » le choisit déjà
export default async function Documents(props) {
  const searchParams = await props.searchParams;
  const session = await obtenirSession();
  if (!session) redirect("/login");
  let permis = await destinatairesPermis(session);
  if (permis.length === 0) redirect("/gerant");

  let pour = null;
  if (typeof searchParams?.pour === "string" && permis.includes(searchParams.destinataire)) {
    const fiche = searchParams.destinataire === "EMPLOYE"
      ? await prisma.user.findUnique({ where: { id: searchParams.pour }, select: { id: true, nom: true } })
      : await prisma.client.findUnique({ where: { id: searchParams.pour }, select: { id: true, nom: true } });
    if (fiche) {
      pour = fiche;
      permis = [searchParams.destinataire];
    }
  }

  await assurerModelesDocuments(prisma);
  // Historique de la dernière année, sans les destinataires ni le texte :
  // l'usage de chaque modèle et les courriels du mois (lib/documentsVisuel.js)
  const ilYaUnAn = new Date(Date.now() - 366 * 86400000);
  const [modeles, envois, entreprise] = await Promise.all([
    prisma.modeleDocument.findMany({ where: { destinataire: { in: permis } }, orderBy: { nom: "asc" } }),
    prisma.envoiCourrielDocument.findMany({
      where: { destinataire: { in: permis }, creeLe: { gte: ilYaUnAn } },
      select: { modeleNom: true, destinataire: true, groupe: true, nbEnvoyes: true, nbEchecs: true, creeLe: true },
      orderBy: { creeLe: "desc" },
    }),
    obtenirInfosEntreprise(),
  ]);

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <DocumentsClient
        modeles={modeles} destinataires={permis} pour={pour} envois={envois} nomEntreprise={entreprise.nomEntreprise}
        // En-tête illustré : ciel du moment au Québec, salutation par le prénom
        visuel={{ ...momentQuebec(), prenom: (session.nom || "").trim().split(/\s+/)[0] || "" }}
      />
    </div>
  );
}
