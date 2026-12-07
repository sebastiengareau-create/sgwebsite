import { donneesFil } from "@/lib/memos";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { comptesDesUnites } from "@/lib/copropriete";
import { momentQuebec } from "@/lib/immobilierVisuel";
import EnTete from "../../../components/EnTete";
import { exigerAccesCopro, simple } from "../../acces";
import UniteClient from "./UniteClient";

export default async function FicheUnite(props) {
  const { id } = await props.params;
  const session = await exigerAccesCopro();
  const [unite, batiments, coproprietaires] = await Promise.all([
    prisma.uniteCopro.findUnique({
      where: { id },
      include: {
        batiment: { select: { id: true, nom: true, nbEtages: true, adresse: true } },
        proprietes: { include: { coproprietaire: { select: { id: true, nom: true, courriel: true, telephone: true, mobiliteReduite: true, besoinsParticuliers: true, clesMagnetiques: true } } }, orderBy: [{ dateFin: { sort: "desc", nulls: "first" } }, { dateDebut: "desc" }] },
        occupants: { orderBy: [{ dateFin: { sort: "desc", nulls: "first" } }, { dateDebut: "desc" }] },
        espaces: { orderBy: [{ type: "asc" }, { numero: "asc" }] },
        charges: { orderBy: { date: "asc" } },
        paiements: { orderBy: { date: "asc" } },
        demandes: { select: { id: true, numero: true, titre: true, statut: true, priorite: true, creeLe: true }, orderBy: { creeLe: "desc" } },
        travaux: { select: { id: true, numero: true, titre: true, statut: true, coutReel: true, coutEstime: true, dateFin: true, creeLe: true, fournisseur: { select: { nom: true } } }, orderBy: { creeLe: "desc" } },
        documents: { select: { id: true, titre: true, categorie: true, date: true, visibilite: true, nom: true, taille: true, creeLe: true }, orderBy: { creeLe: "desc" } },
      },
    }),
    prisma.batimentCopro.findMany({ select: { id: true, nom: true }, orderBy: { nom: "asc" } }),
    prisma.coproprietaireCopro.findMany({ select: { id: true, nom: true }, orderBy: { nom: "asc" } }),
  ]);
  if (!unite) notFound();
  const suggeres = [
    ...unite.proprietes.filter((p) => !p.dateFin).map((p) => ({ type: "COPROPRIETAIRE", cibleId: p.coproprietaireId })),
    ...unite.occupants.filter((o) => !o.dateFin && o.type !== "PROPRIETAIRE").map((o) => ({ type: "OCCUPANT", cibleId: o.id })),
  ];
  // En-tête : la façade de son bâtiment, une fenêtre par unité de la couleur
  // de son état, la sienne marquée d'un 📍 (lib/coproprieteVisuel.js)
  const [memos, voisines, demandesOuvertes] = await Promise.all([
    donneesFil("COPRO", { type: "UNITE", id }, session, { suggeres }),
    prisma.uniteCopro.findMany({ where: { batimentId: unite.batimentId }, select: { id: true, numero: true, type: true, etage: true, batimentId: true, _count: { select: { proprietes: { where: { dateFin: null } } } } } }),
    prisma.demandeCopro.groupBy({ by: ["uniteId"], where: { statut: { in: ["NOUVELLE", "ACCEPTEE", "EN_COURS"] }, uniteId: { not: null }, unite: { batimentId: unite.batimentId } }, _count: true }),
  ]);
  const comptes = await comptesDesUnites({ uniteId: { in: voisines.map((u) => u.id) } });
  const facade = {
    unites: voisines.map((u) => ({ ...u, proprietaires: u._count.proprietes, enRetard: comptes[u.id]?.enRetard || 0, demandes: demandesOuvertes.find((d) => d.uniteId === u.id)?._count || 0 })),
    visuel: momentQuebec(),
  };
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <UniteClient {...simple({ unite, batiments, coproprietaires, memos, facade })} courriel={Boolean(process.env.RESEND_API_KEY)} />
    </div>
  );
}
