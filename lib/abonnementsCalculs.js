// Calculs du module Abonnements (lib/abonnements.js), sans base de données :
// périodes de facturation, prorata de la première période, montants et
// taxes d'une facture, état d'une facture, revenu mensuel récurrent.
// Vérifiés par `npm run test:abonnements` (scripts/tester-abonnements.mjs).
//
// Les dates se manipulent en texte « 2026-12-01 » (jour du Québec) ; en base,
// elles sont à midi UTC (dateMidi), pour ne jamais glisser d'un jour.

export const FREQUENCES = [
  { code: "MENSUEL", label: "Mensuel", court: "mois", parAn: 12 },
  { code: "ANNUEL", label: "Annuel", court: "an", parAn: 1 },
];

export const STATUTS_ABONNEMENT = [
  { code: "ACTIF", label: "Actif", couleur: "#2f7a35" },
  { code: "SUSPENDU", label: "Suspendu", couleur: "#b7791f" },
  { code: "TERMINE", label: "Terminé", couleur: "#777777" },
];

export const MODES_PAIEMENT = [
  { code: "VIREMENT", label: "Virement bancaire" },
  { code: "INTERAC", label: "Virement Interac" },
  { code: "COMPTANT", label: "Comptant" },
  { code: "CHEQUE", label: "Chèque" },
  { code: "CARTE", label: "Carte de crédit" },
  { code: "PREAUTORISE", label: "Prélèvement préautorisé" },
  { code: "AUTRE", label: "Autre" },
];

// Comment payer en ligne une facture (page /payer-facture/<jeton>), d'après
// les modes offerts : « par carte de crédit ou par virement Interac »
export function libellePaiementEnLigne({ carte, interac } = {}) {
  if (carte && interac) return "par carte de crédit ou par virement Interac";
  if (carte) return "par carte de crédit";
  if (interac) return "par virement Interac";
  return "";
}

// État d'une facture, pour les pastilles et les filtres
export const ETATS_FACTURE = [
  { code: "EN_RETARD", label: "En retard", couleur: "#b42318" },
  { code: "PARTIELLE", label: "Payée en partie", couleur: "#2b6cb0" },
  { code: "A_RECEVOIR", label: "À recevoir", couleur: "#b7791f" },
  { code: "PAYEE", label: "Payée", couleur: "#2f7a35" },
  { code: "ANNULEE", label: "Annulée", couleur: "#777777" },
];

export const trouver = (liste, code) => liste.find((x) => x.code === code) || null;
export const libelle = (liste, code) => trouver(liste, code)?.label || code || "";

export const arrondi = (x) => Math.round(((Number(x) || 0) + Number.EPSILON) * 100) / 100;

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

// ---------- Dates ----------

const RE_JOUR = /^\d{4}-\d{2}-\d{2}$/;
export const jourValide = (t) => RE_JOUR.test(t || "") && !Number.isNaN(Date.parse(`${t}T12:00:00Z`)) && new Date(`${t}T12:00:00Z`).toISOString().slice(0, 10) === t;

// Date (ou texte) → « 2026-12-01 », lu en UTC (les dates sont à midi UTC)
export function jourISO(d) {
  if (typeof d === "string" && RE_JOUR.test(d)) return d;
  return new Date(d).toISOString().slice(0, 10);
}

// « 2026-12-01 » → Date à midi UTC
export const dateMidi = (t) => new Date(`${jourISO(t)}T12:00:00Z`);

// Aujourd'hui au Québec, « 2026-12-03 »
export const aujourdhuiQuebec = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date());

export function ajouterJours(t, n) {
  const d = dateMidi(t);
  d.setUTCDate(d.getUTCDate() + n);
  return jourISO(d);
}

const joursDansMois = (a, m) => new Date(Date.UTC(a, m, 0)).getUTCDate(); // m : 1 à 12

// n mois plus tard, au jour donné (ramené au dernier jour du mois au besoin)
export function ajouterMois(t, n, jour) {
  const [a, m, j] = jourISO(t).split("-").map(Number);
  const total = a * 12 + (m - 1) + n;
  const an = Math.floor(total / 12);
  const mois = (total % 12) + 1;
  const voulu = Math.min(jour ?? j, joursDansMois(an, mois));
  return `${an}-${String(mois).padStart(2, "0")}-${String(voulu).padStart(2, "0")}`;
}

// Nombre de jours de a à b inclusivement
export const joursEntre = (a, b) => Math.round((dateMidi(b) - dateMidi(a)) / 86400000) + 1;

// « 1er décembre 2026 »
export function dateLongue(t) {
  if (!t) return "";
  const [a, m, j] = jourISO(t).split("-").map(Number);
  return `${j === 1 ? "1er" : j} ${MOIS[m - 1]} ${a}`;
}

// « 1er au 31 décembre 2026 », « 15 décembre 2026 au 14 janvier 2027 »
export function libellePeriode(debut, fin) {
  if (!debut) return "";
  if (!fin) return `à partir du ${dateLongue(debut)}`;
  const [a1, m1, j1] = jourISO(debut).split("-").map(Number);
  const [a2, m2] = jourISO(fin).split("-").map(Number);
  if (a1 === a2 && m1 === m2) return `${j1 === 1 ? "1er" : j1} au ${dateLongue(fin)}`;
  if (a1 === a2) return `${j1 === 1 ? "1er" : j1} ${MOIS[m1 - 1]} au ${dateLongue(fin)}`;
  return `${dateLongue(debut)} au ${dateLongue(fin)}`;
}

// « décembre 2026 » : période mensuelle complète du 1er au dernier jour
export function nomPeriode(debut, fin) {
  const [a, m, j] = jourISO(debut).split("-").map(Number);
  if (fin && j === 1 && jourISO(fin) === `${a}-${String(m).padStart(2, "0")}-${String(joursDansMois(a, m)).padStart(2, "0")}`) return `${MOIS[m - 1]} ${a}`;
  return libellePeriode(debut, fin);
}

// ---------- Périodes de facturation ----------

// Jour de facturation valide (1 à 28 : existe dans tous les mois)
export const jourFacturationValide = (j) => Number.isInteger(Number(j)) && Number(j) >= 1 && Number(j) <= 28;

// Prochaine date de facturation strictement après « debut » (abonnement mensuel)
function prochainJourFacturation(debut, jour) {
  const [a, m, j] = jourISO(debut).split("-").map(Number);
  return j < jour ? ajouterMois(`${a}-${String(m).padStart(2, "0")}-01`, 0, jour) : ajouterMois(`${a}-${String(m).padStart(2, "0")}-01`, 1, jour);
}

// Période qui commence à « debut » → { debut, fin, prochaine, facteur, jours, joursCycle }
//   Mensuel : jusqu'à la veille du prochain jour de facturation ; une
//   première période partielle (le service commence un autre jour) est
//   facturée au prorata des jours si abo.proratiser, sinon au plein montant.
//   Annuel : 12 mois, sans prorata.
export function periodeDepuis(debut, abo) {
  const d = jourISO(debut);
  if (abo.frequence === "ANNUEL") {
    const prochaine = ajouterMois(d, 12);
    return { debut: d, fin: ajouterJours(prochaine, -1), prochaine, facteur: 1, jours: joursEntre(d, ajouterJours(prochaine, -1)), joursCycle: null };
  }
  const jour = jourFacturationValide(abo.jourFacturation) ? Number(abo.jourFacturation) : 1;
  const prochaine = prochainJourFacturation(d, jour);
  const fin = ajouterJours(prochaine, -1);
  const jours = joursEntre(d, fin);
  // Cycle complet qui se termine à la même date : du même jour, un mois plus tôt
  const debutCycle = ajouterMois(prochaine, -1, jour);
  const joursCycle = joursEntre(debutCycle, fin);
  const partielle = jours < joursCycle;
  const facteur = partielle && abo.proratiser !== false ? jours / joursCycle : 1;
  return { debut: d, fin, prochaine, facteur, jours, joursCycle, partielle };
}

// Début de la période en cours au jour donné, pour un client déjà en
// service (date de début passée) : la première facture à émettre ici, sans
// refacturer les mois passés. Le début du service s'il est plus récent.
export function debutPeriodeCourante(abo, aujourdhui = aujourdhuiQuebec()) {
  const debut = jourISO(abo.dateDebut);
  if (debut >= aujourdhui) return debut;
  let p = periodeDepuis(debut, abo);
  for (let i = 0; i < 600 && p.prochaine <= aujourdhui; i++) p = periodeDepuis(p.prochaine, abo);
  return p.debut;
}

// La période est-elle à facturer au jour donné ? (abonnement actif, période
// commencée, avant la fin du service)
export function periodeDue(abo, aujourdhui) {
  if (abo.statut !== "ACTIF") return false;
  const debut = jourISO(abo.prochaineFacturation);
  if (debut > aujourdhui) return false;
  if (abo.dateFin && debut > jourISO(abo.dateFin)) return false;
  return true;
}

// Fin de période ramenée à la fin du service, au besoin (prorata recalculé)
export function periodeBornee(periode, abo) {
  if (!abo.dateFin) return periode;
  const fin = jourISO(abo.dateFin);
  if (fin >= periode.fin) return periode;
  const jours = joursEntre(periode.debut, fin);
  const base = periode.joursCycle || joursEntre(periode.debut, periode.fin);
  return { ...periode, fin, jours, facteur: abo.proratiser !== false ? (periode.facteur * jours) / periode.jours : periode.facteur, partielle: true, joursCycle: base };
}

// ---------- Nouveau contrat : mois payés d'avance ----------

// Nombre de mois payés d'avance d'un nouveau contrat : de 2 à 12 (0 = non)
export const MOIS_AVANCE_MAX = 12;
export const moisAvanceValide = (n) => Number.isInteger(Number(n)) && (Number(n) === 0 || (Number(n) >= 2 && Number(n) <= MOIS_AVANCE_MAX));

// La première facture d'un nouveau contrat (mensuel, période qui commence au
// début du service) couvre les N premiers mois, payés d'avance pour défrayer
// les coûts de création ; la facturation reprend au mois N + 1, le même jour
// que le début du service, puis suit le jour de facturation. Pas pour un
// client déjà en service (sa première période ici vient après le début) ni
// si le service finit avant la fin de l'avance.
export function periodeAvance(debut, abo) {
  const n = Number(abo.moisAvance) || 0;
  if (abo.frequence === "ANNUEL" || n < 2 || !abo.dateDebut) return null;
  const d = jourISO(debut);
  if (d !== jourISO(abo.dateDebut)) return null;
  const prochaine = ajouterMois(d, n);
  const fin = ajouterJours(prochaine, -1);
  if (abo.dateFin && jourISO(abo.dateFin) < fin) return null;
  return { debut: d, fin, prochaine, facteur: 1, jours: joursEntre(d, fin), joursCycle: null, partielle: false, mois: n };
}

// Période à facturer à partir de « debut » : l'avance d'un nouveau contrat,
// sinon la période normale (bornée à la fin du service)
export const periodeAFacturer = (debut, abo) => periodeAvance(debut, abo) || periodeBornee(periodeDepuis(debut, abo), abo);

// Date où la facturation reprend après l'avance (« 1er mars 2027 »), ou null
export function repriseApresAvance(abo) {
  const p = abo.dateDebut ? periodeAvance(abo.dateDebut, abo) : null;
  return p ? p.prochaine : null;
}

// Note de facturation sur la carte d'un abonnement → { icone, texte, couleur }
// ou null (abonnement suspendu ou terminé). auto : réglages des
// automatisations (factureAuto, envoiAuto — lib/abonnementsAuto.js).
//   Facturation automatique : « Facturation automatique · prochaine facture
//   le … » ; manuelle : « Facturation manuelle · à facturer le … ». Un
//   nouveau contrat dit quand l'avance est facturée, puis jusqu'à quand elle
//   court : la facture suivante ne part qu'au mois N + 1.
export function noteFacturation(abo, auto = {}, aujourdhui = aujourdhuiQuebec()) {
  if (!abo || abo.statut !== "ACTIF" || !abo.prochaineFacturation) return null;
  const prochaine = jourISO(abo.prochaineFacturation);
  if (abo.dateFin && prochaine > jourISO(abo.dateFin)) return { icone: "🏁", texte: "Service terminé : plus de facture à émettre", couleur: "var(--text-muted)" };
  const automatique = auto.factureAuto === true;
  const envoi = automatique && auto.envoiAuto === true ? " et envoyée par courriel" : "";
  const quand = prochaine <= aujourdhui ? (automatique ? "aujourd'hui" : `depuis le ${dateLongue(prochaine)}`) : `le ${dateLongue(prochaine)}`;
  const base = automatique
    ? { icone: "🔁", texte: `Facturation automatique · prochaine facture émise ${quand}${envoi}`, couleur: "var(--success)" }
    : { icone: "✋", texte: `Facturation manuelle · ${prochaine <= aujourdhui ? `à facturer ${quand}` : `prochaine période ${quand}`}`, couleur: prochaine <= aujourdhui ? "#b7791f" : "var(--text-muted)" };
  const avance = abo.dateDebut ? periodeAvance(abo.dateDebut, abo) : null;
  if (avance && prochaine === avance.debut) base.texte += ` (${avance.mois} premiers mois payés d'avance, puis à partir du ${dateLongue(avance.prochaine)})`;
  else if (avance && prochaine === avance.prochaine) base.texte += ` · payé d'avance jusqu'au ${dateLongue(avance.fin)}`;
  return base;
}

// ---------- Montants ----------

export const montantLigne = (l) => arrondi((Number(l.quantite) || 0) * (Number(l.prixUnitaire) || 0));

// Montant d'une période complète de l'abonnement (avant taxes)
export const montantPeriode = (lignes) => arrondi((lignes || []).reduce((s, l) => s + montantLigne(l), 0));

// Revenu mensuel d'un abonnement (annuel ÷ 12)
export function revenuMensuel(abo) {
  const parAn = trouver(FREQUENCES, abo.frequence)?.parAn || 12;
  return arrondi((montantPeriode(abo.lignes) * parAn) / 12);
}

// Lignes de la facture d'une période : au prorata au besoin
export function lignesPeriode(lignes, periode) {
  // Avance d'un nouveau contrat : chaque ligne × N mois
  if (periode.mois > 1) {
    return (lignes || [])
      .filter((l) => String(l.description || "").trim() && Number(l.prixUnitaire))
      .map((l, i) => {
        const quantite = arrondi((Number(l.quantite) || 1) * periode.mois);
        const prixUnitaire = arrondi(Number(l.prixUnitaire));
        return { ordre: i, description: `${l.description} — ${periode.mois} premiers mois, payés d'avance`, quantite, prixUnitaire, montant: montantLigne({ quantite, prixUnitaire }) };
      });
  }
  const facteur = periode.facteur ?? 1;
  const partielle = facteur < 0.99999;
  return (lignes || [])
    .filter((l) => String(l.description || "").trim() && Number(l.prixUnitaire))
    .map((l, i) => {
      const plein = montantLigne(l);
      const montant = partielle ? arrondi(plein * facteur) : plein;
      const quantite = Number(l.quantite) || 1;
      return {
        ordre: i,
        description: partielle ? `${l.description} — prorata ${periode.jours}/${periode.joursCycle} jours` : l.description,
        quantite: partielle ? 1 : quantite,
        prixUnitaire: partielle ? montant : arrondi(Number(l.prixUnitaire)),
        montant,
      };
    });
}

// Totaux d'une facture. taxes : { tps, tvq } en % (0 si l'entreprise ne les perçoit pas)
export function totaux(lignes, taxes = { tps: 0, tvq: 0 }) {
  const sousTotal = arrondi((lignes || []).reduce((s, l) => s + (l.montant != null ? Number(l.montant) : montantLigne(l)), 0));
  const tpsTaux = Number(taxes.tps) || 0;
  const tvqTaux = Number(taxes.tvq) || 0;
  const tpsMontant = arrondi((sousTotal * tpsTaux) / 100);
  const tvqMontant = arrondi((sousTotal * tvqTaux) / 100);
  return { sousTotal, tpsTaux, tvqTaux, tpsMontant, tvqMontant, total: arrondi(sousTotal + tpsMontant + tvqMontant) };
}

// ---------- Factures ----------

export const soldeFacture = (f) => (f.statut === "ANNULEE" ? 0 : arrondi(f.total - (f.montantPaye || 0)));

// Statut enregistré d'après les paiements
export const statutSelonPaiements = (total, paye) => (arrondi(paye) >= arrondi(total) - 0.005 && arrondi(total) > 0 ? "PAYEE" : arrondi(total) <= 0 ? "PAYEE" : "IMPAYEE");

export function etatFacture(f, aujourdhui = aujourdhuiQuebec()) {
  if (f.statut === "ANNULEE") return "ANNULEE";
  const solde = soldeFacture(f);
  if (solde <= 0.005) return "PAYEE";
  if (jourISO(f.dateEcheance) < aujourdhui) return "EN_RETARD";
  if ((f.montantPaye || 0) > 0.005) return "PARTIELLE";
  return "A_RECEVOIR";
}

// Jours de retard (0 si pas en retard)
export function joursRetard(f, aujourdhui = aujourdhuiQuebec()) {
  if (etatFacture(f, aujourdhui) !== "EN_RETARD") return 0;
  return joursEntre(jourISO(f.dateEcheance), aujourdhui) - 1;
}

// Solde d'un client : factures non annulées moins paiements
export function soldeClient(factures) {
  return arrondi((factures || []).reduce((s, f) => s + soldeFacture(f), 0));
}

// Résumé pour le tableau de bord
export function resume(abonnements, factures, aujourdhui = aujourdhuiQuebec()) {
  const actifs = abonnements.filter((a) => a.statut === "ACTIF");
  const ouvertes = factures.filter((f) => f.statut === "IMPAYEE");
  const enRetard = ouvertes.filter((f) => etatFacture(f, aujourdhui) === "EN_RETARD");
  const mois = aujourdhui.slice(0, 7);
  const encaisseMois = arrondi(factures.flatMap((f) => f.paiements || []).filter((p) => jourISO(p.date).slice(0, 7) === mois).reduce((s, p) => s + p.montant, 0));
  const factureMois = arrondi(factures.filter((f) => f.statut !== "ANNULEE" && jourISO(f.dateEmission).slice(0, 7) === mois).reduce((s, f) => s + f.total, 0));
  return {
    actifs: actifs.length,
    revenuMensuel: arrondi(actifs.reduce((s, a) => s + revenuMensuel(a), 0)),
    aRecevoir: arrondi(ouvertes.reduce((s, f) => s + soldeFacture(f), 0)),
    nbOuvertes: ouvertes.length,
    enRetard: arrondi(enRetard.reduce((s, f) => s + soldeFacture(f), 0)),
    nbEnRetard: enRetard.length,
    encaisseMois,
    factureMois,
    aFacturer: actifs.filter((a) => periodeDue(a, aujourdhui)).length,
  };
}

// Montant saisi « 1 234,50 $ » → 1234.5 (NaN si illisible)
export function lireMontant(v) {
  if (typeof v === "number") return v;
  let t = String(v ?? "").replace(/[\s$]/g, "").replace(/−/g, "-");
  if (t === "") return NaN;
  // Virgule et point ensemble : le dernier est le séparateur décimal
  const virgule = t.lastIndexOf(","), point = t.lastIndexOf(".");
  if (virgule >= 0 && point >= 0) t = virgule > point ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
  else t = t.replace(",", ".");
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
}

export function argent(n) {
  return new Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD" }).format(Number(n) || 0);
}

// ---------- Dépenses par client et rentabilité ----------
//
// Une dépense (facture d'un fournisseur, taxes comprises) est répartie entre
// un ou plusieurs clients ; ce qui n'est attribué à personne reste aux frais
// généraux. La rentabilité d'un client sur une période : ses factures émises
// (avant taxes, pas les annulées) moins sa part des dépenses datées dans la
// période — la même base d'exercice que le grand livre.

export const CATEGORIES_DEPENSE_ABO = [
  { code: "HEBERGEMENT", label: "Hébergement et serveurs", icone: "🖥️", couleur: "#2b6cb0", aide: "Railway, base de données" },
  { code: "SERVICES", label: "Services en ligne", icone: "☁️", couleur: "#6b46c1", aide: "courriel, textos, IA, cartes" },
  { code: "DOMAINE", label: "Nom de domaine", icone: "🌐", couleur: "#0f766e" },
  { code: "LOGICIELS", label: "Logiciels et licences", icone: "💿", couleur: "#b7791f" },
  { code: "SOUS_TRAITANCE", label: "Sous-traitance", icone: "🤝", couleur: "#c05621" },
  { code: "MATERIEL", label: "Matériel", icone: "📱", couleur: "#4a5568" },
  { code: "DEPLACEMENT", label: "Déplacements et formation", icone: "🚗", couleur: "#2f855a" },
  { code: "AUTRE", label: "Autres coûts", icone: "📦", couleur: "#718096" },
];

// Coût d'une dépense : son total moins la TPS et la TVQ récupérables (si
// l'entreprise est inscrite aux taxes) — c'est lui qui se répartit
export const coutDepense = (d) => arrondi((Number(d.montant) || 0) - (Number(d.tpsPayee) || 0) - (Number(d.tvqPayee) || 0));

// Total réparti en n parts égales au cent près (les premières prennent les
// cents qui restent) : 100 $ en 3 → 33,34 + 33,33 + 33,33
export function repartirEgal(total, n) {
  if (!(n > 0)) return [];
  const cents = Math.round(arrondi(total) * 100);
  const base = Math.floor(cents / n);
  const reste = cents - base * n;
  return Array.from({ length: n }, (_, i) => (base + (i < reste ? 1 : 0)) / 100);
}

// Parts d'un client sans montant (« » ) : elles partagent également ce qui
// reste du coût après les parts chiffrées. Les lignes sans client sont
// laissées de côté.
export function completerParts(cout, parts) {
  const vide = (p) => p.montant === "" || p.montant == null;
  const choisies = (parts || []).filter((p) => p.clientId);
  const chiffre = arrondi(choisies.filter((p) => !vide(p)).reduce((s, p) => s + (lireMontant(p.montant) || 0), 0));
  const egales = repartirEgal(Math.max(0, arrondi(cout - chiffre)), choisies.filter(vide).length);
  let i = 0;
  return choisies.map((p) => ({ clientId: p.clientId, montant: vide(p) ? egales[i++] : p.montant }));
}

// Parts saisies [{ clientId, montant }] d'une dépense de `montant` (son
// coût) → { parts, nonAttribue } ou { erreur }. Une part sans montant prend
// sa part égale du reste (completerParts) ; les parts à zéro sont ignorées.
export function verifierParts(montant, parts) {
  const total = arrondi(montant);
  if (!(total > 0)) return { erreur: "Le montant de la facture doit être plus grand que zéro." };
  if ((parts || []).some((p) => !p.clientId && p.montant !== "" && p.montant != null && arrondi(lireMontant(p.montant)) !== 0)) return { erreur: "Choisis le client de chaque part." };
  const vues = new Set();
  const retenues = [];
  for (const p of completerParts(total, parts)) {
    const m = arrondi(lireMontant(p.montant));
    if (m === 0) continue;
    if (Number.isNaN(m) || m < 0) return { erreur: "Montant d'une part invalide." };
    if (vues.has(p.clientId)) return { erreur: "Un même client ne peut avoir qu'une part." };
    vues.add(p.clientId);
    retenues.push({ clientId: p.clientId, montant: m });
  }
  const somme = arrondi(retenues.reduce((s, p) => s + p.montant, 0));
  if (somme > total + 0.005) return { erreur: `Les parts (${argent(somme)}) dépassent le total de la facture (${argent(total)}).` };
  return { parts: retenues, nonAttribue: arrondi(total - somme) };
}

// Classement d'une marge en % des revenus (null : aucun revenu)
export function etatRentabilite(taux) {
  if (taux === null || taux === undefined) return { code: "SANS_REVENU", label: "Sans revenu", couleur: "#718096" };
  if (taux >= 0.2) return { code: "RENTABLE", label: "Rentable", couleur: "#2f855a" };
  if (taux >= 0) return { code: "JUSTE", label: "Juste", couleur: "#b7791f" };
  return { code: "PERTE", label: "À perte", couleur: "#c53030" };
}

const dansPeriode = (d, du, au) => {
  const j = jourISO(d);
  return (!du || j >= du) && (!au || j <= au);
};

// Rentabilité par client sur [du, au] (jours inclus, null : sans borne).
//   factures : [{ clientId, statut, dateEmission, sousTotal }]
//   depenses : [{ date, montant, tpsPayee, tvqPayee, categorie, parts: [{ clientId, montant }] }]
// → { clients: [{ clientId, revenus, depenses, marge, taux, factures, parCategorie }]
//     (meilleure marge d'abord), totaux: { revenus, depenses, marge, taux },
//     nonAttribue, totalDepenses, parCategorie }
export function rentabilite({ factures = [], depenses = [], du = null, au = null }) {
  const par = new Map();
  const de = (id) => {
    if (!par.has(id)) par.set(id, { clientId: id, revenus: 0, depenses: 0, factures: 0, parCategorie: {} });
    return par.get(id);
  };
  for (const f of factures) {
    if (f.statut === "ANNULEE" || !dansPeriode(f.dateEmission, du, au)) continue;
    const c = de(f.clientId);
    c.revenus += f.sousTotal || 0;
    c.factures += 1;
  }
  let nonAttribue = 0;
  let totalDepenses = 0;
  const parCategorie = {};
  for (const d of depenses) {
    if (!dansPeriode(d.date, du, au)) continue;
    const cout = coutDepense(d);
    totalDepenses += cout;
    parCategorie[d.categorie] = (parCategorie[d.categorie] || 0) + cout;
    let attribue = 0;
    for (const p of d.parts || []) {
      const c = de(p.clientId);
      c.depenses += p.montant || 0;
      c.parCategorie[d.categorie] = arrondi((c.parCategorie[d.categorie] || 0) + (p.montant || 0));
      attribue += p.montant || 0;
    }
    nonAttribue += cout - attribue;
  }
  const clients = [...par.values()].map((c) => {
    const revenus = arrondi(c.revenus);
    const dep = arrondi(c.depenses);
    const marge = arrondi(revenus - dep);
    return { ...c, revenus, depenses: dep, marge, taux: revenus > 0 ? marge / revenus : null };
  }).sort((a, b) => b.marge - a.marge || b.revenus - a.revenus);
  const revenus = arrondi(clients.reduce((s, c) => s + c.revenus, 0));
  const depensesClients = arrondi(clients.reduce((s, c) => s + c.depenses, 0));
  const marge = arrondi(revenus - depensesClients);
  return {
    clients,
    totaux: { revenus, depenses: depensesClients, marge, taux: revenus > 0 ? marge / revenus : null },
    nonAttribue: arrondi(nonAttribue),
    totalDepenses: arrondi(totalDepenses),
    parCategorie: Object.fromEntries(Object.entries(parCategorie).map(([k, v]) => [k, arrondi(v)])),
  };
}

// Périodes offertes sur la page Rentabilité → [{ code, label, du, au }]
export function periodesRentabilite(aujourdhui = aujourdhuiQuebec()) {
  const [a, m] = aujourdhui.split("-").map(Number);
  const mois = (an, mo) => `${an}-${String(mo).padStart(2, "0")}`;
  const finMois = (an, mo) => jourISO(new Date(Date.UTC(an, mo, 0, 12)));
  const [ap, mp] = m === 1 ? [a - 1, 12] : [a, m - 1];
  return [
    { code: "mois", label: "Ce mois-ci", du: `${mois(a, m)}-01`, au: finMois(a, m) },
    { code: "mois-passe", label: "Le mois passé", du: `${mois(ap, mp)}-01`, au: finMois(ap, mp) },
    { code: "12-mois", label: "12 derniers mois", du: ajouterJours(ajouterMois(aujourdhui, -12), 1), au: aujourdhui },
    { code: "annee", label: `${a}`, du: `${a}-01-01`, au: `${a}-12-31` },
    { code: "annee-passee", label: `${a - 1}`, du: `${a - 1}-01-01`, au: `${a - 1}-12-31` },
    { code: "tout", label: "Depuis le début", du: null, au: null },
  ];
}

// Pourcentage « 34 % » (null : « — »)
export const pourcent = (t) => (t === null || t === undefined ? "—" : `${Math.round(t * 100)} %`);

// ---------- Documents envoyés aux clients ----------

// Sortes de documents envoyés par courriel (journal EnvoiAbo)
export const TYPES_ENVOI = [
  { code: "FACTURE", label: "Facture", icone: "🧾" },
  { code: "RAPPEL", label: "Rappel de retard", icone: "⏰" },
  { code: "RECU", label: "Reçu de paiement", icone: "💳" },
  { code: "ENTENTE", label: "Entente à signer", icone: "✍️" },
  { code: "ENTENTE_SIGNEE", label: "Copie signée de l'entente", icone: "✅" },
  { code: "BIENVENUE", label: "Lettre de bienvenue", icone: "👋" },
  { code: "PRELEVEMENT", label: "Invitation au prélèvement automatique", icone: "🏦" },
  { code: "DOCUMENT", label: "Document", icone: "📄" },
  { code: "TEXTO", label: "Texto", icone: "💬" },
];

// ---------- Textos de facture (module Textos automatiques) ----------

// Texte d'un texto au client pour sa facture (lib/abonnementsTextos.js) —
// court, sans pièce jointe : le montant, l'échéance et le lien de paiement
// en ligne s'il y en a un. La mention ARRET est ajoutée à l'envoi
// (lib/textosAuto.js). f : la facture ; rappel : rappel de retard ;
// prelevement : état du prélèvement automatique (« PREVU » : la facture sera
// prélevée, rien à payer d'ici). Espaces insécables remplacés (argent) :
// certains téléphones les affichent mal.
export function texteFactureSms(f, { entreprise = "", lien = null, prelevement = null, rappel = false } = {}) {
  const solde = soldeFacture(f);
  // « pour décembre 2026 », « pour la période du 4 novembre au 3 décembre 2026 »
  const periode = f.periodeDebut ? nomPeriode(jourISO(f.periodeDebut), f.periodeFin && jourISO(f.periodeFin)) : "";
  const quoi = !periode ? "" : /^\d/.test(periode) ? ` pour la période du ${periode}` : /^à /.test(periode) ? ` pour la période ${periode}` : ` pour ${periode}`;
  const de = entreprise ? `${entreprise} : ` : "";
  const payer = lien ? ` Payer en ligne : ${lien}` : "";
  let texte;
  if (rappel) {
    texte = `Rappel — ${de}la facture ${f.numero}${quoi} est échue depuis le ${dateLongue(jourISO(f.dateEcheance))}. Solde : ${argent(solde)}.${payer} Si c'est déjà réglé, ignorez ce message.`;
  } else if (prelevement?.code === "PREVU") {
    texte = `${de}facture ${f.numero} de ${argent(f.total)}${quoi}. Elle sera prélevée automatiquement le ${dateLongue(prelevement.date)} : rien à faire.`;
  } else {
    const partiel = solde > 0.005 && solde < f.total - 0.005 ? ` Solde à payer : ${argent(solde)}.` : "";
    texte = `${de}facture ${f.numero} de ${argent(f.total)}${quoi}, payable d'ici le ${dateLongue(jourISO(f.dateEcheance))}.${partiel}${payer}`;
  }
  texte = texte.replace(/[\u00a0\u202f]/g, " ");
  // Le nom de l'entreprise reste tel quel (« kontrolshop »)
  return entreprise ? texte : texte.charAt(0).toUpperCase() + texte.slice(1);
}

// « 48 Ko », « 3,2 Mo »
export function tailleLisible(octets) {
  const n = Number(octets) || 0;
  if (n < 1024) return `${n} o`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} Ko`;
  return `${(n / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`;
}

// Empreinte abrégée « 3fa2c1…9b07 »
export const empreinteCourte = (e) => (e ? `${e.slice(0, 6)}…${e.slice(-4)}` : "");

// Tout ce qui a été envoyé à un client, le plus récent d'abord : le journal
// des envois, plus ce qui est parti avant le journal (factures envoyées,
// ententes envoyées ou signées, lettre de bienvenue) sans y figurer.
//   envois : [{ id, type, titre, a, statut, erreur, envoyeLe, nomFichier, taille, empreinte, aPdf, factureId, ententeId, documentId, abonnementId, envoyePar }]
//   factures : [{ id, numero, envoyeeLe, envoyeeA, rappelEnvoyeLe }]
//   ententes : [{ id, titre, abonnementId, statut, demandeLe, reponduLe, courriel, empreinte, empreinteSignee }]
//   acces : [{ abonnementId, envoyeeLe, envoyeeA, envoyePar }]
// → [{ cle, type, titre, date, a, statut, erreur, preuve: { nomFichier, taille, empreinte } | null, url, ancien, envoyePar }]
export function documentsDuClient({ envois = [], factures = [], ententes = [], acces = [] }) {
  const liste = envois.map((e) => ({
    cle: e.id, type: e.type, titre: e.titre, date: e.envoyeLe, a: e.a, statut: e.statut, erreur: e.erreur || null, envoyePar: e.envoyePar || null, ancien: false,
    preuve: e.empreinte ? { nomFichier: e.nomFichier, taille: e.taille, empreinte: e.empreinte } : null,
    url: e.aPdf ? `/api/abonnements/envois/${e.id}/pdf` : e.documentId ? `/api/abonnements/documents/${e.documentId}/pdf` : null,
  }));
  // Déjà au journal : un envoi réussi (un échec n'efface pas un envoi d'avant)
  const journal = (type, champ, id) => envois.some((e) => e.type === type && e.statut !== "ECHEC" && e[champ] === id);
  const ancien = (x) => ({ statut: "ENVOYE", erreur: null, envoyePar: null, preuve: null, ancien: true, ...x });
  for (const f of factures) {
    if (f.envoyeeLe && !journal("FACTURE", "factureId", f.id)) {
      liste.push(ancien({ cle: `f-${f.id}`, type: "FACTURE", titre: `Facture ${f.numero}`, date: f.envoyeeLe, a: f.envoyeeA || "", url: `/api/abonnements/factures/${f.id}/pdf` }));
    }
    if (f.rappelEnvoyeLe && !journal("RAPPEL", "factureId", f.id)) {
      liste.push(ancien({ cle: `r-${f.id}`, type: "RAPPEL", titre: `Rappel — facture ${f.numero}`, date: f.rappelEnvoyeLe, a: f.envoyeeA || "", url: `/api/abonnements/factures/${f.id}/pdf` }));
    }
  }
  for (const e of ententes) {
    if (e.demandeLe && e.courriel && !journal("ENTENTE", "ententeId", e.id)) {
      liste.push(ancien({ cle: `e-${e.id}`, type: "ENTENTE", titre: e.titre, date: e.demandeLe, a: e.courriel, preuve: e.empreinte ? { empreinte: e.empreinte } : null, url: `/api/abonnements/ententes/${e.id}/pdf?version=originale` }));
    }
    if (e.statut === "SIGNEE" && e.reponduLe && e.courriel && !journal("ENTENTE_SIGNEE", "ententeId", e.id)) {
      liste.push(ancien({ cle: `s-${e.id}`, type: "ENTENTE_SIGNEE", titre: `${e.titre} (signée)`, date: e.reponduLe, a: e.courriel, preuve: e.empreinteSignee ? { empreinte: e.empreinteSignee } : null, url: `/api/abonnements/ententes/${e.id}/pdf` }));
    }
  }
  for (const x of acces) {
    if (x.envoyeeLe && !journal("BIENVENUE", "abonnementId", x.abonnementId)) {
      liste.push(ancien({ cle: `b-${x.abonnementId}`, type: "BIENVENUE", titre: "Lettre de bienvenue", date: x.envoyeeLe, a: x.envoyeeA || "", envoyePar: x.envoyePar || null, url: null }));
    }
  }
  return liste.sort((p, q) => new Date(q.date) - new Date(p.date));
}
