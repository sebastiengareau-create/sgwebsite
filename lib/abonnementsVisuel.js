// Tableau de bord des abonnements (/abonnements) : ce qu'il y a à faire, la
// phrase du bandeau, l'état d'une entente, les barres des cartes. Calculs et
// textes seulement, vérifiés par npm run test:abonnements. Règles de
// facturation : lib/abonnementsCalculs.js.
import { pluriel } from "./bonsVisuel";
import { cleJourQuebec } from "./regroupementDates";
import { ajouterMois, argent, arrondi, dateLongue, etatFacture, jourISO, joursRetard, montantPeriode, periodeAFacturer, periodeDue, revenuMensuel, soldeFacture } from "./abonnementsCalculs";

export const C = { ROUGE: "#c0392b", AMBRE: "#d98b1c", BLEU: "#2563a8", VERT: "#2f8f4f", VIOLET: "#7c5cc4", GRIS: "#8a94a3" };
export const VUES_ABO = { FAIRE: "À faire", ACTIF: "Actifs", AUTRES: "Suspendus et terminés" };

// « 1 234 $ » : les cents seulement s'il y en a
export const rond = (n) => argent(n).replace(",00", "");
// « 1er février », au Québec : d'un jour (« 2027-02-01 ») ou d'un moment précis
export const courte = (d) => dateLongue(/^\d{4}-\d{2}-\d{2}$/.test(d) ? d : cleJourQuebec(new Date(d))).replace(/ \d{4}$/, "");

// La dernière entente d'un abonnement (la plus récente d'abord)
export function etatEntente(a) {
  const e = a.ententes?.[0]?.statut;
  return {
    SIGNEE: { code: "SIGNEE", texte: "Entente signée", couleur: C.VERT }, ENVOYEE: { code: "ENVOYEE", texte: "Entente à signer par le client", couleur: C.BLEU },
    REFUSEE: { code: "REFUSEE", texte: "Entente refusée", couleur: C.ROUGE },
  }[e] || { code: e ? "BROUILLON" : "AUCUNE", texte: e ? "Entente pas encore envoyée" : "Pas d'entente", couleur: C.AMBRE };
}

// Ce qui presse d'abord : [{ cle, genre: "facture"|"abonnement"|"lien", id |
// href, icone, couleur, titre, detail, montant }]
export function aFaireAbo({ abonnements, factures, alertesParc = [], modalites = true, auto = {}, aujourdhui }) {
  const ouvertes = factures.filter((f) => f.statut === "IMPAYEE"), retards = ouvertes.filter((f) => etatFacture(f, aujourdhui) === "EN_RETARD").sort((a, b) => joursRetard(b, aujourdhui) - joursRetard(a, aujourdhui));
  const actifs = abonnements.filter((a) => a.statut === "ACTIF");
  const facture = (f, reste) => ({ cle: `${reste.type}-${f.id}`, genre: "facture", id: f.id, titre: f.client.nom, montant: soldeFacture(f), ...reste });
  const abo = (a, reste) => ({ cle: `${reste.type}-${a.id}`, genre: "abonnement", id: a.id, titre: a.client.nom, montant: montantPeriode(a.lignes), ...reste });
  return [
    ...alertesParc.map((texte, i) => ({ cle: `parc-${i}`, type: "PARC", genre: "lien", href: "/abonnements/parc", icone: "alerte", couleur: C.ROUGE, titre: "Parc des installations", detail: texte })),
    ...retards.map((f) => facture(f, { type: "RETARD", icone: "horloge", couleur: C.ROUGE, detail: `${f.numero}, ${pluriel(joursRetard(f, aujourdhui), "jour")} de retard${f.rappelEnvoyeLe ? `, rappel envoyé le ${courte(f.rappelEnvoyeLe)}` : ""}` })),
    ...actifs.filter((a) => periodeDue(a, aujourdhui)).map((a) => { const p = periodeAFacturer(jourISO(a.prochaineFacturation), a); return abo(a, { type: "FACTURER", icone: "document", couleur: C.AMBRE, detail: `À facturer depuis le ${courte(p?.debut || a.prochaineFacturation)}` }); }),
    ...ouvertes.filter((f) => !f.envoyeeLe && !retards.includes(f)).map((f) => facture(f, { type: "ENVOYER", icone: "courriel", couleur: C.BLEU, detail: `${f.numero}, jamais envoyée` })),
    ...actifs.filter((a) => etatEntente(a).code !== "SIGNEE").map((a) => abo(a, { type: "ENTENTE", icone: "crayon", couleur: C.VIOLET, detail: etatEntente(a).texte })),
    ...(modalites ? [] : [{ cle: "modalites", type: "REGLER", genre: "lien", href: "/abonnements/reglages", icone: "carte", couleur: C.GRIS, titre: "Comment te payer", detail: "À écrire dans les Réglages : imprimé sur chaque facture" }]),
    ...(auto.factureAuto || !actifs.length ? [] : [{ cle: "auto", type: "REGLER", genre: "lien", href: "/abonnements/reglages#automatisations", icone: "reglages", couleur: C.GRIS, titre: "Facturation automatique arrêtée", detail: "Les factures s'émettent à la main" }]),
  ];
}

// liste : aFaireAbo
export function phraseAbo({ actifs, liste, factures, aujourdhui }) {
  if (!actifs.length) return "Aucun abonnement actif. Commence par un nouvel abonnement : le client, son forfait et le jour de facturation.";
  const debut = `${pluriel(actifs.length, "abonnement")} ${actifs.length > 1 ? "actifs" : "actif"}, ${rond(arrondi(actifs.reduce((s, a) => s + revenuMensuel(a), 0)))} par mois.`;
  const de = (type) => liste.filter((x) => x.type === type), retards = de("RETARD"), dus = de("FACTURER"), envoi = de("ENVOYER");
  if (retards.length) { const f = factures.find((x) => x.id === retards[0].id); return `${debut} ${retards[0].titre} a ${pluriel(joursRetard(f, aujourdhui), "jour")} de retard${retards.length > 1 ? `, et ${retards.length - 1} ${retards.length > 2 ? "autres factures sont échues" : "autre facture est échue"}` : ""}.`; }
  if (dus.length) return `${debut} ${dus.length > 1 ? `${dus.length} périodes sont` : `La période de ${dus[0].titre} est`} à facturer.`;
  if (envoi.length) return `${debut} ${envoi.length > 1 ? `${envoi.length} factures n'ont` : `La facture de ${envoi[0].titre} n'a`} pas encore été ${envoi.length > 1 ? "envoyées" : "envoyée"}.`;
  const prochain = [...actifs].filter((a) => !a.dateFin || jourISO(a.prochaineFacturation) <= jourISO(a.dateFin)).sort((a, b) => jourISO(a.prochaineFacturation).localeCompare(jourISO(b.prochaineFacturation)))[0];
  return prochain ? `${debut} Prochaine facture : ${prochain.client.nom}, le ${courte(prochain.prochaineFacturation)}.` : debut;
}

// Les barres : ce qui est à recevoir par âge, et l'encaissé des six derniers mois
export function agesAbo(factures, aujourdhui) {
  const somme = (test) => arrondi(factures.filter((f) => f.statut === "IMPAYEE" && test(joursRetard(f, aujourdhui))).reduce((s, f) => s + soldeFacture(f), 0));
  return [["Pas échu", (j) => j <= 0, C.BLEU], ["1 à 30 jours", (j) => j > 0 && j <= 30, C.AMBRE], ["Plus de 30 jours", (j) => j > 30, C.ROUGE]].map(([titre, test, couleur]) => ({ cle: titre, total: somme(test), couleur, titre: `${titre} : ${rond(somme(test))}` }));
}
export function encaisseParMois(paiements, aujourdhui) {
  const mois = aujourdhui.slice(0, 7);
  return Array.from({ length: 6 }, (_, i) => ajouterMois(`${mois}-01`, i - 5, 1).slice(0, 7)).map((cle) => {
    const total = arrondi(paiements.filter((p) => jourISO(p.date).startsWith(cle)).reduce((s, p) => s + p.montant, 0));
    return { cle, total, couleur: C.VERT, titre: `${courte(`${cle}-15`).replace(/^\S+ /, "")} : ${rond(total)}` };
  });
}
