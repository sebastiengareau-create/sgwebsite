// Recherche rapide (Ctrl+K) : un nom, un téléphone, une plaque, un NIV ou un
// numéro cherché partout à la fois dans ce que la personne peut ouvrir —
// mêmes règles que le menu (section permise à son rôle, module actif).
// Accents, majuscules, tirets et espaces confondus, comme lib/recherche.js,
// mais comparés par la base : rien n'est lu au complet à chaque lettre tapée.
import { prisma } from "./prisma";
import { aAccesSection, nomAffichageRole, CLES_MODULES } from "./auth";
import { lireParametres } from "./parametres";
import { SECTIONS_EMPRUNTABLES, moduleActif } from "./sectionsMenu";
import { CLIENT } from "./client";
import { libelleVehicule } from "./vehicules";
import { dateQuebecStr } from "./temps";
import { formaterQte } from "./quantites";
import { nomLogement, STATUTS_REPARATION } from "./immobilierCalculs";
import { libelleUnite, STATUTS_DEMANDE, STATUTS_TRAVAIL } from "./coproprieteCalculs";
import { STATUTS_CANDIDAT } from "./relocationCalculs";
import { STATUTS_ABONNEMENT } from "./abonnementsCalculs";
import { TYPES_RECHERCHE, PAR_TYPE, lireRecherche, assezLong, classerGroupes } from "./rechercheRapideCalculs";

const VERT = "#4d9a4a", AMBRE = "#d98a2b", ROUGE = "#c2453b", GRIS = "#8a8579", BLEU = "#4c84c9";
const etat = (label, couleur) => ({ label, couleur });
const etatDe = (liste, code) => { const s = liste.find((x) => x.code === code); return s ? etat(s.label, s.couleur) : null; };
const argent = (n) => new Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD" }).format(Number(n) || 0);
const jour = (d, options) => (d ? new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Toronto", ...options }).format(new Date(d)) : null);
const joindre = (...parties) => parties.filter(Boolean).join(" · ");

const paiement = (statut, total, paye) => {
  if (statut === "ANNULEE") return etat("Annulée", GRIS);
  if (statut === "PAYEE") return etat("Payée", VERT);
  return Number(paye) > 0 ? etat(`Solde ${argent(total - paye)}`, AMBRE) : etat("Impayée", ROUGE);
};
const etatBon = (b) => {
  if (b.statut === "TERMINE") return etat("Facturé", VERT);
  if (b.pretLe) return etat("Prêt", BLEU);
  return b.statut === "EN_COURS" ? etat("En cours", AMBRE) : etat("En attente", GRIS);
};
const etatSoumission = (s) => {
  if (s.statut === "FACTUREE") return etat("Facturée", VERT);
  if (s.statut === "ACCEPTEE" || s.bonId) return etat("Bon créé", VERT);
  if (s.statut === "REFUSEE" || s.reponseClient === "REFUSEE") return etat("Refusée", ROUGE);
  return s.reponseClient === "APPROUVEE" ? etat("Approuvée en ligne", BLEU) : etat("En attente", AMBRE);
};
const ETATS_COMMANDE = { BROUILLON: etat("À passer", GRIS), ENVOYEE: etat("En route", BLEU), RECUE_PARTIELLE: etat("Reçue en partie", AMBRE), RECUE: etat("Reçue", VERT), ANNULEE: etat("Annulée", GRIS) };
const ETATS_PNEUS = { ENTREPOSE: etat("À l'entrepôt", VERT), POSE: etat("Posé", BLEU), REMIS: etat("Remis", GRIS) };
const SAISONS = { HIVER: "Pneus d'hiver", ETE: "Pneus d'été", QUATRE_SAISONS: "Pneus quatre saisons" };
const ETATS_BETE = { ACTIVE: etat("Au troupeau", VERT), ABATTUE: etat("Abattue", GRIS), VENDUE: etat("Vendue", GRIS), MORTE: etat("Morte", GRIS) };

// ---------- Où chercher ----------
// si(acces) : offert à la personne ; de : FROM ; ou : condition de plus ;
// champs : colonnes fouillées, la première étant celle qui identifie la
// fiche (numéro ou nom) ; lire : colonnes lues ; ordre : la plus récente
// d'abord, à pertinence égale ; vers(ligne) → le résultat affiché.
// Aucune valeur de la personne n'entre dans ces textes : ses mots passent en
// paramètres ($1, $2…).
const VEHICULE = (v) => [`${v}.marque`, `${v}.modele`, `${v}.annee::text`, `${v}.plaque`, `${v}.niv`];
const LIRE_VEHICULE = (v) => `${v}.annee, ${v}.marque, ${v}.modele, ${v}.version, ${v}.plaque`;
const SOURCES = {
  clients: {
    si: (a) => a.clients || a.abonnements,
    de: `"Client" c`,
    champs: ["c.nom", "c.numero", "c.telephone", "c.courriel", "c.adresse", "c.ville"],
    lire: "c.id, c.nom, c.telephone, c.ville", ordre: `c."creeLe"`,
    vers: (r, a) => ({ titre: r.nom, detail: joindre(r.telephone, r.ville), href: `${a.clients ? "/secretaire/clients" : "/abonnements/clients"}/${r.id}` }),
  },
  // Les véhicules à vendre ont leur propre fiche (ci-dessous)
  vehicules: {
    si: (a) => a.clients,
    de: `"Vehicule" v JOIN "Client" c ON c.id = v."clientId"`,
    ou: `NOT EXISTS (SELECT 1 FROM "VehiculeVente" vv WHERE vv."vehiculeId" = v.id AND vv.statut = 'EN_STOCK')`,
    champs: ["v.plaque", "v.niv", "v.marque", "v.modele", "v.version", "v.annee::text"],
    lire: `v.id, c.id AS "clientId", c.nom, ${LIRE_VEHICULE("v")}`, ordre: `v."creeLe"`,
    vers: (r) => ({ titre: libelleVehicule(r) || "Véhicule", detail: joindre(r.plaque, r.nom), href: `/secretaire/clients/${r.clientId}` }),
  },
  vehiculesVente: {
    si: (a) => a.inventaire && CLIENT.vehiculesAVendre,
    de: `"VehiculeVente" vv JOIN "Vehicule" v ON v.id = vv."vehiculeId"`,
    champs: ["vv.numero", ...VEHICULE("v")],
    lire: `vv.id, vv.numero, vv.statut, vv."prixDemande", ${LIRE_VEHICULE("v")}`, ordre: `vv."creeLe"`,
    vers: (r) => ({ titre: libelleVehicule(r) || r.numero, detail: joindre(r.numero, r.prixDemande > 0 && argent(r.prixDemande)), etat: r.statut === "VENDU" ? etat("Vendu", GRIS) : etat("En stock", VERT), href: `/secretaire/inventaire/vehicules/${r.id}` }),
  },
  // L'horodateur ouvre les bons à faire ; l'historique va avec les Opérations
  bons: {
    si: (a) => a.operations || a.horodateur,
    de: `"BonTravail" b JOIN "Client" c ON c.id = b."clientId" LEFT JOIN "Vehicule" v ON v.id = b."vehiculeId"`,
    ou: (a) => (a.operations ? "TRUE" : `b.statut <> 'TERMINE'`),
    champs: ["b.numero", `coalesce(b."clientNomAffiche", c.nom)`, "c.nom", ...VEHICULE("v")],
    lire: `b.id, b.numero, b.statut, b."pretLe", b."creeLe", coalesce(b."clientNomAffiche", c.nom) AS nom, ${LIRE_VEHICULE("v")}`, ordre: `b."creeLe"`,
    vers: (r) => ({ titre: `Bon ${r.numero}`, detail: joindre(r.nom, libelleVehicule(r), jour(r.creeLe)), etat: etatBon(r), href: `/bons/${r.id}` }),
  },
  factures: {
    si: (a) => a.operations,
    de: `"Facture" f JOIN "BonTravail" b ON b.id = f."bonId" JOIN "Client" c ON c.id = b."clientId" LEFT JOIN "Vehicule" v ON v.id = b."vehiculeId"`,
    champs: ["f.numero", `coalesce(b."clientNomAffiche", c.nom)`, "c.nom", "b.numero", "v.plaque"],
    lire: `f.id, b.id AS "bonId", f.numero, f.statut, f."totalAvecTaxes", f."montantPaye", f."dateEmission", coalesce(b."clientNomAffiche", c.nom) AS nom`, ordre: `f."dateEmission"`,
    vers: (r) => ({ titre: `Facture ${r.numero}`, detail: joindre(r.nom, argent(r.totalAvecTaxes), jour(r.dateEmission)), etat: paiement(r.statut, r.totalAvecTaxes, r.montantPaye), href: `/bons/${r.bonId}` }),
  },
  facturesVente: {
    si: (a) => a.inventaire && CLIENT.vehiculesAVendre,
    de: `"FactureVente" f JOIN "Client" c ON c.id = f."clientId"`,
    champs: ["f.numero", "c.nom"],
    lire: `f.id, f."vehiculeVenteId", f.numero, f.statut, f."totalAvecTaxes", f."dateEmission", c.nom`, ordre: `f."dateEmission"`,
    vers: (r) => ({ titre: `Facture ${r.numero}`, detail: joindre(r.nom, argent(r.totalAvecTaxes), jour(r.dateEmission)), etat: paiement(r.statut, r.totalAvecTaxes, 0), href: `/secretaire/inventaire/vehicules/${r.vehiculeVenteId}` }),
  },
  soumissions: {
    si: (a) => a.operations,
    de: `"Soumission" s LEFT JOIN "Vehicule" v ON v.id = s."vehiculeId"`,
    champs: ["s.numero", `s."clientNom"`, `s."clientTelephone"`, `s."vehiculeInfo"`, "v.plaque", "v.niv"],
    lire: `s.id, s.numero, s.statut, s."bonId", s."reponseClient", s."clientNom", s."vehiculeInfo", s."creeLe"`, ordre: `s."creeLe"`,
    vers: (r) => ({ titre: `Soumission ${r.numero}`, detail: joindre(r.clientNom, r.vehiculeInfo, jour(r.creeLe)), etat: etatSoumission(r), href: `/secretaire/operations/soumissions/${r.id}/modifier` }),
  },
  rendezvous: {
    si: (a) => a.calendrier,
    de: `"RendezVous" r`, ou: `r.statut <> 'ANNULE'`,
    champs: [`r."clientNom"`, `r."clientTelephone"`, "r.motif", `r."vehiculeInfo"`],
    lire: `r.id, r."clientNom", r.motif, r.date`, ordre: "r.date",
    vers: (r) => ({ titre: r.clientNom, detail: joindre(jour(r.date, { hour: "2-digit", minute: "2-digit" }), r.motif), href: `/secretaire/calendrier?date=${dateQuebecStr(r.date)}` }),
  },
  pieces: {
    si: (a) => a.inventaire,
    de: `"Piece" p`,
    champs: ["p.numero", "p.nom", `p."codeBarre"`, `array_to_string(p."autresNumeros", '|')`, "p.emplacement"],
    lire: `p.id, p.nom, p.numero, p.qte, p."qteMin", p.emplacement, p.actif, p."estKit"`, ordre: `p."syncLe"`,
    vers: (r) => ({
      titre: r.nom, detail: joindre(r.numero, r.emplacement && `Empl. ${r.emplacement}`), href: `/secretaire/inventaire/${r.id}`,
      etat: !r.actif ? etat("Désactivée", GRIS) : r.estKit ? etat("Kit", BLEU) : etat(`${formaterQte(r.qte)} en stock`, r.qte <= 0 ? ROUGE : r.qte <= r.qteMin ? AMBRE : VERT),
    }),
  },
  commandes: {
    si: (a) => a.inventaire,
    de: `"CommandeFournisseur" k JOIN "Fournisseur" f ON f.id = k."fournisseurId"`,
    champs: ["k.numero", "f.nom"],
    lire: `k.id, k.numero, k.statut, k."creeLe", f.nom`, ordre: `k."creeLe"`,
    vers: (r) => ({ titre: `Commande ${r.numero}`, detail: joindre(r.nom, jour(r.creeLe)), etat: ETATS_COMMANDE[r.statut], href: `/secretaire/inventaire/commandes/${r.id}` }),
  },
  fournisseurs: {
    si: (a) => a.fournisseurs,
    de: `"Fournisseur" f`,
    champs: ["f.nom", "f.numero", "f.telephone", "f.courriel", "f.ville"],
    lire: "f.id, f.nom, f.telephone, f.ville, f.actif", ordre: `f."creeLe"`,
    vers: (r) => ({ titre: r.nom, detail: joindre(r.telephone, r.ville), etat: r.actif ? null : etat("Inactif", GRIS), href: `/gerant/fournisseurs/${r.id}` }),
  },
  depenses: {
    si: (a) => a.fournisseurs,
    de: `"Depense" d JOIN "Fournisseur" f ON f.id = d."fournisseurId"`,
    champs: ["d.description", "f.nom", `d."referenceVersement"`],
    lire: `d.id, d.description, d.montant, d.statut, d."dateFacture", f.nom`, ordre: `d."dateFacture"`,
    vers: (r) => ({ titre: r.description || r.nom, detail: joindre(r.nom, argent(r.montant), jour(r.dateFacture)), etat: r.statut === "PAYEE" ? etat("Payée", VERT) : etat("À payer", ROUGE), href: `/gerant/comptabilite/comptes-a-payer/${r.id}` }),
  },
  pneus: {
    si: (a) => a.pneus,
    de: `"JeuPneus" j JOIN "Client" c ON c.id = j."clientId" LEFT JOIN "Vehicule" v ON v.id = j."vehiculeId"`,
    champs: ["j.numero", "c.nom", "j.emplacement", "j.dimension", "j.marque", "v.plaque"],
    lire: "j.id, j.numero, j.saison, j.dimension, j.emplacement, j.statut, c.nom", ordre: `j."creeLe"`,
    vers: (r) => ({ titre: `${r.numero} — ${SAISONS[r.saison] || "Pneus"}`, detail: joindre(r.nom, r.dimension, r.statut === "ENTREPOSE" && r.emplacement), etat: ETATS_PNEUS[r.statut], href: `/pneus/${r.id}` }),
  },
  employes: {
    si: (a) => a.employes,
    de: `"User" u`,
    champs: ["u.nom", `u."numeroEmploye"`, "u.telephone", "u.courriel"],
    lire: "u.id, u.nom, u.role, u.telephone, u.actif", ordre: `u."creeLe"`,
    vers: async (r) => ({ titre: r.nom, detail: joindre(await nomAffichageRole(r.role), r.telephone), etat: r.actif ? null : etat("Désactivé", GRIS), href: `/gerant/employes/${r.id}` }),
  },

  // ---------- Immobilier ----------
  locataires: {
    si: (a) => a.immobilier,
    de: `"LocataireImmo" l LEFT JOIN LATERAL (
      SELECT g.type, g.numero, i.nom FROM "_BailImmoToLocataireImmo" x JOIN "BailImmo" b ON b.id = x."A" JOIN "LogementImmo" g ON g.id = b."logementId" JOIN "ImmeubleImmo" i ON i.id = g."immeubleId"
      WHERE x."B" = l.id AND b.statut = 'ACTIF' ORDER BY b."dateDebut" DESC LIMIT 1) o ON TRUE`,
    champs: ["l.nom", "l.telephone", "l.telephone2", "l.courriel"],
    lire: `l.id, l.nom, l.telephone, o.type, o.numero, o.nom AS immeuble`, ordre: `l."creeLe"`,
    vers: (r) => ({ titre: r.nom, detail: joindre(r.numero && nomLogement(r), r.immeuble, r.telephone), etat: r.numero ? null : etat("Sans bail en cours", GRIS), href: `/immobilier/locataires/${r.id}` }),
  },
  logements: {
    si: (a) => a.immobilier,
    de: `"LogementImmo" g JOIN "ImmeubleImmo" i ON i.id = g."immeubleId"`,
    champs: ["g.numero", `g."adresseCivique"`, "i.nom", "i.adresse"],
    lire: `g.id, g.type, g.numero, g.pieces, i.nom, i.adresse`, ordre: `g."creeLe"`,
    vers: (r) => ({ titre: `${nomLogement(r)} · ${r.nom}`, detail: joindre(r.pieces, r.adresse), href: `/immobilier/logements/${r.id}` }),
  },
  immeubles: {
    si: (a) => a.immobilier,
    de: `"ImmeubleImmo" i`,
    champs: ["i.nom", "i.adresse", "i.ville"],
    lire: "i.id, i.nom, i.adresse, i.ville", ordre: `i."creeLe"`,
    vers: (r) => ({ titre: r.nom, detail: joindre(r.adresse, r.ville), href: `/immobilier/immeubles/${r.id}` }),
  },
  reparations: {
    si: (a) => a.immobilier,
    de: `"ReparationImmo" r JOIN "ImmeubleImmo" i ON i.id = r."immeubleId" LEFT JOIN "LogementImmo" g ON g.id = r."logementId"`,
    champs: ["r.numero", "r.titre", "r.entrepreneur", `r."numeroFacture"`, "i.nom"],
    lire: `r.id, r.numero, r.titre, r.statut, i.nom AS immeuble, g.type, g.numero AS logement`, ordre: `r."creeLe"`,
    vers: (r) => ({ titre: r.titre, detail: joindre(r.numero, r.logement && nomLogement({ type: r.type, numero: r.logement }), r.immeuble), etat: etatDe(STATUTS_REPARATION, r.statut), href: `/immobilier/reparations/${r.id}` }),
  },
  candidats: {
    si: (a) => a.immobilier,
    de: `"CandidatImmo" k JOIN "AnnonceImmo" a ON a.id = k."annonceId"`,
    champs: ["k.nom", "k.telephone", "k.courriel"],
    lire: `k.id, k.nom, k.telephone, k.statut, a.id AS "annonceId", a.titre`, ordre: `k."creeLe"`,
    vers: (r) => ({ titre: r.nom, detail: joindre(r.titre, r.telephone), etat: etatDe(STATUTS_CANDIDAT, r.statut), href: `/immobilier/location/${r.annonceId}` }),
  },

  // ---------- Copropriété ----------
  coproprietaires: {
    si: (a) => a.copropriete,
    de: `"CoproprietaireCopro" o LEFT JOIN LATERAL (
      SELECT string_agg(DISTINCT u.numero, ', ') AS unites FROM "ProprieteCopro" p JOIN "UniteCopro" u ON u.id = p."uniteId"
      WHERE p."coproprietaireId" = o.id AND (p."dateFin" IS NULL OR p."dateFin" > now())) q ON TRUE`,
    champs: ["o.nom", "o.telephone", "o.telephone2", "o.courriel"],
    lire: "o.id, o.nom, o.telephone, q.unites", ordre: `o."creeLe"`,
    vers: (r) => ({ titre: r.nom, detail: joindre(r.unites && `Unité ${r.unites}`, r.telephone), etat: r.unites ? null : etat("Ancien", GRIS), href: `/copropriete/coproprietaires/${r.id}` }),
  },
  occupants: {
    si: (a) => a.copropriete,
    de: `"OccupantCopro" o JOIN "UniteCopro" u ON u.id = o."uniteId" LEFT JOIN "BatimentCopro" b ON b.id = u."batimentId"`,
    ou: `(o."dateFin" IS NULL OR o."dateFin" > now())`,
    champs: ["o.nom", "o.telephone", "o.courriel"],
    lire: `o.id, o.nom, o.telephone, u.id AS "uniteId", u.numero, b.nom AS batiment`, ordre: `o."creeLe"`,
    vers: (r) => ({ titre: r.nom, detail: joindre(libelleUnite({ numero: r.numero, batiment: { nom: r.batiment } }, true), r.telephone), href: `/copropriete/unites/${r.uniteId}` }),
  },
  unites: {
    si: (a) => a.copropriete,
    de: `"UniteCopro" u LEFT JOIN "BatimentCopro" b ON b.id = u."batimentId"`,
    champs: ["u.numero", `u."numeroLot"`, "b.nom"],
    lire: `u.id, u.numero, u."numeroLot", b.nom, b.adresse`, ordre: `u."creeLe"`,
    vers: (r) => ({ titre: libelleUnite({ numero: r.numero, batiment: { nom: r.nom } }, true), detail: joindre(r.numeroLot && `Lot ${r.numeroLot}`, r.adresse), href: `/copropriete/unites/${r.id}` }),
  },
  batiments: {
    si: (a) => a.copropriete,
    de: `"BatimentCopro" b`,
    champs: ["b.nom", "b.adresse", "b.ville"],
    lire: "b.id, b.nom, b.adresse, b.ville", ordre: `b."creeLe"`,
    vers: (r) => ({ titre: r.nom, detail: joindre(r.adresse, r.ville), href: `/copropriete/batiments/${r.id}` }),
  },
  demandes: {
    si: (a) => a.copropriete,
    de: `"DemandeCopro" d LEFT JOIN "UniteCopro" u ON u.id = d."uniteId" LEFT JOIN "BatimentCopro" b ON b.id = d."batimentId"`,
    champs: ["d.numero", "d.titre", "d.emplacement"],
    lire: `d.id, d.numero, d.titre, d.statut, u.numero AS unite, d.emplacement, b.nom AS batiment`, ordre: `d."creeLe"`,
    vers: (r) => ({ titre: r.titre, detail: joindre(r.numero, r.unite ? `Unité ${r.unite}` : r.emplacement, r.batiment), etat: etatDe(STATUTS_DEMANDE, r.statut), href: `/copropriete/demandes/${r.id}` }),
  },
  travaux: {
    si: (a) => a.copropriete,
    de: `"TravailCopro" t LEFT JOIN "Fournisseur" f ON f.id = t."fournisseurId" LEFT JOIN "BatimentCopro" b ON b.id = t."batimentId"`,
    champs: ["t.numero", "t.titre", `t."numeroFacture"`, "f.nom"],
    lire: `t.id, t.numero, t.titre, t.statut, f.nom, b.nom AS batiment`, ordre: `t."creeLe"`,
    vers: (r) => ({ titre: r.titre, detail: joindre(r.numero, r.nom, r.batiment), etat: etatDe(STATUTS_TRAVAIL, r.statut), href: `/copropriete/travaux/${r.id}` }),
  },

  // ---------- Élevage, Abonnements ----------
  betes: {
    si: (a) => a.elevage,
    de: `"Bete" b`,
    champs: ["b.numero", "b.nom", "b.identifiant"],
    lire: "b.id, b.numero, b.nom, b.identifiant, b.statut", ordre: `b."creeLe"`,
    vers: (r) => ({ titre: joindre(r.numero, r.nom), detail: r.identifiant && `Boucle ${r.identifiant}`, etat: ETATS_BETE[r.statut], href: `/elevage/${r.id}` }),
  },
  abonnements: {
    si: (a) => a.abonnements,
    de: `"Abonnement" a JOIN "Client" c ON c.id = a."clientId"`,
    champs: ["a.titre", "c.nom", `a."contactNom"`, `a."contactCourriel"`],
    lire: "a.id, a.titre, a.statut, c.nom", ordre: `a."creeLe"`,
    vers: (r) => ({ titre: r.titre, detail: r.nom, etat: etatDe(STATUTS_ABONNEMENT, r.statut), href: `/abonnements/${r.id}` }),
  },
  facturesAbo: {
    si: (a) => a.abonnements,
    de: `"FactureAbonnement" f JOIN "Client" c ON c.id = f."clientId"`,
    champs: ["f.numero", "c.nom"],
    lire: `f.id, f.numero, f.statut, f.total, f."montantPaye", f."dateEmission", c.nom`, ordre: `f."dateEmission"`,
    vers: (r) => ({ titre: `Facture ${r.numero}`, detail: joindre(r.nom, argent(r.total), jour(r.dateEmission)), etat: paiement(r.statut, r.total, r.montantPaye), href: `/abonnements/factures/${r.id}` }),
  },
};

// ---------- Requête ----------
// Texte sans accents ni majuscules, comme normaliserRecherche
const AVEC_ACCENTS = "ÀÂÄÁÃÅàâäáãåÇçÈÉÊËèéêëÌÍÎÏìíîïÑñÒÓÔÖÕòóôöõÙÚÛÜùúûüÝÿý";
const SANS_ACCENTS = "aaaaaaaaaaaacceeeeeeeeiiiiiiiinnoooooooooouuuuuuuuyyy";
// Ponctuation → espace, d'un même coup : bien plus rapide qu'une expression
// régulière sur des dizaines de milliers de fiches
const PONCTUATION = "!\"#$%&'()*+,-./:;<=>?@[\\]^_`{}~\t\n\r\u00a0\u202f–—’‘“”«»°·•";
const texteSql = (t) => `'${t.replace(/'/g, "''")}'`;
const uniforme = (sql) => `lower(translate(replace(replace(replace(replace(${sql}, 'œ', 'oe'), 'Œ', 'oe'), 'æ', 'ae'), 'Æ', 'ae'), ${texteSql(AVEC_ACCENTS + PONCTUATION)}, ${texteSql(SANS_ACCENTS + " ".repeat(PONCTUATION.length))}))`;

// Premier tri, sur le texte tel quel : chaque mot, ses lettres accentuées ou
// non et séparées ou non par un espace ou un tiret (« cote » → c, o ou ô, t,
// e ou é…). Trop large plutôt que trop étroit : seules les fiches retenues
// sont mises en forme et comparées pour vrai — mettre en forme des dizaines
// de milliers de fiches prendrait plus d'une seconde.
const VARIANTES = {};
[...AVEC_ACCENTS].forEach((c, i) => { const l = SANS_ACCENTS[i]; VARIANTES[l] = (VARIANTES[l] || l) + c; });
const LETTRE = (l) => (VARIANTES[l] ? `[${VARIANTES[l]}]` : l);
const ENTRE = "[^[:alnum:]|]*";
const motif = (mot) => [...mot.matchAll(/oe|ae|./g)]
  .map(([l]) => (l.length === 2 ? `(${l === "oe" ? "œ|Œ" : "æ|Æ"}|${LETTRE(l[0])}${ENTRE}${LETTRE(l[1])})` : LETTRE(l))).join(ENTRE);
// Un ou deux caractères : au début d'un mot seulement (« 4 » : aussi « 004 »)
const motifMot = (mot) => (mot.length < 3 ? `(^|[^[:alnum:]])${/^\d/.test(mot) ? "0*" : ""}${motif(mot)}` : motif(mot));
// Une recherche encore vague (« 20 ») retient des milliers de fiches : celles
// qui commencent ainsi, puis les plus récentes, suffisent
const RETENUES_MAX = 2000;

// Pour chaque fiche : « mots » (tous ses champs, un espace entre les mots) et
// « colle » (chaque champ sans espace ni tiret, entre des « | ») — « 418555 »
// trouve « (418) 555-0122 », « abc123 » trouve « ABC 123 ».
// Pertinence : 0 le numéro ou le nom exact, 1 un autre champ exact, 2 un
// champ qui commence ainsi, 3 des mots qui commencent ainsi, 4 le reste.
// OFFSET 0 : le texte de chaque fiche est mis en forme une seule fois (sinon
// la base le refait à chaque comparaison).
function requete(source, acces, mots) {
  const ou = typeof source.ou === "function" ? source.ou(acces) : source.ou || "TRUE";
  const [entier, ...params] = [mots.join(""), ...mots].map((_, i) => `$${i + 1}::text`);
  const motifs = mots.map((_, i) => `brut ~* $${mots.length + 2 + i}::text`);
  const long = mots.join("").length >= 3;
  const motifEntier = `$${2 * mots.length + 2}::text`;
  // « facture 4 » trouve FAC-004 : un petit nombre cherché aussi sur trois chiffres
  const numero = (i) => (/^\d{1,2}$/.test(mots[i]) ? ` OR strpos(mots, ' ' || lpad(${params[i]}, 3, '0') || ' ') > 0` : "");
  const debuts = params.map((p, i) => `(strpos(mots, ' ' || ${p}) > 0${numero(i)})`);
  // Un ou deux caractères : seulement au début d'un mot
  const trouve = params.map((p, i) => (mots[i].length < 3 ? debuts[i] : `strpos(colle, ${p}) > 0`));
  return `
    SELECT *, CASE
        WHEN strpos(colle, '|' || ${entier} || '|') = 1 THEN 0
        WHEN strpos(colle, '|' || ${entier} || '|') > 0 THEN 1
        WHEN strpos(colle, '|' || ${entier}) > 0${mots.length === 1 ? numero(0) : ""} THEN 2
        WHEN ${debuts.join(" AND ")} THEN 3 ELSE 4 END AS rang
    FROM (
      SELECT *, ' ' || replace(plat, '|', ' ') || ' ' AS mots, '|' || replace(plat, ' ', '') || '|' AS colle
      FROM (
        SELECT *, ${uniforme("brut")} AS plat
        FROM (SELECT * FROM (SELECT ${source.lire}, ${source.ordre} AS ordre, concat_ws('|', ${source.champs.join(", ")}) AS brut FROM ${source.de} WHERE ${ou} OFFSET 0) toutes
        WHERE (${motifs.join(" AND ")}) ${long ? `OR brut ~* ${motifEntier}` : ""}
        ORDER BY brut ~* ('^' || ${motifEntier}) DESC, ordre DESC NULLS LAST LIMIT ${RETENUES_MAX}) retenues
      ) fiches OFFSET 0
    ) textes
    WHERE (${trouve.join(" AND ")}) ${long ? `OR strpos(colle, ${entier}) > 0` : ""}
    ORDER BY rang, ordre DESC NULLS LAST
    LIMIT ${PAR_TYPE + 1}`;
}

// Sections que la personne peut ouvrir : { clients: true, … }
async function accesDe(session) {
  const modules = await lireParametres(CLES_MODULES);
  const sections = SECTIONS_EMPRUNTABLES.filter((s) => moduleActif(s, modules));
  const permis = await Promise.all(sections.map((s) => aAccesSection(session, s.cle)));
  return Object.fromEntries(sections.filter((_, i) => permis[i]).map((s) => [s.cle, true]));
}

async function chercher(types, acces, mots) {
  let incomplet = false;
  const groupes = await Promise.all(types.map(async (type) => {
    const source = SOURCES[type];
    try {
      const lignes = await prisma.$queryRawUnsafe(requete(source, acces, mots), mots.join(""), ...mots, ...mots.map(motifMot), motif(mots.join("")));
      const resultats = await Promise.all(lignes.slice(0, PAR_TYPE).map(async (l) => ({ id: l.id, rang: Number(l.rang), ...(await source.vers(l, acces)) })));
      return { type, resultats, plus: lignes.length > PAR_TYPE };
    } catch (e) {
      // Un type en panne n'empêche pas de trouver dans les autres
      console.error(`Recherche rapide (${type}) :`, e.message);
      incomplet = true;
      return { type, resultats: [], plus: false };
    }
  }));
  return { groupes: classerGroupes(groupes), incomplet };
}

// → { groupes: [{ type, plus, resultats: [{ id, titre, detail, etat, href }] }], mots, incomplet }
export async function rechercheRapide(session, texte) {
  const { entier, mots, types } = lireRecherche(texte);
  if (!assezLong(texte)) return { groupes: [], mots: entier, incomplet: false };
  const acces = await accesDe(session);
  const offerts = Object.keys(TYPES_RECHERCHE).filter((t) => SOURCES[t].si(acces));
  const vises = types && offerts.filter((t) => types.includes(t));
  if (vises?.length) {
    const r = await chercher(vises, acces, mots);
    if (r.groupes.length || r.incomplet) return { ...r, mots };
  }
  return { ...(await chercher(offerts, acces, entier)), mots: entier };
}
