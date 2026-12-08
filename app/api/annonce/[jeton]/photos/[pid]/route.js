import { photoAnnonce } from "@/lib/relocation";
import { reponseImage } from "@/lib/relocationImage";

// Photo d'une annonce en ligne (page publique)
export async function GET(request, { params }) {
  const { jeton, pid } = await params;
  return reponseImage(await photoAnnonce({ jeton }, pid));
}
