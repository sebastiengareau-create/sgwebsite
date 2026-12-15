// Automatisations du module Abonnements — vérifiées chaque heure par
// lib/planificateurSauvegarde.js, faites une fois par jour (de 8 h à 18 h,
// heure du Québec), chacune activée à part dans Abonnements → Automatisations :
//
//   1. Facturation automatique : la facture de chaque période commencée est
//      émise toute seule (rattrapage des périodes manquées).
//   2. Envoi automatique : la facture part par courriel au client avec son
//      PDF. Seulement une facture de moins de 7 jours : une facture de
//      rattrapage (période plus ancienne) est créée mais pas envoyée — elle
//      est signalée, à vérifier avant de l'envoyer à la main.
//   3. Rappel de retard : un courriel de rappel, une seule fois par facture,
//      N jours après l'échéance (pas pendant un prélèvement bancaire en cours).
//   4. Avis dans la cloche (type ABONNEMENTS) : chaque facture en retard une
//      fois, et le résumé de ce que les automatisations ont fait.
//   5. Textos (module Textos automatiques, lib/abonnementsTextos.js) : la
//      nouvelle facture par texto (texteFacture, mêmes 7 jours que le
//      courriel), et le rappel de retard par texto N jours après l'échéance
//      (texteRappel) — chacun une seule tentative par facture, en plus du
//      courriel et sans lui.
//
// Les livres sont revérifiés au passage (lib/abonnementsCompta.js). Réglages
// et suivi dans la table Parametre (aucune migration).

import { prisma } from "./prisma";
import { abonnementsActif, facturerDus, envoyerFacture } from "./abonnements";
import { courrielConfigure } from "./courrielDocuments";
import { textosActifs } from "./textosAuto";
import { texterFactureAbo, dejaTexte } from "./abonnementsTextos";
import { notifier } from "./notifications";
import { synchroniserComptaAbo } from "./abonnementsCompta";
import { aujourdhuiQuebec, ajouterJours, jourISO, dateMidi, soldeFacture, argent } from "./abonnementsCalculs";

const CLE_REGLAGES = "abo_automatisations"; // JSON, voir REGLAGES_DEFAUT
const CLE_DERNIER_JOUR = "abo_auto_dernier_jour";
const CLE_AVISES = "abo_auto_avises"; // factures en retard déjà annoncées
const CLE_RESULTAT = "abo_auto_dernier_resultat"; // JSON { le, lignes }
const AUTEUR = "Automatisation";
const JOURS_ENVOI = 7; // au-delà : facture de rattrapage, pas envoyée toute seule

export const REGLAGES_DEFAUT = { factureAuto: false, envoiAuto: false, rappelRetard: false, joursRappel: 7, aviser: true, texteFacture: false, texteRappel: false };

const heureQuebec = () => Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Toronto", hour: "numeric", hourCycle: "h23" }).format(new Date()));
const json = (t, d) => {
  try { return t ? JSON.parse(t) : d; } catch { return d; }
};
async function lire(cle) {
  return (await prisma.parametre.findUnique({ where: { cle } }))?.valeur;
}
async function ecrire(cle, valeur) {
  await prisma.parametre.upsert({ where: { cle }, update: { valeur }, create: { cle, valeur } });
}
const pluriel = (n, mot, motPluriel = `${mot}s`) => `${n} ${n > 1 ? motPluriel : mot}`;

export async function lireReglagesAboAuto() {
  const r = { ...REGLAGES_DEFAUT, ...json(await lire(CLE_REGLAGES), {}) };
  const jours = Number(r.joursRappel);
  return {
    factureAuto: r.factureAuto === true,
    envoiAuto: r.envoiAuto === true,
    rappelRetard: r.rappelRetard === true,
    joursRappel: Number.isInteger(jours) && jours >= 1 && jours <= 90 ? jours : REGLAGES_DEFAUT.joursRappel,
    aviser: r.aviser !== false,
    texteFacture: r.texteFacture === true,
    texteRappel: r.texteRappel === true,
  };
}

export async function enregistrerReglagesAboAuto(entree) {
  const r = await lireReglagesAboAuto();
  for (const c of ["factureAuto", "envoiAuto", "rappelRetard", "aviser", "texteFacture", "texteRappel"]) if (entree[c] !== undefined) r[c] = entree[c] === true;
  if (entree.joursRappel !== undefined) {
    const j = Number(entree.joursRappel);
    if (!Number.isInteger(j) || j < 1 || j > 90) return { erreur: "Rappel : de 1 à 90 jours après l'échéance." };
    r.joursRappel = j;
  }
  await ecrire(CLE_REGLAGES, JSON.stringify(r));
  return { reglages: r };
}

export async function dernierResultatAboAuto() {
  return json(await lire(CLE_RESULTAT), null);
}

// forcer : bouton « Vérifier maintenant » — sans égard à l'heure ni à la
// vérification déjà faite aujourd'hui (rien n'est fait deux fois pour autant)
export async function verifierAutomatisationsAbo({ forcer = false } = {}) {
  if (!(await abonnementsActif())) return null;
  const aujourdhui = aujourdhuiQuebec();
  if (!forcer) {
    const heure = heureQuebec();
    if (heure < 8 || heure >= 18) return null;
    if ((await lire(CLE_DERNIER_JOUR)) === aujourdhui) return null;
    await ecrire(CLE_DERNIER_JOUR, aujourdhui);
  }
  const r = await lireReglagesAboAuto();
  const lignes = [];
  const aviser = [];
  const courriel = courrielConfigure();
  const textos = (r.texteFacture || r.texteRappel) && (await textosActifs());
  if ((r.texteFacture || r.texteRappel) && !textos) lignes.push("Textos impossibles : le module Textos automatiques n'est pas actif (Administrateur → Modules)");

  // 1 et 2. Factures des périodes commencées, envoyées au besoin
  if (r.factureAuto) {
    const { faites, erreurs } = await facturerDus({ creePar: AUTEUR });
    const limite = ajouterJours(aujourdhui, -JOURS_ENVOI);
    let envoyees = 0;
    const nonEnvoyees = [];
    for (const { facture, abonnement } of faites) {
      const recente = jourISO(facture.dateEmission) >= limite;
      if (r.envoiAuto && courriel && recente) {
        try {
          const e = await envoyerFacture(facture.id, { envoyePar: AUTEUR });
          if (e.erreur) nonEnvoyees.push(`${facture.numero} (${abonnement.client.nom}) : ${e.erreur}`);
          else envoyees++;
        } catch (e) {
          nonEnvoyees.push(`${facture.numero} (${abonnement.client.nom}) : ${e.message}`);
        }
      } else if (r.envoiAuto && !recente) {
        nonEnvoyees.push(`${facture.numero} (${abonnement.client.nom}) : facture de rattrapage, à vérifier avant de l'envoyer`);
      }
    }
    // 5. La nouvelle facture par texto (pas une facture de rattrapage)
    let textees = 0;
    if (r.texteFacture && textos) {
      for (const { facture, abonnement } of faites) {
        if (jourISO(facture.dateEmission) < limite || (await dejaTexte(facture.id))) continue;
        const t = await texterFactureAbo(facture.id, { envoyePar: AUTEUR }).catch((e) => ({ erreur: e.message }));
        if (t.erreur) nonEnvoyees.push(`Texto ${facture.numero} (${abonnement.client.nom}) : ${t.erreur}`);
        else textees++;
      }
    }
    if (faites.length) {
      const total = faites.reduce((s, x) => s + x.facture.total, 0);
      lignes.push(`${pluriel(faites.length, "facture émise", "factures émises")} (${argent(total)})${r.envoiAuto ? `, ${pluriel(envoyees, "envoyée", "envoyées")} par courriel` : ""}${r.texteFacture && textos ? `, ${pluriel(textees, "textée", "textées")}` : ""}`);
      aviser.push(lignes.at(-1));
    } else {
      lignes.push("Aucune période à facturer aujourd'hui");
    }
    if (r.envoiAuto && !courriel && faites.length) lignes.push("Envoi par courriel impossible : l'envoi de courriel n'est pas configuré (RESEND_API_KEY)");
    for (const x of [...nonEnvoyees, ...erreurs]) {
      lignes.push(`⚠️ ${x}`);
      aviser.push(`⚠️ ${x}`);
    }
  }

  // 3. Rappels de retard
  // (une facture dont le prélèvement bancaire est en cours n'est pas en
  // retard : la banque le confirme dans quelques jours ouvrables)
  const echues = await prisma.factureAbonnement.findMany({
    where: { statut: "IMPAYEE", dateEcheance: { lt: dateMidi(aujourdhui) } },
    include: { client: { select: { nom: true } } },
    orderBy: { dateEcheance: "asc" },
  });
  const enPrelevement = new Set(
    echues.length ? (await prisma.debitBancaire.findMany({ where: { statut: "EN_COURS", factureAboId: { in: echues.map((f) => f.id) } }, select: { factureAboId: true } })).map((d) => d.factureAboId) : [],
  );
  const ouvertes = echues.filter((f) => !enPrelevement.has(f.id));
  if (r.rappelRetard && courriel) {
    const limite = dateMidi(ajouterJours(aujourdhui, -r.joursRappel));
    let n = 0;
    for (const f of ouvertes.filter((x) => !x.rappelEnvoyeLe && x.dateEcheance <= limite && soldeFacture(x) > 0.005)) {
      try {
        const e = await envoyerFacture(f.id, { envoyePar: AUTEUR, rappel: true });
        if (e.erreur) lignes.push(`⚠️ Rappel ${f.numero} (${f.client.nom}) : ${e.erreur}`);
        else n++;
      } catch (e) {
        lignes.push(`⚠️ Rappel ${f.numero} (${f.client.nom}) : ${e.message}`);
      }
    }
    if (n) {
      lignes.push(`${pluriel(n, "rappel de retard envoyé", "rappels de retard envoyés")}`);
      aviser.push(lignes.at(-1));
    }
  }

  // 5. Rappels de retard par texto (une seule tentative par facture)
  if (r.texteRappel && textos) {
    const limite = dateMidi(ajouterJours(aujourdhui, -r.joursRappel));
    let n = 0;
    for (const f of ouvertes.filter((x) => x.dateEcheance <= limite && soldeFacture(x) > 0.005)) {
      if (await dejaTexte(f.id, true)) continue;
      const t = await texterFactureAbo(f.id, { rappel: true, envoyePar: AUTEUR }).catch((e) => ({ erreur: e.message }));
      if (t.erreur) lignes.push(`⚠️ Texto de rappel ${f.numero} (${f.client.nom}) : ${t.erreur}`);
      else n++;
    }
    if (n) {
      lignes.push(`${pluriel(n, "rappel de retard texté", "rappels de retard textés")}`);
      aviser.push(lignes.at(-1));
    }
  }

  // 4. Factures en retard annoncées une fois chacune
  const enRetard = ouvertes.filter((f) => soldeFacture(f) > 0.005);
  if (r.aviser) {
    const deja = new Set((await lire(CLE_AVISES) || "").split(",").filter(Boolean));
    const nouvelles = enRetard.filter((f) => !deja.has(f.id));
    for (const f of nouvelles) aviser.push(`En retard : ${f.numero}, ${f.client.nom} — ${argent(soldeFacture(f))}`);
    await ecrire(CLE_AVISES, enRetard.map((f) => f.id).join(","));
    if (aviser.length) {
      await notifier("ABONNEMENTS", {
        titre: nouvelles.length ? `🔁 Abonnements : ${pluriel(nouvelles.length, "facture en retard", "factures en retard")}` : "🔁 Abonnements : facturation du jour",
        corps: aviser.slice(0, 6).join(" · ") + (aviser.length > 6 ? ` (+${aviser.length - 6})` : ""),
        url: nouvelles.length ? "/abonnements/factures?vue=retard" : "/abonnements/factures",
        tag: "abonnements-auto",
      });
    }
  }
  lignes.push(enRetard.length ? `${pluriel(enRetard.length, "facture en retard", "factures en retard")}, ${argent(enRetard.reduce((s, f) => s + soldeFacture(f), 0))} au total` : "Aucune facture en retard");

  // Livres revérifiés une fois par jour
  const compta = await synchroniserComptaAbo({ creePar: AUTEUR });
  if (compta?.erreurs?.length) lignes.unshift(`Comptabilité : ${pluriel(compta.erreurs.length, "écart")} à régler (Abonnements → Comptabilité)`);

  const resultat = { le: new Date().toISOString(), forcer, lignes };
  await ecrire(CLE_RESULTAT, JSON.stringify(resultat));
  return resultat;
}
