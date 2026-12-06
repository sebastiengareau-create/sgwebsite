import { prisma } from "@/lib/prisma";
import { aAccesSection } from "@/lib/auth";
import { moduleComptabiliteActif } from "@/lib/comptabilite";
import { lireLienCompta, dernierResultatCompta, etatLienCompta } from "@/lib/immobilierCompta";
import EnTete from "../../components/EnTete";
import { exigerAccesImmo, simple } from "../acces";
import { partSuggeree } from "@/lib/taxesTravaux";
import ComptabiliteClient from "./ComptabiliteClient";

export default async function ComptabiliteImmo() {
  const session = await exigerAccesImmo();
  const [reglages, dernier, etat, tresorerie, moduleCompta, acces] = await Promise.all([
    lireLienCompta(), dernierResultatCompta(), etatLienCompta(),
    prisma.compteTresorerie.findMany({ where: { actif: true }, select: { id: true, nom: true, compte: { select: { numero: true } } }, orderBy: [{ ordre: "asc" }, { nom: "asc" }] }),
    moduleComptabiliteActif(), aAccesSection(session, "comptabilite"),
  ]);
  // Part récupérable suggérée de chaque immeuble : part des loyers de ses
  // locaux commerciaux (baux actifs), sinon de leur nombre
  const immeubles = (await prisma.immeubleImmo.findMany({
    select: { id: true, nom: true, logements: { select: { type: true, baux: { where: { statut: "ACTIF" }, select: { loyer: true } } } } },
    orderBy: { nom: "asc" },
  })).map((i) => ({ id: i.id, nom: i.nom, suggestion: partSuggeree(i.logements.map((l) => ({ type: l.type, loyer: l.baux.reduce((t, b) => t + (b.loyer || 0), 0) }))) }));
  const numeros = Object.values(reglages.comptes || {});
  const comptes = numeros.length ? await prisma.compte.findMany({ where: { numero: { in: numeros } }, select: { numero: true, nom: true }, orderBy: { numero: "asc" } }) : [];
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <ComptabiliteClient {...simple({ reglages, dernier, etat, tresorerie, moduleCompta, acces, comptes, immeubles })} />
    </div>
  );
}
