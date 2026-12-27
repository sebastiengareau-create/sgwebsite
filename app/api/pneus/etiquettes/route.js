import { prisma } from "@/lib/prisma";
import { obtenirSession } from "@/lib/auth";
import { obtenirInfosEntreprise } from "@/lib/config";
import { origineAppli } from "@/lib/origine";
import { libelleVehicule } from "@/lib/vehicules";
import { refusPneus, urlJeu } from "@/lib/pneus";
import { genererPdfEtiquettesPneus } from "@/lib/pdfEtiquettesPneus";
import { FORMATS_ETIQUETTES_PNEUS, JANTES, libelleJeu } from "@/lib/pneusCalculs";

const MAX_JEUX = 60;

// Étiquettes (PDF) d'un jeu (jeuId) ou de plusieurs (jeuIds), une par pneu,
// avec un QR vers sa fiche. { copies (un seul jeu : sinon, son nombre de
// pneus), format, depart, origine }
export async function POST(request) {
  const session = await obtenirSession();
  const refus = await refusPneus(session);
  if (refus) return Response.json({ erreur: refus.erreur }, { status: refus.status });
  const { jeuId, jeuIds, copies, format, depart, origine } = await request.json().catch(() => ({}));
  if (!FORMATS_ETIQUETTES_PNEUS.some((f) => f.code === format)) return Response.json({ erreur: "Format d'étiquette inconnu." }, { status: 400 });
  const ids = Array.isArray(jeuIds) ? jeuIds.map(String) : [String(jeuId || "")];
  if (ids.length > MAX_JEUX) return Response.json({ erreur: `${MAX_JEUX} jeux au plus à la fois.` }, { status: 400 });

  const [jeux, { nomEntreprise }] = await Promise.all([
    prisma.jeuPneus.findMany({ where: { id: { in: ids } }, orderBy: { numero: "asc" }, include: { client: { select: { nom: true } }, vehicule: true } }),
    obtenirInfosEntreprise(),
  ]);
  if (!jeux.length) return Response.json({ erreur: "Jeu de pneus introuvable." }, { status: 404 });
  const base = origineAppli(request, origine);

  const etiquettes = jeux.flatMap((jeu) => {
    const nombre = Math.min(12, Math.max(1, Math.floor((ids.length === 1 && Number(copies)) || jeu.quantite)));
    const vehicule = jeu.vehicule ? [libelleVehicule(jeu.vehicule), jeu.vehicule.plaque].filter(Boolean).join(" · ") : null;
    return Array.from({ length: nombre }, (_, i) => ({
      contenuQr: urlJeu(base, jeu.id),
      entete: nomEntreprise,
      titre: `${jeu.numero} · ${jeu.client.nom}`,
      details: [vehicule, `${libelleJeu(jeu)} · ${JANTES[jeu.jantes] || ""}`, jeu.marque && [jeu.marque, jeu.modele].filter(Boolean).join(" ")],
      pied: `${jeu.emplacement ? `Emplacement ${jeu.emplacement} · ` : ""}pneu ${i + 1} de ${nombre}`,
    }));
  });
  const pdf = await genererPdfEtiquettesPneus(etiquettes, format, depart);
  return new Response(pdf, { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="etiquettes-${jeux.length === 1 ? jeux[0].numero : "pneus"}.pdf"` } });
}
