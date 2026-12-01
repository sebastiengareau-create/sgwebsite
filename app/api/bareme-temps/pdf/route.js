import { obtenirSession, aAccesSection } from "@/lib/auth";
import { obtenirInfosEntreprise } from "@/lib/config";
import { historiqueTemps } from "@/lib/baremeTempsDonnees";
import { typesDeTravaux } from "@/lib/baremeTemps";
import { genererPdfBareme } from "@/lib/pdfBareme";

const sansAccents = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// PDF du barème de l'atelier, comme la page : ?q=<recherche>
export async function GET(request) {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "operations"))) return new Response(JSON.stringify({ erreur: "Accès refusé." }), { status: 403 });

  const recherche = String(new URL(request.url).searchParams.get("q") || "").trim().slice(0, 80);
  const [historique, { nomEntreprise }] = await Promise.all([historiqueTemps(), obtenirInfosEntreprise()]);
  const q = sansAccents(recherche);
  const types = typesDeTravaux(historique)
    .filter((t) => !q || sansAccents(t.libelle).includes(q) || t.exemples.some((x) => sansAccents(x.description).includes(q)));

  const maintenant = new Date();
  const pdf = await genererPdfBareme(types, { nbTravaux: historique.length, recherche, nomEntreprise, maintenant });
  return new Response(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="bareme-atelier-${maintenant.toISOString().slice(0, 10)}.pdf"`,
    },
  });
}
