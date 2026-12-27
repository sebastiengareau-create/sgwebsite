// Préparer une paie (page Paie, app/gerant/paie) : pour chaque employé actif,
// ce qui entrerait dans le calcul d'une période — heures, congés fériés, prime
// de sa feuille de temps, vacances accumulées —, et s'il est déjà payé pour ces
// dates. Le calcul lui-même : calculerPaiePourEmploye (lib/paie.js), le même
// qu'à la création de la paie. Rien n'est enregistré ici.

import { ROLES_VALIDES } from "./auth";
import { calculerPaiePourEmploye } from "./paie";
import { prisma } from "./prisma";
import { quartsActif } from "./quarts";

const r2 = (n) => Math.round((n || 0) * 100) / 100;
const midi = (cle) => new Date(`${cle}T12:00:00Z`);
const PAR_LOT = 4; // employés calculés en même temps

// Primes inscrites aux feuilles de temps de cette période, telles quelles :
// { employeId: montant }. Elles entrent dans la paie comme un boni
export async function primesFeuilles(debut, fin) {
  if (!(await quartsActif())) return {};
  const periode = await prisma.periodeTemps.findUnique({ where: { debut_fin: { debut, fin } }, select: { primes: true } });
  return Object.fromEntries(Object.entries(periode?.primes || {}).map(([id, m]) => [id, r2(Number(m))]).filter(([, m]) => m > 0));
}

// Vacances accumulées qu'il reste à verser à chacun (paies versées
// seulement) : Map employeId → montant
export async function soldesVacances() {
  const sommes = await prisma.paie.groupBy({ by: ["employeId", "typePaie"], where: { statut: "VERSEE" }, _sum: { vacancesAccumulees: true, salaireBrut: true } });
  const soldes = new Map();
  for (const s of sommes) soldes.set(s.employeId, (soldes.get(s.employeId) || 0) + (s.typePaie === "VACANCES" ? -(s._sum.salaireBrut || 0) : s._sum.vacancesAccumulees || 0));
  return new Map([...soldes].map(([id, m]) => [id, Math.max(0, r2(m))]));
}

// → [{ employeId, erreur, salaire, annuel, taux, tauxGlobal, normales, enPlus,
// feries, heures (le tout), noms des fériés, prime, solde, dernierNet, deja
// (numéro de la paie qui couvre déjà ces dates), approuvee, horaire }]
export async function preparerPaie({ debut, fin, versement }) {
  const quarts = await quartsActif();
  const [employes, periode, deja, dernieres, primes, soldes] = await Promise.all([
    prisma.user.findMany({ where: { actif: true, role: { in: ROLES_VALIDES } }, select: { id: true, role: true, typeRemuneration: true, tauxHoraireEmploye: true, salaireAnnuel: true }, orderBy: { nom: "asc" } }),
    // Une période approuvée qui couvre ces dates
    quarts ? prisma.periodeTemps.findFirst({ where: { statut: "VERROUILLEE", debut: { lte: debut }, fin: { gte: fin } }, select: { id: true } }) : null,
    prisma.paie.findMany({ where: { typePaie: "REGULIERE", statut: { in: ["BROUILLON", "VERSEE"] }, periodeDebut: { lte: midi(fin) }, periodeFin: { gte: midi(debut) } }, select: { employeId: true, lot: { select: { numero: true } } } }),
    prisma.paie.findMany({ where: { typePaie: "REGULIERE", statut: "VERSEE" }, orderBy: { periodeFin: "desc" }, distinct: ["employeId"], select: { employeId: true, salaireNet: true } }),
    primesFeuilles(debut, fin),
    soldesVacances(),
  ]);
  const lignes = [];
  for (let i = 0; i < employes.length; i += PAR_LOT) {
    lignes.push(...await Promise.all(employes.slice(i, i + PAR_LOT).map(async (e) => {
      const r = await calculerPaiePourEmploye(e.id, { periodeDebut: debut, periodeFin: fin, dateVersement: midi(versement), typePaie: "REGULIERE" });
      const salaire = e.typeRemuneration === "SALAIRE", feries = (r.feries || []).filter((f) => f.heures > 0), hFeries = feries.reduce((t, f) => t + f.heures, 0);
      return {
        employeId: e.id, erreur: r.erreur || null, salaire, annuel: salaire ? e.salaireAnnuel || 0 : null, taux: salaire ? null : e.tauxHoraireEmploye || null, tauxGlobal: !salaire && !e.tauxHoraireEmploye,
        normales: r2(r.heuresTravaillees), enPlus: r2(r.heuresSupplementaires), feries: r2(hFeries), nomsFeries: feries.map((f) => f.nom),
        heures: r2((r.heuresTravaillees || 0) + (r.heuresSupplementaires || 0) + hFeries), prime: primes[e.id] || 0, solde: soldes.get(e.id) || 0,
        dernierNet: dernieres.find((p) => p.employeId === e.id)?.salaireNet ?? null, deja: deja.find((p) => p.employeId === e.id)?.lot?.numero || (deja.some((p) => p.employeId === e.id) ? "une autre paie" : null),
        approuvee: !!periode, horaire: !quarts && !salaire && e.role !== "MECANICIEN",
      };
    })));
  }
  return lignes;
}
