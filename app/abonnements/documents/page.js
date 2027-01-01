import EnTete from "../../components/EnTete";
import { aujourdhuiQuebec } from "@/lib/abonnementsCalculs";
import { contexteDepenses } from "@/lib/abonnements";
import { listerDocuments } from "@/lib/abonnementsEnvois";
import { courrielConfigure } from "@/lib/courrielDocuments";
import { exigerAccesAbo, simple } from "../acces";
import DocumentsClient from "./DocumentsClient";

// Bibliothèque de PDF explicatifs à envoyer aux clients des abonnements
export default async function DocumentsAbonnements() {
  const session = await exigerAccesAbo();
  const [documents, contexte] = await Promise.all([listerDocuments(), contexteDepenses()]);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <DocumentsClient {...simple({ documents, clients: contexte.clients, courriel: courrielConfigure(), aujourdhui: aujourdhuiQuebec() })} />
    </div>
  );
}
