import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession } from "@/lib/auth";
import { bonEstVerrouille, MESSAGE_BON_VERROUILLE } from "@/lib/bons";

const TAILLE_MAX = 4 * 1024 * 1024; // caractères de la data URL (photo déjà réduite dans le navigateur)

export async function POST(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!session) return NextResponse.json({ erreur: "Non connecté." }, { status: 401 });
  if (await bonEstVerrouille(params.id)) {
    return NextResponse.json({ erreur: MESSAGE_BON_VERROUILLE }, { status: 409 });
  }

  const { problemeId, dataUrl } = await request.json().catch(() => ({}));
  if (!problemeId || !dataUrl) {
    return NextResponse.json({ erreur: "Données manquantes." }, { status: 400 });
  }
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(dataUrl) || dataUrl.length > TAILLE_MAX) {
    return NextResponse.json({ erreur: "Photo invalide ou trop lourde." }, { status: 400 });
  }

  // Note prototype → production : ici la photo (dataUrl base64) est stockée
  // directement en base pour la démo locale. En production, on l'enverrait
  // plutôt vers un stockage cloud (ex. S3) et on ne garderait que le lien.
  // Seul l'identifiant revient : renvoyer l'image (quelques centaines de
  // Ko en base64) gonflait chaque réponse pour rien — l'appelant ne s'en
  // sert pas, l'image se charge à part (GET …/photos/[photoId]) — et la
  // compression gzip de Next y accumulait des écouteurs « drain »
  // (MaxListenersExceededWarning dans les journaux de Railway).
  const photo = await prisma.photo.create({
    data: { url: dataUrl, problemeId, employeId: session.id },
    select: { id: true },
  });
  return NextResponse.json(photo);
}
