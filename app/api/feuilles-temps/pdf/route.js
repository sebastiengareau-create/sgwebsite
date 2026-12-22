import { obtenirSession } from "@/lib/auth";
import { obtenirInfosEntreprise } from "@/lib/config";
import { accesFeuillesTemps, chargerFeuillesTemps } from "@/lib/quarts";
import { genererPdfFeuillesTemps } from "@/lib/pdfFeuillesTemps";

const FORMAT = /^\d{4}-\d{2}-\d{2}$/;

// Rapport de temps pour la paie, en PDF : ?debut=AAAA-MM-JJ&fin=AAAA-MM-JJ
// [&vue=sommaire] (sommaire de l'équipe seul ; sinon le rapport détaillé)
// — sommaire de l'équipe, détail et total de chaque employé (lib/pdfFeuillesTemps.js).
export async function GET(request) {
  const session = await obtenirSession();
  if (!(await accesFeuillesTemps(session))) return new Response(JSON.stringify({ erreur: "Accès refusé." }), { status: 403 });
  const parametres = new URL(request.url).searchParams;
  const debut = parametres.get("debut") || "";
  const fin = parametres.get("fin") || "";
  if (!FORMAT.test(debut) || !FORMAT.test(fin) || fin < debut) {
    return new Response(JSON.stringify({ erreur: "Période invalide." }), { status: 400 });
  }

  const detail = parametres.get("vue") !== "sommaire";
  const [donnees, { nomEntreprise }] = await Promise.all([chargerFeuillesTemps(debut, fin), obtenirInfosEntreprise()]);
  const pdf = await genererPdfFeuillesTemps(donnees, { debut, fin, nomEntreprise, detail });
  return new Response(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="rapport-de-temps${detail ? "" : "-sommaire"}-${debut}-au-${fin}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
