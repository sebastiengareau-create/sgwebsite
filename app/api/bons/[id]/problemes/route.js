import { NextResponse, after } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { bonEstVerrouille, MESSAGE_BON_VERROUILLE } from "@/lib/bons";
import { notifier, employesDuBon } from "@/lib/notifications";
import { ORDRE_TACHES, ordreDesLignes } from "@/lib/ordreTaches";
import { estLignePieceSoumission } from "@/lib/piecesSoumission";

export async function POST(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "operations"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }
  if (await bonEstVerrouille(params.id)) {
    return NextResponse.json({ erreur: MESSAGE_BON_VERROUILLE }, { status: 409 });
  }

  const { description } = await request.json();
  if (!description?.trim()) {
    return NextResponse.json({ erreur: "Description requise." }, { status: 400 });
  }

  const probleme = await prisma.probleme.create({
    data: { description: description.trim(), bonId: params.id },
  });
  after(async () => {
    const bon = await prisma.bonTravail.findUnique({ where: { id: params.id }, select: { numero: true, client: { select: { nom: true } } } });
    await notifier("BON_MODIFIE", {
      employeIds: await employesDuBon(params.id),
      sauf: [session.id],
      titre: `🔧 Tâche ajoutée — bon #${bon.numero}`,
      corps: `${bon.client.nom} · ${probleme.description}`,
      url: `/bons/${params.id}`,
    });
  });
  return NextResponse.json(probleme);
}

// Nouvel ordre des tâches du bon (flèches ▲ ▼ de la fiche du bon) :
// { taches: [ids dans le nouvel ordre] } — toutes les tâches du bon, sans
// les lignes de pièces, qui gardent leur place (lib/ordreTaches.js)
export async function PUT(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "operations"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }
  if (await bonEstVerrouille(params.id)) {
    return NextResponse.json({ erreur: MESSAGE_BON_VERROUILLE }, { status: 409 });
  }

  const { taches } = await request.json().catch(() => ({}));
  if (!Array.isArray(taches) || !taches.every((id) => typeof id === "string")) {
    return NextResponse.json({ erreur: "Ordre des tâches manquant." }, { status: 400 });
  }
  const lignes = await prisma.probleme.findMany({
    where: { bonId: params.id },
    orderBy: ORDRE_TACHES,
    select: { id: true, categorieRevenu: true },
  });
  const idsTaches = new Set(lignes.filter((l) => !estLignePieceSoumission(l)).map((l) => l.id));
  const ordre = ordreDesLignes(lignes.map((l) => l.id), taches, (id) => idsTaches.has(id));
  if (!ordre) {
    return NextResponse.json({ erreur: "Les tâches du bon ont changé — recharge la page." }, { status: 409 });
  }
  await prisma.$transaction(ordre.map(({ id, ordre: o }) => prisma.probleme.update({ where: { id }, data: { ordre: o } })));
  return NextResponse.json({ ok: true });
}
