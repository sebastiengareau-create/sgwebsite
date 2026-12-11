import { NextResponse } from "next/server";
import { sessionAbonnements, refus, erreur } from "@/lib/abonnements";
import { listerDocuments, ajouterDocument } from "@/lib/abonnementsEnvois";

// Bibliothèque de PDF à envoyer aux clients (lib/abonnementsEnvois.js)
export async function GET() {
  if (!(await sessionAbonnements())) return refus();
  return NextResponse.json({ documents: await listerDocuments() });
}

// Nouveau document : FormData { fichier (PDF), titre, description }
export async function POST(req) {
  const session = await sessionAbonnements();
  if (!session) return refus();
  const formulaire = await req.formData().catch(() => null);
  if (!formulaire) return erreur("Formulaire illisible.");
  const r = await ajouterDocument(formulaire, session.nom);
  if (r.erreur) return erreur(r.erreur, r.status);
  return NextResponse.json({ ok: true, id: r.document.id });
}
