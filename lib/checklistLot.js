// Checklist de traitement d'un lot de paie — même esprit que
// lib/checklistFermeture.js : seuls les items bloquants comptent dans le
// pourcentage, les items informatifs sont affichés à titre indicatif.
const { prisma } = require("./prisma");
const { tauxPourAnnee, anneeQuebec, lireTauxEmployeur, exemptionsEmploye, CLE_CONGE_PAQUES } = require("./paie");
const { tauxVacancesApplique, TAUX_LEGAL_ANCIENNETE } = require("./vacances");
const { joursFeriesEntre } = require("./joursFeries");

const HEURES_MAX_RAISONNABLE = 90; // sur une période typique de 2 semaines
const HEURES_MIN_RAISONNABLE = 1;
const ECART_SIGNIFICATIF = 0.4; // 40 %

// `paies` doit inclure la relation `employe` (include: { employe: true }).
// `ids` : les paies visées par un item, pour les montrer une par une (page
// Paie, lib/tableauPaie.js) ; `details` : ce qu'il faut pour le dire.
async function obtenirChecklistLot(paies) {
  const blocages = [];
  const informatifs = [];

  const negatives = paies.filter((p) => p.salaireNet < 0);
  blocages.push({
    cle: "salaire_net_negatif",
    label: "Aucun salaire net négatif",
    ok: negatives.length === 0,
    ids: negatives.map((p) => p.id),
    detail: negatives.length > 0 ? `${negatives.length} employé(s) avec un salaire net négatif` : null,
  });

  const sansRemuneration = paies.filter((p) => p.salaireBrut <= 0);
  blocages.push({
    cle: "sans_remuneration",
    label: "Tous les employés ont une rémunération",
    ok: sansRemuneration.length === 0,
    ids: sansRemuneration.map((p) => p.id),
    detail: sansRemuneration.length > 0 ? `${sansRemuneration.length} employé(s) sans salaire brut (retire-les du lot si ce n'est pas voulu)` : null,
  });

  if (paies.length > 0 && paies[0].typePaie === "VACANCES") {
    const insuffisantes = [], soldes = {};
    for (const p of paies) {
      const accumule = await prisma.paie.aggregate({ where: { employeId: p.employeId, statut: "VERSEE", typePaie: "REGULIERE" }, _sum: { vacancesAccumulees: true } });
      const dejaVerse = await prisma.paie.aggregate({ where: { employeId: p.employeId, statut: "VERSEE", typePaie: "VACANCES", id: { not: p.id } }, _sum: { salaireBrut: true } });
      const solde = Math.max(0, (accumule._sum.vacancesAccumulees || 0) - (dejaVerse._sum.salaireBrut || 0));
      if (p.salaireBrut > solde + 0.01) { insuffisantes.push(p); soldes[p.id] = Math.round(solde * 100) / 100; }
    }
    blocages.push({
      cle: "vacances_insuffisantes",
      label: "Montants de vacances couverts par le solde accumulé",
      ok: insuffisantes.length === 0,
      ids: insuffisantes.map((p) => p.id),
      details: soldes,
      detail: insuffisantes.length > 0 ? `${insuffisantes.length} employé(s) dont le montant dépasse le solde de vacances disponible` : null,
    });
  }

  // Paie de vacances traitée comme le salaire de la période, alors que
  // l'employé a aussi une paie régulière pour ces dates : ses vacances
  // s'ajoutent probablement à son salaire
  if (paies.length > 0 && paies[0].typePaie === "VACANCES") {
    const enDouble = [];
    for (const p of paies.filter((x) => !x.vacancesForfaitaire)) {
      const reguliere = await prisma.paie.findFirst({
        where: { employeId: p.employeId, typePaie: "REGULIERE", statut: { in: ["BROUILLON", "VERSEE"] }, periodeDebut: { lte: p.periodeFin }, periodeFin: { gte: p.periodeDebut } },
        select: { id: true },
      });
      if (reguliere) enDouble.push(p);
    }
    if (enDouble.length > 0) {
      informatifs.push({ cle: "vacances_en_plus", label: "A aussi une paie régulière pour ces dates — coche « Versées en plus du salaire » si aucun congé n'est pris", valeur: enDouble.map((p) => p.employe.nom).join(", "), ids: enDouble.map((p) => p.id) });
    }
  }

  const heuresInhabituelles = paies.filter((p) => p.heuresTravaillees > 0 && (p.heuresTravaillees > HEURES_MAX_RAISONNABLE || p.heuresTravaillees < HEURES_MIN_RAISONNABLE));
  if (heuresInhabituelles.length > 0) {
    informatifs.push({ cle: "heures_inhabituelles", label: "Heures inhabituelles", valeur: heuresInhabituelles.map((p) => p.employe.nom).join(", "), ids: heuresInhabituelles.map((p) => p.id) });
  }

  // Taux horaire global des Paramètres (le coût horaire du garage) utilisé
  // comme salaire, faute de taux dans la fiche — à confirmer d'un coup d'œil
  const auTauxGlobal = paies.filter((p) => p.typePaie !== "VACANCES" && p.employe.typeRemuneration !== "SALAIRE" && !p.employe.tauxHoraireEmploye);
  if (auTauxGlobal.length > 0) {
    const parametreTaux = await prisma.parametre.findUnique({ where: { cle: "cout_horaire_mecanicien" } });
    informatifs.push({
      cle: "taux_global",
      label: `Payé au taux global des Paramètres (${Number(parametreTaux?.valeur) || 0} $/h), sans taux dans la fiche`,
      valeur: auTauxGlobal.map((p) => p.employe.nom).join(", "),
      ids: auTauxGlobal.map((p) => p.id),
      details: { taux: Number(parametreTaux?.valeur) || 0 },
    });
  }

  // Année de versement sans table de taux (lib/paie.js, TAUX_PAR_ANNEE)
  for (const annee of new Set(paies.map((p) => anneeQuebec(p.dateVersement || p.periodeFin)))) {
    const { tauxAJour, anneeTaux, aConfirmer } = tauxPourAnnee(annee);
    const manquants = Object.values(aConfirmer || {});
    if (!tauxAJour && anneeTaux === annee) {
      // Table de l'année en partie publiée : ce qui reprend encore l'année d'avant
      informatifs.push({ cle: `taux_annee_${annee}`, label: `Taux de ${annee} incomplets dans le logiciel`, valeur: `pas encore publiés, repris de ${annee - 1} : ${manquants.join(", ")}` });
    } else if (!tauxAJour) {
      informatifs.push({ cle: `taux_annee_${annee}`, label: `Taux de ${annee} pas encore dans le logiciel`, valeur: `calculé avec ceux de ${anneeTaux} — les taux de ${annee} restent à ajouter` });
    }
  }

  // Vacances selon l'ancienneté (lib/vacances.js) : 6 % dès l'année de
  // référence où l'employé atteint 3 ans ; sans date d'embauche, le taux de
  // la fiche seulement
  const regulieres = paies.filter((p) => p.typePaie !== "VACANCES");
  const aSixPourcent = regulieres.filter((p) => tauxVacancesApplique(p.employe, p.periodeFin).selonAnciennete);
  if (aSixPourcent.length > 0) {
    informatifs.push({ cle: "vacances_anciennete", label: `Vacances à ${TAUX_LEGAL_ANCIENNETE} % selon l'ancienneté (3 ans de service)`, valeur: aSixPourcent.map((p) => p.employe.nom).join(", ") });
  }
  const sansEmbauche = regulieres.filter((p) => !p.employe.dateEmbauche && !(p.employe.tauxVacances >= TAUX_LEGAL_ANCIENNETE));
  if (sansEmbauche.length > 0) {
    informatifs.push({ cle: "vacances_sans_embauche", label: "Date d'embauche manquante : vacances au taux de la fiche, sans le 6 % après 3 ans", valeur: sansEmbauche.map((p) => p.employe.nom).join(", ") });
  }

  // Jours fériés de la période : l'indemnité est calculée pour les employés
  // à l'heure, mais le droit au congé reste à confirmer (l'employé ne doit pas
  // s'être absenté sans raison la veille ou le lendemain de son congé)
  if (paies.length > 0 && paies[0].typePaie !== "VACANCES") {
    const congePaques = await prisma.parametre.findUnique({ where: { cle: CLE_CONGE_PAQUES } });
    const jour = (d) => new Date(d).toISOString().slice(0, 10);
    const feries = joursFeriesEntre(jour(paies[0].periodeDebut), jour(paies[0].periodeFin), { paques: congePaques?.valeur === "LUNDI" ? "LUNDI" : "VENDREDI" });
    if (feries.length > 0) {
      informatifs.push({
        cle: "jours_feries",
        label: `Jour férié dans la période : ${feries.map((f) => f.nom).join(", ")}`,
        valeur: "indemnité calculée pour les employés à l'heure — à confirmer",
      });
    }
  }

  // Exemptions appliquées (fiche de l'employé) : à confirmer d'un coup d'œil
  for (const p of paies) {
    const { raisons } = exemptionsEmploye(p.employe, p.dateVersement || p.periodeFin);
    if (raisons.length > 0) informatifs.push({ cle: `exemptions_${p.id}`, label: `Exemptions — ${p.employe.nom}`, valeur: raisons.join(" ; "), ids: [p.id] });
  }

  // Taux de la CNESST propre à l'employeur : sans lui, la prime n'est pas calculée
  if ((await lireTauxEmployeur()).cnesst === null) {
    informatifs.push({ cle: "cnesst_non_regle", label: "Taux de la CNESST non réglé", valeur: "prime non calculée : page Paie, menu Gouvernement, « Tes cotisations d'employeur »" });
  }

  const ecartsImportants = [], ecarts = {};
  for (const p of paies) {
    const derniere = await prisma.paie.findFirst({
      where: { employeId: p.employeId, statut: "VERSEE", typePaie: p.typePaie, id: { not: p.id } },
      orderBy: { periodeFin: "desc" },
    });
    if (derniere && derniere.salaireNet > 0) {
      const ecart = Math.abs(p.salaireNet - derniere.salaireNet) / derniere.salaireNet;
      if (ecart > ECART_SIGNIFICATIF) { ecartsImportants.push(p); ecarts[p.id] = derniere.salaireNet; }
    }
  }
  if (ecartsImportants.length > 0) {
    informatifs.push({ cle: "ecart_important", label: "Écart de plus de 40 % vs la paie précédente", valeur: ecartsImportants.map((p) => p.employe.nom).join(", "), ids: ecartsImportants.map((p) => p.id), details: ecarts });
  }

  const bloquantsReussis = blocages.filter((b) => b.ok).length;
  const pourcentage = blocages.length === 0 ? 100 : Math.round((bloquantsReussis / blocages.length) * 100);

  return { blocages, informatifs, pourcentage, peutComptabiliser: blocages.every((b) => b.ok) };
}

module.exports = { obtenirChecklistLot };
