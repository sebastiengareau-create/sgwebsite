import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { adresseDeLaRequete } from "@/lib/adressePublique";
import { sessionAbonnements, refus, erreur, envoyerEntente, signerEntenteFournisseur, retirerSignatureFournisseur, origineRequete } from "@/lib/abonnements";

// { action: "envoyer", nom, courriel, message } : lien de signature envoyé au
// client (et retourné, à copier au besoin) ; { action: "annuler" } : le lien
// ne fonctionne plus ; { action: "signer", nom, signature | maSignature,
// consentement, retenir } : le fournisseur signe avant l'envoi ;
// { action: "retirerSignature" }
export async function POST(req, props) {
  const session = await sessionAbonnements();
  if (!session) return refus();
  const { id } = await props.params;
  const body = await req.json().catch(() => ({}));
  if (body.action === "annuler") {
    const e = await prisma.ententeAbonnement.findUnique({ where: { id } });
    if (!e) return erreur("Entente introuvable.", 404);
    if (e.statut === "SIGNEE") return erreur("Une entente signée ne s'annule pas.");
    await prisma.ententeAbonnement.update({ where: { id }, data: { statut: "ANNULEE", jeton: null } });
    return NextResponse.json({ ok: true });
  }
  if (body.action === "signer") {
    const r = await signerEntenteFournisseur(id, body, session, origineRequete(req));
    if (r.erreur) return erreur(r.erreur);
    return NextResponse.json({ ok: true });
  }
  if (body.action === "retirerSignature") {
    const r = await retirerSignatureFournisseur(id);
    if (r.erreur) return erreur(r.erreur);
    return NextResponse.json({ ok: true });
  }
  if (body.action !== "envoyer") return erreur("Action inconnue.");
  try {
    const r = await envoyerEntente(id, { nom: body.nom, courriel: body.courriel, message: body.message, envoyePar: session.nom, base: await adresseDeLaRequete() });
    if (r.erreur) return erreur(r.erreur);
    return NextResponse.json({ ok: true, lien: r.lien, envoye: r.envoye, a: r.a });
  } catch (e) {
    return erreur(`Envoi refusé par le service de courriel : ${e.message}`, 502);
  }
}

// Retire un brouillon ou une entente annulée ou refusée
export async function DELETE(req, props) {
  if (!(await sessionAbonnements())) return refus();
  const { id } = await props.params;
  const e = await prisma.ententeAbonnement.findUnique({ where: { id } });
  if (!e) return erreur("Entente introuvable.", 404);
  if (["ENVOYEE", "SIGNEE"].includes(e.statut)) return erreur("Annulez d'abord la demande de signature ; une entente signée reste au dossier.");
  await prisma.ententeAbonnement.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
