import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { obtenirInfosEntreprise } from "@/lib/config";
import { filtrerCommandes, VUES_COMMANDES, FILTRES_EN_COURS } from "@/lib/commandesVisuel";
import { genererPdfListeCommandes } from "@/lib/pdfListeCommandes";

const sansAccents = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// PDF de la liste des commandes de pièces, comme à l'écran :
// ?vue=encours|recues|annulees|toutes&etat=<sous-filtre des en cours>&q=<recherche>
export async function GET(request) {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "inventaire"))) return new Response(JSON.stringify({ erreur: "Accès refusé." }), { status: 403 });

  const params = new URL(request.url).searchParams;
  const vue = VUES_COMMANDES[params.get("vue")] ? params.get("vue") : "encours";
  const etat = vue === "encours" && FILTRES_EN_COURS[params.get("etat")] ? params.get("etat") : "";
  const recherche = String(params.get("q") || "").trim().slice(0, 80);

  const [toutes, { nomEntreprise }] = await Promise.all([
    prisma.commandeFournisseur.findMany({
      include: { fournisseur: { select: { nom: true } }, lignes: { select: { qteCommandee: true, qteRecue: true, coutUnitaire: true } } },
      orderBy: { creeLe: "desc" },
      take: 2000,
    }),
    obtenirInfosEntreprise(),
  ]);
  const maintenant = new Date();
  const q = sansAccents(recherche);
  const commandes = filtrerCommandes(toutes, { vue, etat }, maintenant)
    .filter((c) => !q || sansAccents(`${c.numero} ${c.fournisseur?.nom} ${c.note || ""}`).includes(q));

  const pdf = await genererPdfListeCommandes(commandes, { vue, etat, recherche, nomEntreprise, maintenant });
  return new Response(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="commandes-de-pieces-${maintenant.toISOString().slice(0, 10)}.pdf"`,
    },
  });
}
