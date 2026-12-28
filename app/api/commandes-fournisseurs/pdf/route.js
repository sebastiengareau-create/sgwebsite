import { obtenirSession, aAccesSection } from "@/lib/auth";
import { obtenirInfosEntreprise } from "@/lib/config";
import { filtrerCommandes, motsCommande, VUES_COMMANDES, FILTRES_EN_COURS } from "@/lib/commandesVisuel";
import { genererPdfListeCommandes } from "@/lib/pdfListeCommandes";
import { correspondRecherche } from "@/lib/recherche";
import { listerCommandes } from "@/lib/tableauCommandes";

// PDF de la liste des commandes de pièces, comme à l'écran :
// ?vue=encours|recues|annulees|toutes&etat=<sous-filtre des en cours>&q=<recherche>
export async function GET(request) {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "inventaire"))) return new Response(JSON.stringify({ erreur: "Accès refusé." }), { status: 403 });

  const params = new URL(request.url).searchParams;
  const vue = VUES_COMMANDES[params.get("vue")] ? params.get("vue") : "encours";
  const etat = vue === "encours" && FILTRES_EN_COURS[params.get("etat")] ? params.get("etat") : "";
  const recherche = String(params.get("q") || "").trim().slice(0, 80);

  const [{ commandes: toutes }, { nomEntreprise }] = await Promise.all([
    listerCommandes(2000),
    obtenirInfosEntreprise(),
  ]);
  const maintenant = new Date();
  const commandes = filtrerCommandes(toutes, { vue, etat }, maintenant).filter((c) => !recherche || correspondRecherche(recherche, ...motsCommande(c)));

  const pdf = await genererPdfListeCommandes(commandes, { vue, etat, recherche, nomEntreprise, maintenant });
  return new Response(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="commandes-de-pieces-${maintenant.toISOString().slice(0, 10)}.pdf"`,
    },
  });
}
