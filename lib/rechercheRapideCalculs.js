// Recherche rapide (Ctrl+K, app/components/RechercheRapide.js) : ce qui ne
// touche pas à la base — mots qui nomment un type (« facture 1042 »), pages
// et actions qu'on peut ouvrir par leur nom, passages trouvés à mettre en
// évidence. Commun au serveur et à l'écran, vérifié par « npm run
// test:recherche ».
import { CLIENT } from "./client.js";
import { normaliserRecherche, motsRecherche, correspondRecherche } from "./recherche.js";

export const LONGUEUR_MIN = 2; // caractères avant de chercher dans la base
export const PAR_TYPE = 5; // résultats montrés par type
const MOTS_MAX = 6;

// Types de résultats, dans l'ordre où ils sortent à pertinence égale.
// mots : façons de les nommer en tête de la recherche (normalisées)
export const TYPES_RECHERCHE = {
  clients: { label: "Clients", icone: "personne", couleur: "#f59e0b", mots: ["client", "cliente", "clients"] },
  locataires: { label: "Locataires", icone: "personne", couleur: "#7c5cc4", mots: ["locataire", "locataires"] },
  coproprietaires: { label: "Copropriétaires", icone: "utilisateurs", couleur: "#2f7fd1", mots: ["coproprietaire", "coproprietaires", "proprietaire"] },
  occupants: { label: "Occupants", icone: "personne", couleur: "#2f7fd1", mots: ["occupant", "occupants", "locataire"] },
  vehicules: { label: "Véhicules", icone: "vehicule", couleur: "#ea580c", mots: ["vehicule", "vehicules", "plaque", "niv", "auto", "camion", "roulotte"] },
  vehiculesVente: { label: "Véhicules à vendre", icone: "etiquette", couleur: "#ea580c", mots: ["vehicule", "vehicules"] },
  bons: { label: "Bons de travail", icone: "outils", couleur: "#f59e0b", mots: ["bon", "bons"] },
  factures: { label: "Factures", icone: "document", couleur: "#8b5cf6", mots: ["facture", "factures"] },
  facturesVente: { label: "Factures de vente", icone: "document", couleur: "#8b5cf6", mots: ["facture", "factures", "vente"] },
  facturesAbo: { label: "Factures des abonnements", icone: "document", couleur: "#8b5cf6", mots: ["facture", "factures"] },
  abonnements: { label: "Abonnements", icone: "echange", couleur: "#f59e0b", mots: ["abonnement", "abonnements", "forfait"] },
  soumissions: { label: "Soumissions", icone: "crayon", couleur: "#0ea5e9", mots: ["soumission", "soumissions", "devis"] },
  rendezvous: { label: "Rendez-vous", icone: "calendrier", couleur: "#0ea5e9", mots: ["rdv"] },
  pieces: { label: "Pièces", icone: "boite", couleur: "#10b981", mots: ["piece", "pieces"] },
  fournisseurs: { label: "Fournisseurs", icone: "immeuble", couleur: "#10b981", mots: ["fournisseur", "fournisseurs"] },
  pneus: { label: "Pneus entreposés", icone: "pneu", couleur: "#475569", mots: ["pneu", "pneus"] },
  immeubles: { label: "Immeubles", icone: "immeuble", couleur: "#7c5cc4", mots: ["immeuble", "immeubles"] },
  logements: { label: "Logements", icone: "maison", couleur: "#7c5cc4", mots: ["logement", "logements", "local", "appartement", "app", "appart"] },
  reparations: { label: "Réparations", icone: "outils", couleur: "#7c5cc4", mots: ["reparation", "reparations"] },
  candidats: { label: "Demandes de location", icone: "epingle", couleur: "#7c5cc4", mots: ["candidat", "candidats", "candidate"] },
  batiments: { label: "Bâtiments", icone: "immeuble", couleur: "#2f7fd1", mots: ["batiment", "batiments"] },
  unites: { label: "Unités", icone: "maison", couleur: "#2f7fd1", mots: ["unite", "unites", "condo"] },
  demandes: { label: "Demandes de réparation", icone: "bulle", couleur: "#2f7fd1", mots: ["demande", "demandes"] },
  travaux: { label: "Bons de travail des bâtiments", icone: "outils", couleur: "#2f7fd1", mots: ["bon", "bons", "travaux"] },
  betes: { label: "Troupeau", icone: "drapeau", couleur: "#3f8f4a", mots: ["bete", "betes", "vache", "boucle"] },
  commandes: { label: "Commandes de pièces", icone: "panier", couleur: "#10b981", mots: ["commande", "commandes"] },
  depenses: { label: "Comptes à payer", icone: "banque", couleur: "#8b5cf6", mots: ["depense", "depenses", "facture", "factures"] },
  employes: { label: "Employés", icone: "utilisateurs", couleur: "#3b82f6", mots: ["employe", "employes", "employee"] },
};

// « facture 1042 » → { mots: ["1042"], types: ["factures", …], entier: ["facture", "1042"] }
// types : seulement si un mot de type est suivi d'autre chose. « entier »
// sert si ces types ne donnent rien (un client qui s'appelle « Bon »).
export function lireRecherche(texte) {
  const entier = motsRecherche(String(texte ?? "").slice(0, 100)).slice(0, MOTS_MAX);
  const types = entier.length > 1 ? Object.keys(TYPES_RECHERCHE).filter((t) => TYPES_RECHERCHE[t].mots.includes(entier[0])) : [];
  return { entier, mots: types.length ? entier.slice(1) : entier, types: types.length ? types : null };
}

export const assezLong = (texte) => normaliserRecherche(texte).replace(/ /g, "").length >= LONGUEUR_MIN;

// Groupes de résultats [{ type, resultats: [{ rang, … }] }] : le type qui a
// le meilleur résultat d'abord, puis l'ordre de TYPES_RECHERCHE. Entre types,
// un champ exact en vaut un autre (0, 1), un début aussi (2, 3) : un immeuble
// passe devant ses factures, un client devant ses bons.
export function classerGroupes(groupes) {
  const ordre = Object.keys(TYPES_RECHERCHE);
  const meilleur = (g) => Math.min(...g.resultats.map((r) => Math.floor(r.rang / 2)));
  return groupes
    .filter((g) => g.resultats.length > 0)
    .sort((a, b) => meilleur(a) - meilleur(b) || ordre.indexOf(a.type) - ordre.indexOf(b.type));
}

// Texte découpé pour mettre en évidence ce qui correspond, accents compris :
// « Hélène Côté », ["cot"] → [{ texte: "Hélène " }, { texte: "Cót", trouve: true }, …]
export function decouper(texte, mots) {
  const lettres = [...String(texte ?? "")];
  // Chaque lettre gardée une pour une (« œ » → « o ») : les positions concordent
  const plat = lettres.map((c) => normaliserRecherche(c)[0] || " ").join("");
  const trouve = new Array(lettres.length).fill(false);
  for (const mot of mots || []) {
    if (!mot) continue;
    for (let i = plat.indexOf(mot); i >= 0; i = plat.indexOf(mot, i + mot.length)) trouve.fill(true, i, i + mot.length);
  }
  const morceaux = [];
  lettres.forEach((c, i) => {
    const dernier = morceaux[morceaux.length - 1];
    if (dernier && dernier.trouve === trouve[i]) dernier.texte += c;
    else morceaux.push({ texte: c, trouve: trouve[i] });
  });
  return morceaux;
}

// ---------- Pages et actions ----------
// section : lien du menu qui donne l'accès — la page n'est offerte que s'il
// est au menu de la personne. aussi : autre lien exigé ; gerant : gérants
// seulement ; si : réglage du profil ; creer : action (« Nouveau bon »).
const P = (section, href, label, icone, mots = "", options = {}) => ({ section, href, label, icone, mots, ...options });
const PAGES = [
  P("/secretaire", "/secretaire/nouveau", "Nouveau bon de travail", "plus", "creer ajouter", { creer: true }),
  P("/secretaire", "/secretaire/operations/soumissions/nouvelle", "Nouvelle soumission", "plus", "creer ajouter devis", { creer: true }),
  P("/secretaire", "/secretaire/comptoir", "Facture comptoir", "plus", "creer nouvelle vente", { creer: true }),
  P("/secretaire/clients", "/secretaire/clients?nouveau=1", "Nouveau client", "utilisateurPlus", "creer ajouter", { creer: true }),
  P("/secretaire/inventaire", "/secretaire/inventaire?nouveau=1", "Nouvelle pièce", "plus", "creer ajouter inventaire", { creer: true }),
  P("/secretaire/inventaire", "/secretaire/inventaire?scanner=1", "Scanner une pièce", "camera", "code-barres etiquette scan", { creer: true }),
  P("/secretaire/calendrier", "/secretaire/calendrier/nouveau", "Nouveau rendez-vous", "plus", "creer ajouter rdv", { creer: true }),
  P("/pneus", "/pneus/nouveau", "Nouveau jeu de pneus", "plus", "creer ajouter entreposer", { creer: true }),
  P("/abonnements", "/abonnements/nouveau", "Nouvel abonnement", "plus", "creer ajouter", { creer: true }),
  P("/abonnements", "/abonnements/factures/nouvelle", "Nouvelle facture d'abonnement", "plus", "creer ajouter", { creer: true }),
  P("/gerant/paie", "/gerant/paie?nouveau=1", "Nouvelle paie", "plus", "creer ajouter calculer nouveau lot", { creer: true }),

  P("/secretaire", "/secretaire/operations/soumissions", "Soumissions", "crayon", "devis estimation"),
  P("/secretaire", "/secretaire/factures", "Factures", "document", "impayees encaisser paiement"),
  P("/secretaire", "/secretaire/factures/rapport-ventes", "Rapport de ventes", "graphique", "revenus"),
  P("/secretaire", "/secretaire/bareme-temps", "Barème de temps de l'atelier", "horloge", "temps habituel"),
  P("/secretaire/clients", "/secretaire/clients/rappels", "Rappels d'entretien", "cloche", "clients"),
  P("/secretaire/inventaire", "/secretaire/inventaire/commandes", "Commandes de pièces", "panier", "reapprovisionnement"),
  P("/secretaire/inventaire", "/secretaire/inventaire/vehicules", "Véhicules à vendre", "etiquette", "vente", { si: "vehiculesAVendre" }),
  P("/gerant/fournisseurs", "/gerant/comptabilite/comptes-a-payer", "Comptes à payer", "banque", "depenses factures fournisseurs nouvelle depense"),

  P("/gerant/comptabilite", "/gerant/comptabilite/transactions-bancaires", "Transactions bancaires", "echange", "banque releve import"),
  P("/gerant/comptabilite", "/gerant/comptabilite/rapprochement", "Rapprochement bancaire", "crochet", "conciliation banque"),
  P("/gerant/comptabilite", "/gerant/comptabilite/remise-gouvernementale", "Remises à payer", "banque", "tps tvq das retenues gouvernement"),
  P("/gerant/comptabilite", "/gerant/comptabilite/budget", "Budget et réel", "graphique", "previsions ecart"),
  P("/gerant/comptabilite", "/gerant/comptabilite/rapports", "Rapports comptables", "graphique", ""),
  P("/gerant/comptabilite", "/gerant/comptabilite/etat-resultats", "État des résultats", "tendance", "profits pertes benefice"),
  P("/gerant/comptabilite", "/gerant/comptabilite/bilan", "Bilan", "balance", "actif passif"),
  P("/gerant/comptabilite", "/gerant/comptabilite/rapports/tps-tvq", "Rapport de TPS et TVQ", "calculatrice", "taxes"),
  P("/gerant/comptabilite", "/gerant/comptabilite/rapports/balance-verification", "Balance de vérification", "balance", ""),
  P("/gerant/comptabilite", "/gerant/comptabilite/journal", "Journal des écritures", "livre", "grand livre"),
  P("/gerant/comptabilite", "/gerant/comptabilite/ecriture-manuelle", "Écriture manuelle", "crayon", "journal"),
  P("/gerant/comptabilite", "/gerant/comptabilite/immobilisations", "Immobilisations", "boite", "amortissement"),
  P("/gerant/comptabilite", "/gerant/comptabilite/fermeture", "Fermeture de période", "cadenas", "mois verrouiller"),

  P("/gerant/paie", "/gerant/paie/journal", "Journal de paie", "livre", ""),
  P("/gerant/paie", "/gerant/paie/fin-annee", "T4 et RL-1", "calculatrice", "fin d'annee feuillets impot"),
  P("/gerant/paie", "/gerant/paie/releves-emploi", "Relevés d'emploi", "document", "cessation re web"),
  P("/gerant/rapports", "/gerant/rapports/rentabilite", "Rentabilité par employé", "balance", "periode marge", { gerant: true }),
  P("/gerant/documents", "/gerant/documents/historique", "Historique des courriels", "courriel", "lettres envoyees"),

  P("/immobilier", "/immobilier/immeubles", "Immeubles", "immeuble", "logements"),
  P("/immobilier", "/immobilier/locataires", "Locataires", "utilisateurs", ""),
  P("/immobilier", "/immobilier/baux", "Baux et renouvellements", "presse", "bail avis hausse"),
  P("/immobilier", "/immobilier/loyers", "Loyers", "banque", "encaisser retards paiements"),
  P("/immobilier", "/immobilier/location", "À louer", "epingle", "annonce vacant candidats"),
  P("/immobilier", "/immobilier/reparations", "Réparations", "outils", "travaux"),
  P("/immobilier", "/immobilier/entretien", "Entretien préventif des immeubles", "calendrier", ""),
  P("/immobilier", "/immobilier/depenses", "Dépenses des immeubles", "tendance", "rendement"),
  P("/immobilier", "/immobilier/depenses/impot", "Revenus de location pour l'impôt", "calculatrice", "t776 tp-128"),
  P("/immobilier", "/immobilier/budget", "Budget des immeubles", "graphique", "previsions"),
  P("/immobilier", "/immobilier/releve-31", "Relevé 31", "calculatrice", "rl-31 impot"),
  P("/immobilier", "/immobilier/documents", "Documents de l'Immobilier", "document", ""),
  P("/immobilier", "/immobilier/modeles", "Modèles de lettres", "crayon", "avis"),
  P("/immobilier", "/immobilier/memos", "Mémos de l'Immobilier", "bulle", "notes rappels"),
  P("/immobilier", "/immobilier/locateur", "Fiche du locateur", "personne", "proprietaire"),
  P("/immobilier", "/immobilier/automatisations", "Automatisations de l'Immobilier", "reglages", "rappels interac prelevement"),

  P("/copropriete", "/copropriete/batiments", "Bâtiments", "immeuble", ""),
  P("/copropriete", "/copropriete/unites", "Unités", "maison", "stationnements rangements quotes-parts"),
  P("/copropriete", "/copropriete/coproprietaires", "Copropriétaires", "utilisateurs", "proprietaires"),
  P("/copropriete", "/copropriete/finances", "Charges communes", "banque", "cotisations budget depenses fonds comptes a recevoir"),
  P("/copropriete", "/copropriete/entretien", "Entretien et travaux", "outils", "demandes bons"),
  P("/copropriete", "/copropriete/carnet", "Carnet d'entretien", "livre", "loi 16"),
  P("/copropriete", "/copropriete/assemblees", "Assemblées", "urne", "votes proces-verbal convocation"),
  P("/copropriete", "/copropriete/documents", "Documents de la Copropriété", "document", ""),
  P("/copropriete", "/copropriete/memos", "Mémos de la Copropriété", "bulle", "notes rappels"),
  P("/copropriete", "/copropriete/automatisations", "Automatisations de la Copropriété", "reglages", "rappels interac prelevement"),

  P("/elevage", "/elevage/viande", "Viande et ventes", "boite", "paquets lots"),
  P("/elevage", "/elevage/coupes", "Coupes de viande", "etiquette", "prix"),
  P("/elevage", "/elevage/registre", "Registre des déplacements", "presse", "attestra atq"),

  P("/abonnements", "/abonnements/clients", "Clients des abonnements", "utilisateurs", ""),
  P("/abonnements", "/abonnements/factures", "Factures des abonnements", "document", ""),
  P("/abonnements", "/abonnements/depenses", "Dépenses par client", "tendance", ""),
  P("/abonnements", "/abonnements/rentabilite", "Rentabilité par client", "balance", "marge"),
  P("/abonnements", "/abonnements/documents", "Bibliothèque de documents", "document", "pdf"),
  P("/abonnements", "/abonnements/parc", "Parc des installations", "globe", "version railway", { si: "parcInstallations" }),
  P("/abonnements", "/abonnements/reglages", "Réglages des abonnements", "reglages", "automatisations entente"),
];

// Mots de plus pour les liens du menu
const MOTS_MENU = {
  "/gerant": "tableau de bord",
  "/secretaire": "bons de travail",
  "/secretaire/calendrier": "rendez-vous agenda",
  "/mecanicien": "poincon chrono",
  "/secretaire/inventaire": "pieces stock",
  "/gerant/feuilles-temps": "heures quarts pointage",
  "/gerant/parametres": "taxes sauvegarde horaire roles acces reglages",
  "/gerant/paie": "salaires",
  "/immobilier": "logements loyers",
  "/copropriete": "syndicat condo",
  "/elevage": "troupeau betes",
};

// Pages que la personne peut ouvrir : liens de son menu, puis leurs pages.
// liens : [{ href, label, icone, groupe, couleur }] (EnTete.js)
export function pagesOffertes(liens, { gerant = false, client = CLIENT } = {}) {
  const parHref = new Map(liens.map((l) => [l.href, l]));
  const menu = liens.map((l) => ({ href: l.href, label: l.label, icone: l.icone, groupe: l.groupe, couleur: l.couleur, mots: MOTS_MENU[l.href] || "" }));
  const sous = PAGES
    .filter((p) => parHref.has(p.section) && !parHref.has(p.href) && (!p.gerant || gerant) && (!p.si || client[p.si]))
    .map(({ section, href, label, icone, mots, creer }) => {
      const parent = parHref.get(section);
      return { href, label, icone, mots, creer: !!creer, groupe: parent.groupe, couleur: parent.couleur, sous: parent.label };
    });
  return [...menu, { href: "/mon-compte", label: "Mon compte", icone: "personne", groupe: "Configuration", mots: "cle d'acces signature mot de passe" }, ...sous];
}

// Pages dont le nom (ou un de ses mots) correspond : celles qui commencent
// par la recherche d'abord, puis celles qui la contiennent dans leur nom
export function chercherPages(texte, pages, limite = 6) {
  const mots = motsRecherche(texte);
  if (!mots.length) return [];
  const q = mots.join(" ");
  const rang = (p) => {
    const nom = normaliserRecherche(p.label);
    if (nom.startsWith(q)) return 0;
    if (mots.every((m) => ` ${nom}`.includes(` ${m}`))) return 1;
    return correspondRecherche(mots, p.label) ? 2 : 3;
  };
  // Un seul caractère, ou un mot au milieu d'un autre : pas assez précis
  return pages
    .filter((p) => mots.every((m) => ` ${normaliserRecherche(`${p.label} ${p.mots}`)}`.includes(` ${m}`)))
    .map((p, i) => ({ p, i, r: rang(p) }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .slice(0, limite)
    .map(({ p, r }) => ({ ...p, rang: r }));
}
