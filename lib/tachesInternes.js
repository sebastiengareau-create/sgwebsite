// Tâches internes (temps non facturable : nettoyage, formation… ; à la
// Ferme, soins du troupeau, foins, entretien des bâtiments), pointées à
// l'horodateur. Elles se gèrent dans Paramètres → Tâches internes ; quand
// Paramètres est retiré de l'installation (sectionsRetirees du profil,
// lib/client.js) mais que l'horodateur reste — la Ferme —, elles se gèrent
// dans Employés.
import { prisma } from "./prisma";
import { sectionRetiree } from "./client";
import { dateAujourdhuiQuebec, limitesMoisQuebec } from "./temps";

export const tachesInternesDansEmployes = () => sectionRetiree("parametres") && !sectionRetiree("horodateur");

// Toutes les tâches internes, avec leurs heures et leur coût ce mois-ci
// (heures × coût horaire du garage) — reflète les poinçons ajustés dans
// Productivité par employés
export async function tachesInternesDuMois(coutHoraire) {
  const [an, mois] = dateAujourdhuiQuebec().split("-").map(Number);
  const { debut, fin } = limitesMoisQuebec(an, mois);
  const [taches, entrees, parametreCout] = await Promise.all([
    prisma.tacheInterne.findMany({ orderBy: { creeLe: "asc" } }),
    prisma.entreeTempsInterne.findMany({
      where: { fin: { not: null }, debut: { gte: debut, lte: fin } },
      select: { tacheInterneId: true, debut: true, fin: true },
    }),
    coutHoraire === undefined ? prisma.parametre.findUnique({ where: { cle: "cout_horaire_mecanicien" } }) : null,
  ]);
  const cout = coutHoraire ?? Number(parametreCout?.valeur || 95);
  const heuresParTache = new Map();
  for (const e of entrees) heuresParTache.set(e.tacheInterneId, (heuresParTache.get(e.tacheInterneId) || 0) + (e.fin - e.debut) / 3600000);
  return taches.map((t) => {
    const heuresMois = heuresParTache.get(t.id) || 0;
    return { ...t, heuresMois, coutMois: heuresMois * cout };
  });
}
