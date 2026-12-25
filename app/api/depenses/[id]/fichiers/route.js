import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { MAX_FICHIERS } from "@/lib/comptesAPayerVisuel";
import { FICHIERS_EN_ORDRE, preparerFichierDepense } from "@/lib/fichiersDepense";

const erreur = (texte, status = 400) => NextResponse.json({ erreur: texte }, { status });

// Garde la facture du fournisseur avec la dépense : un ou plusieurs
// « fichier » (multipart/form-data), photo ou PDF. Aussi permis sur une
// facture payée ou venue d'un module : rien ne change dans les livres.
export async function POST(request, props) {
  const { id: depenseId } = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "fournisseurs"))) return erreur("Accès refusé.", 403);

  const formulaire = await request.formData().catch(() => null);
  const fichiers = (formulaire?.getAll("fichier") || []).filter((f) => typeof f !== "string");
  if (fichiers.length === 0) return erreur("Aucun fichier reçu.");
  const depense = await prisma.depense.findUnique({ where: { id: depenseId }, select: { _count: { select: { fichiers: true } } } });
  if (!depense) return erreur("Dépense introuvable.", 404);
  if (depense._count.fichiers + fichiers.length > MAX_FICHIERS) return erreur(`${MAX_FICHIERS} fichiers au maximum par facture.`);

  const prets = [];
  for (const f of fichiers) {
    const p = await preparerFichierDepense(f);
    if (p.erreur) return erreur(p.erreur);
    prets.push(p);
  }
  // Heures d'ajout décalées : les pages restent dans l'ordre où elles arrivent
  const maintenant = Date.now();
  await prisma.fichierDepense.createMany({ data: prets.map((p, i) => ({ ...p, depenseId, ajoutePar: session.nom, creeLe: new Date(maintenant + i) })) });
  return NextResponse.json({ fichiers: await prisma.fichierDepense.findMany({ where: { depenseId }, ...FICHIERS_EN_ORDRE }) });
}
