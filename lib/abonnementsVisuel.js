// Les pages des abonnements (/abonnements) : ce qu'il y a à faire, les phrases
// et les papiers des bandeaux, l'état d'un client ou d'une entente, les barres
// des cartes. Calculs et textes seulement, vérifiés par npm run test:abonnements. Règles de
// facturation : lib/abonnementsCalculs.js.
import { pluriel } from "./bonsVisuel";
import { cleJourQuebec } from "./regroupementDates";
import { ajouterMois, argent, arrondi, coutDepense, dateLongue, etatFacture, jourISO, joursRetard, montantPeriode, periodeAFacturer, periodeDue, revenuMensuel, soldeFacture } from "./abonnementsCalculs";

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

// ---------- Les factures (/abonnements/factures) ----------

// vue de l'adresse (?vue=) → ce qu'elle montre ; sous : une pastille de « À recevoir »
export const VUES_FACTURES = [
  { code: "ouvertes", nom: "À recevoir", filtre: (f) => f.statut === "IMPAYEE" },
  { code: "retard", nom: "En retard", sous: "ouvertes", filtre: (f, j) => etatFacture(f, j) === "EN_RETARD" },
  { code: "pasEnvoyees", nom: "Pas envoyées", sous: "ouvertes", filtre: (f) => f.statut === "IMPAYEE" && !f.envoyeeLe },
  { code: "payees", nom: "Payées", filtre: (f) => f.statut === "PAYEE" },
  { code: "annulees", nom: "Annulées", filtre: (f) => f.statut === "ANNULEE" },
  { code: "toutes", nom: "Toutes", filtre: () => true },
];
// Les impayées par échéance, la plus ancienne d'abord ; les autres telles quelles (la plus récente d'abord)
export function facturesDeVue(factures, code, aujourdhui) {
  const vue = VUES_FACTURES.find((v) => v.code === code) || VUES_FACTURES[0];
  const liste = factures.filter((f) => vue.filtre(f, aujourdhui));
  return ["ouvertes", "retard", "pasEnvoyees"].includes(vue.code) ? liste.sort((a, b) => jourISO(a.dateEcheance).localeCompare(jourISO(b.dateEcheance))) : liste;
}

// Une facture sur un papier du bandeau : ce qu'il reste à recevoir, ou son état
export function papierFacture(f, aujourdhui) {
  const retard = joursRetard(f, aujourdhui), ouverte = f.statut === "IMPAYEE", montant = argent(ouverte ? soldeFacture(f) : f.total);
  return {
    id: f.id, href: `/abonnements/factures/${f.id}`, entete: "Facture", numero: f.numero, nom: f.client.nom, montant, detail: f.abonnement?.titre || "Ponctuelle",
    tampon: f.statut === "PAYEE" ? "Payée" : f.statut === "ANNULEE" ? "Annulée" : retard > 0 ? `En retard · ${retard} j` : null, couleur: f.statut === "PAYEE" ? C.VERT : f.statut === "ANNULEE" ? "#6b7280" : "#c02f2f",
    note: ouverte && retard <= 0 ? `Échéance le ${courte(f.dateEcheance)}` : null,
    texte: `Facture ${f.numero}, ${f.client.nom}, ${montant}${ouverte ? " à recevoir" : ""}`,
  };
}

export function phraseFactures(factures, aujourdhui) {
  if (!factures.length) return "Aucune facture encore. Celles des abonnements arrivent à chaque période ; une facture ponctuelle se fait ici.";
  const ouvertes = facturesDeVue(factures, "ouvertes", aujourdhui);
  if (!ouvertes.length) return "Tout est payé : aucune facture à recevoir.";
  const debut = `${pluriel(ouvertes.length, "facture")} à recevoir, ${argent(arrondi(ouvertes.reduce((s, f) => s + soldeFacture(f), 0)))}.`;
  const retards = ouvertes.filter((f) => joursRetard(f, aujourdhui) > 0), envoi = ouvertes.filter((f) => !f.envoyeeLe);
  if (retards.length) return `${debut} ${retards.length > 1 ? `${retards.length} sont en retard, celle de ${retards[0].client.nom}` : `Celle de ${retards[0].client.nom} est en retard`} depuis ${pluriel(joursRetard(retards[0], aujourdhui), "jour")}.`;
  if (envoi.length) return `${debut} ${envoi.length > 1 ? `${envoi.length} n'ont pas encore été envoyées` : `Celle de ${envoi[0].client.nom} n'a pas encore été envoyée`}.`;
  return `${debut} Prochaine échéance : ${ouvertes[0].client.nom}, le ${courte(ouvertes[0].dateEcheance)}.`;
}

// Sur sa fiche : où en est la facture
export function phraseFacture(f, aujourdhui) {
  const retard = joursRetard(f, aujourdhui), solde = soldeFacture(f);
  if (f.statut === "ANNULEE") return `Annulée${f.annuleeLe ? ` le ${courte(f.annuleeLe)}` : ""}${f.motifAnnulation ? ` : ${f.motifAnnulation}` : ""}. Elle ne compte plus nulle part.`;
  if (f.statut === "PAYEE") { const p = f.paiements?.at(-1); return p ? `Payée au complet, le dernier paiement le ${courte(p.date)}.` : "Payée au complet."; }
  const reste = solde < f.total - 0.005 ? `Il reste ${argent(solde)} sur ${argent(f.total)}` : `${argent(solde)} à recevoir`;
  if (retard > 0) return `${reste}, ${pluriel(retard, "jour")} de retard. ${f.rappelEnvoyeLe ? `Rappel envoyé le ${courte(f.rappelEnvoyeLe)}.` : "Aucun rappel envoyé encore."}`;
  return `${reste} d'ici le ${courte(f.dateEcheance)}. ${f.envoyeeLe ? `Envoyée le ${courte(f.envoyeeLe)}.` : "Pas encore envoyée au client."}`;
}

// ---------- Les clients (/abonnements/clients) ----------

// c : { abonnements (avec lignes), facturesAbonnement (les impayées suffisent) }
export function etatClientAbo(c, aujourdhui) {
  const actifs = c.abonnements.filter((a) => a.statut === "ACTIF"), ouvertes = c.facturesAbonnement.filter((f) => f.statut === "IMPAYEE");
  const mensuel = arrondi(actifs.reduce((t, a) => t + revenuMensuel(a), 0)), solde = arrondi(ouvertes.reduce((t, f) => t + soldeFacture(f), 0));
  const retard = Math.max(0, ...ouvertes.map((f) => joursRetard(f, aujourdhui)));
  const [code, texte, couleur, classe] = retard > 0 ? ["RETARD", `${pluriel(retard, "jour")} de retard`, C.ROUGE, "retard"]
    : solde > 0 ? ["DU", "À recevoir", C.AMBRE, "attente"] : actifs.length ? ["JOUR", "À jour", C.VERT, "payee"] : ["SANS", "Sans abonnement actif", C.GRIS, "annulee"];
  return { code, texte, couleur, classe, actifs, mensuel, solde, retard, ouvertes: ouvertes.length };
}
// clients : avec leur etat (etatClientAbo) ; les plus en retard, puis les plus gros
export const clientsPressants = (clients) => [...clients].sort((a, b) => b.etat.retard - a.etat.retard || b.etat.solde - a.etat.solde || b.etat.mensuel - a.etat.mensuel);
export function papierClient(c) {
  const e = c.etat;
  return {
    id: c.id, href: `/abonnements/clients/${c.id}`, genre: "dossier", nom: c.nom, detail: e.actifs.length > 1 ? pluriel(e.actifs.length, "abonnement") : e.actifs[0]?.titre || "Sans abonnement actif",
    montant: e.mensuel > 0 ? `${rond(e.mensuel)} / mois` : null, tampon: e.solde > 0 ? `${rond(e.solde)} ${e.retard > 0 ? "en retard" : "à recevoir"}` : e.actifs.length ? "À jour" : null, couleur: e.retard > 0 ? "#b42a22" : e.solde > 0 ? "#8a5a06" : "#24713c",
    texte: `${c.nom}, ${e.mensuel > 0 ? `${argent(e.mensuel)} par mois` : "sans abonnement actif"}, ${e.solde > 0 ? `${argent(e.solde)} à recevoir` : "rien à recevoir"}`,
  };
}
export function phraseClients(clients) {
  const abonnes = clients.filter((c) => c.etat.actifs.length), dus = clientsPressants(clients.filter((c) => c.etat.solde > 0)), retards = dus.filter((c) => c.etat.retard > 0);
  if (!abonnes.length) return "Aucun client abonné encore. Ajoute un client, puis son abonnement.";
  const debut = `${pluriel(abonnes.length, "client")} ${abonnes.length > 1 ? "abonnés" : "abonné"}.`;
  if (retards.length) return `${debut} ${retards[0].nom} a ${pluriel(retards[0].etat.retard, "jour")} de retard${retards.length > 1 ? `, et ${retards.length - 1} ${retards.length > 2 ? "autres sont" : "autre est"} en retard aussi` : ""}.`;
  if (dus.length) return `${debut} ${dus.length > 1 ? `${dus.length} ont` : `${dus[0].nom} a`} une facture à payer, aucune en retard.`;
  return `${debut} Tout le monde est à jour.`;
}
export function phraseClientAbo(c) {
  const e = c.etat, abo = e.actifs.length ? `${e.actifs.length > 1 ? `${pluriel(e.actifs.length, "abonnement")} actifs` : e.actifs[0].titre}, ${rond(e.mensuel)} par mois.` : "Aucun abonnement actif.";
  return `${abo} ${e.solde > 0 ? `Doit ${argent(e.solde)}${e.retard > 0 ? `, ${pluriel(e.retard, "jour")} de retard` : ""}.` : "Rien à recevoir."}`;
}

// ---------- Un abonnement (/abonnements/<id>) ----------

// note : noteFacturation
export function phraseAbonnement(a, aujourdhui) {
  const total = `${argent(montantPeriode(a.lignes))} par ${a.frequence === "ANNUEL" ? "an" : "mois"}`;
  if (a.statut === "SUSPENDU") return `Suspendu : aucune facture tant qu'il ne reprend pas. ${total}.`;
  if (a.statut === "TERMINE") return `Terminé${a.dateFin ? ` le ${courte(a.dateFin)}` : ""} : plus rien ne se facture.`;
  const due = periodeDue(a, aujourdhui), e = etatEntente(a);
  const suite = due ? `La période du ${courte(periodeAFacturer(jourISO(a.prochaineFacturation), a)?.debut || a.prochaineFacturation)} est à facturer.` : `Prochaine facture le ${courte(a.prochaineFacturation)}.`;
  return `${total}. ${suite}${e.code === "SIGNEE" ? "" : ` ${e.texte}.`}`;
}
export const tamponEntente = (a) => ({ SIGNEE: "Signée", ENVOYEE: "À signer", REFUSEE: "Refusée", BROUILLON: "À envoyer" })[etatEntente(a).code] || "À préparer";
// Les papiers de sa fiche : l'entente, puis ses dernières factures
export function papiersAbonnement(a, aujourdhui) {
  const e = etatEntente(a);
  return [
    { id: "entente", href: "#entente", entete: "Entente", numero: "", nom: a.client.nom, detail: a.titre, montant: rond(montantPeriode(a.lignes)), note: a.frequence === "ANNUEL" ? "par an" : "par mois", tampon: tamponEntente(a), couleur: e.code === "AUCUNE" || e.code === "BROUILLON" ? "#9a6208" : e.couleur, texte: `${a.client.nom} : ${e.texte.toLowerCase()}` },
    ...a.factures.slice(0, 2).map((f) => papierFacture({ ...f, client: a.client, abonnement: a }, aujourdhui)),
  ];
}

// ---------- Les dépenses (/abonnements/depenses) ----------

export const partsDe = (d) => arrondi(d.parts.reduce((s, p) => s + p.montant, 0));
export const generauxDe = (d) => arrondi(coutDepense(d) - partsDe(d));
export const fournisseurDe = (d) => d.fournisseur?.nom || d.payeA || "Sans fournisseur";
// Pour qui : « Garage X », « 3 clients », « Frais généraux »
export function pourQui(d) {
  const g = generauxDe(d) > 0.004, n = d.parts.length;
  return !n ? "Frais généraux" : `${n > 1 ? pluriel(n, "client") : d.parts[0].client.nom}${g ? " et frais généraux" : ""}`;
}
export function chiffresDepenses(depenses, aujourdhui) {
  const annee = aujourdhui.slice(0, 4), mois = aujourdhui.slice(0, 7), somme = (l, de = coutDepense) => arrondi(l.reduce((s, d) => s + de(d), 0));
  const delAnnee = depenses.filter((d) => jourISO(d.date).startsWith(annee)), aPayer = depenses.filter((d) => d.statutFacture === "IMPAYEE");
  const mensuel = Array.from({ length: 6 }, (_, i) => ajouterMois(`${mois}-01`, i - 5, 1).slice(0, 7)).map((cle) => {
    const total = somme(depenses.filter((d) => jourISO(d.date).startsWith(cle)));
    return { cle, total, couleur: C.AMBRE, titre: `${courte(`${cle}-15`).replace(/^\S+ /, "")} : ${rond(total)}` };
  });
  return { annee, mois: mensuel.at(-1).total, mensuel, total: somme(delAnnee), generaux: somme(delAnnee, generauxDe), nbAnnee: delAnnee.length, aPayer, montantAPayer: arrondi(aPayer.reduce((s, d) => s + d.montant, 0)) };
}
export function phraseDepenses(depenses, aujourdhui) {
  if (!depenses.length) return "Aucune dépense encore. Entre la facture d'un fournisseur et dis pour quels clients elle sert.";
  const x = chiffresDepenses(depenses, aujourdhui);
  const fin = x.aPayer.length ? `${x.aPayer.length > 1 ? `${x.aPayer.length} factures attendent` : `La facture de ${fournisseurDe(x.aPayer[0])} attend`} aux comptes à payer.` : x.generaux > 0 ? `Dont ${rond(x.generaux)} en frais généraux.` : "Tout est attribué à des clients.";
  return `${rond(x.mois)} ce mois-ci, ${rond(x.total)} en ${x.annee}. ${fin}`;
}
// Une enveloppe du bandeau : la facture à payer, sinon la plus récente
export function papierDepense(d) {
  const statut = { IMPAYEE: ["À payer", "#9a6208"], PAYEE: ["Payée", "#24713c"] }[d.statutFacture];
  return { id: d.id, href: "/abonnements/depenses", genre: "enveloppe", nom: fournisseurDe(d), detail: d.description, montant: argent(d.montant), tampon: statut?.[0] || courte(d.date), couleur: statut?.[1] || "#4a5462", texte: `${fournisseurDe(d)}, ${d.description}, ${argent(d.montant)}` };
}

// ---------- La rentabilité (/abonnements/rentabilite) ----------

// r : rentabilite() ; noms : { [id]: nom }
export function phraseRentabilite(r, noms) {
  const { revenus, depenses, marge } = r.totaux;
  if (!r.clients.length) return "Rien de facturé ni de dépensé dans cette période.";
  const perte = r.clients.filter((c) => c.marge < 0), debut = marge >= 0 ? `Il reste ${rond(marge)} sur ${rond(revenus)} facturés.` : `Une perte de ${rond(-marge)} : ${rond(depenses)} de dépenses pour ${rond(revenus)} facturés.`;
  if (perte.length) return `${debut} ${perte.length > 1 ? `${perte.length} clients sont` : `${noms[perte[0].clientId] || "Un client"} est`} à perte.`;
  return r.clients[0].marge > 0 ? `${debut} ${noms[r.clients[0].clientId] || "Un client"} rapporte le plus.` : debut;
}
export const signe = (n) => `${n < 0 ? "−" : ""}${argent(Math.abs(n))}`;

// ---------- Les documents (/abonnements/documents) ----------

// documents : avec leurs envois [{ envoyeLe, a, client }] ; → les clients qui l'ont reçu
export const clientsServis = (d) => [...new Map(d.envois.map((e) => [e.client.id, e.client])).values()];
export function phraseDocuments(documents, actifs) {
  if (!documents.length) return "Ajoute tes PDF explicatifs : marche à suivre, guide, conditions. Ils partent ensuite en un clic.";
  const jamais = documents.filter((d) => !d.envois.length), servis = new Set(documents.flatMap((d) => d.envois.map((e) => e.client.id))), sans = actifs.filter((c) => !servis.has(c.id));
  const debut = `${pluriel(documents.length, "document")} à envoyer.`;
  if (jamais.length) return `${debut} ${jamais.length > 1 ? `${jamais.length} n'ont` : `« ${jamais[0].titre} » n'a`} encore été ${jamais.length > 1 ? "envoyés" : "envoyé"} à personne.`;
  if (sans.length) return `${debut} ${sans.length > 1 ? `${sans.length} clients actifs n'en ont` : `${sans[0].nom} n'en a`} reçu aucun.`;
  return `${debut} Tous les clients actifs en ont reçu au moins un.`;
}

// ---------- Les réglages (/abonnements/reglages) ----------

// Ce qui est réglé, en une phrase : ce qui manque d'abord
export function phraseReglages({ reglages, auto, interac, prelevement }) {
  if (!reglages.modalites && !interac?.actif && !prelevement?.actif) return "Dis d'abord à tes clients comment te payer : c'est imprimé sur chaque facture.";
  const debut = !auto.factureAuto ? "Chaque facture s'émet à la main." : auto.envoiAuto ? "Chaque facture est émise et envoyée toute seule." : "Chaque facture est émise toute seule ; tu l'envoies toi-même.";
  return `${debut} ${auto.rappelRetard || auto.texteRappel ? `Un rappel part ${pluriel(auto.joursRappel, "jour")} après l'échéance.` : "Aucun rappel de retard ne part tout seul."}`;
}
