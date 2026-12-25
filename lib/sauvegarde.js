const { prisma } = require("./prisma");
const { Prisma } = require("@prisma/client");
const { encoderLignes, decoderOctets } = require("./sauvegardeOctets");

// Champs @unique (autres que id) par modèle, dérivés directement du schéma —
// utilisé pour désamorcer un conflit AVANT de tenter une création (Postgres
// abandonne toute la transaction dès la première erreur de contrainte, donc
// il faut éviter l'erreur plutôt que la rattraper après coup).
function champsUniquesParModele() {
  const map = {};
  for (const modele of Prisma.dmmf.datamodel.models) {
    const nom = modele.name.charAt(0).toLowerCase() + modele.name.slice(1);
    map[nom] = modele.fields.filter((c) => c.isUnique && c.name !== "id").map((c) => c.name);
  }
  return map;
}
const CHAMPS_UNIQUES = champsUniquesParModele();

// Tous les modèles du schéma, triés parent avant enfant (un modèle vient
// après chaque modèle vers lequel il a une clé étrangère). Dérivé du schéma
// plutôt que tenu à la main : une liste manuelle avait oublié des tables,
// ce qui faisait échouer la réinitialisation et amputait les sauvegardes.
// L'import écrit dans cet ordre ; l'effacement le parcourt à l'envers.
function modelesEnOrdreDeDependance() {
  const modeles = Prisma.dmmf.datamodel.models;
  const parents = new Map(
    modeles.map((m) => [
      m.name,
      m.fields
        .filter((c) => c.kind === "object" && c.relationFromFields?.length > 0 && c.type !== m.name)
        .map((c) => c.type),
    ])
  );
  const ordre = [];
  const etat = new Map(); // 1 = en cours, 2 = placé
  function placer(nom) {
    if (etat.get(nom) === 2) return;
    if (etat.get(nom) === 1) throw new Error(`Cycle de clés étrangères autour du modèle ${nom}`);
    etat.set(nom, 1);
    for (const parent of parents.get(nom)) placer(parent);
    etat.set(nom, 2);
    ordre.push(nom);
  }
  for (const m of modeles) placer(m.name);
  return ordre.map((nom) => nom.charAt(0).toLowerCase() + nom.slice(1));
}
const MODELES = modelesEnOrdreDeDependance();

// Clés étrangères vers la même table (ex. Bete.mereId, la mère d'une bête) :
// l'ordre parent avant enfant ne peut pas les couvrir — un veau peut être
// dans la sauvegarde avant sa mère. La restauration écrit d'abord chaque
// ligne sans ces champs, puis les remet une fois toute la table en place.
const CHAMPS_AUTO_REFERENCE = Object.fromEntries(
  Prisma.dmmf.datamodel.models
    .map((m) => [
      m.name.charAt(0).toLowerCase() + m.name.slice(1),
      m.fields.filter((c) => c.kind === "object" && c.type === m.name && c.relationFromFields?.length > 0).flatMap((c) => c.relationFromFields),
    ])
    .filter(([, champs]) => champs.length > 0)
);

// Fichiers joints aux rendez-vous et positions GPS : trop lourds pour la sauvegarde JSON
// (envoyée par courriel). Ils ne sont ni exportés ni restaurés, mais la
// réinitialisation les efface avec le reste.
// Essais de connexion ratés : éphémères, sans intérêt à restaurer.
const HORS_SAUVEGARDE = ["fichierRendezVous", "positionGps", "tentativeConnexion"];
const MODELES_SAUVEGARDES = MODELES.filter((m) => !HORS_SAUVEGARDE.includes(m));

// Photos des tâches, du véhicule à l'arrivée et des pièces d'inventaire,
// photos et PDF des factures de fournisseurs : gardés dans la base, de loin la
// partie la plus lourde, et qui ne fait que grossir. La sauvegarde automatique
// par courriel les laisse de côté pour rester petite ; le téléchargement manuel
// les garde. Aucune table ne pointe vers elles, et une restauration ne touche
// jamais une table absente du fichier : restaurer une sauvegarde sans photos
// garde les photos en place.
const MODELES_PHOTOS = ["photo", "photoArrivee", "photoPiece", "fichierDepense"];

// Champs Bytes de chaque modèle : écrits en base64 dans la sauvegarde
// (lib/sauvegardeOctets.js) plutôt qu'en liste de chiffres
const CHAMPS_OCTETS = Object.fromEntries(
  Prisma.dmmf.datamodel.models
    .map((m) => [m.name.charAt(0).toLowerCase() + m.name.slice(1), m.fields.filter((c) => c.kind === "scalar" && c.type === "Bytes").map((c) => c.name)])
    .filter(([, champs]) => champs.length > 0)
);

// Champs masqués par défaut (lib/prisma.js) que la sauvegarde doit garder
const CHAMPS_MASQUES_A_GARDER = {
  user: { motDePasse: false, pin: false, nas: false },
  soumission: { signatureClient: false },
};

async function exporterDonnees({ sansPhotos = false } = {}) {
  // octets : « base64 » — les champs Bytes y sont en base64 (la restauration
  // lit aussi les anciennes sauvegardes, en liste de chiffres)
  const donnees = { version: 1, genereLe: new Date().toISOString(), octets: "base64" };
  if (sansPhotos) donnees.sansPhotos = true;
  for (const modele of MODELES_SAUVEGARDES) {
    if (sansPhotos && MODELES_PHOTOS.includes(modele)) continue;
    // La sauvegarde doit garder le mot de passe haché et le NIP, sinon une
    // restauration recréerait des comptes impossibles à connecter
    // (pareil pour la signature du client d'une soumission, masquée par défaut)
    const lignes = await prisma[modele].findMany(CHAMPS_MASQUES_A_GARDER[modele] ? { omit: CHAMPS_MASQUES_A_GARDER[modele] } : undefined);
    donnees[modele] = encoderLignes(lignes, CHAMPS_OCTETS[modele]);
  }
  return donnees;
}

// Les dates arrivent en texte depuis le JSON — Prisma a besoin de vrais
// objets Date pour les champs qui en sont. Même chose pour les champs Bytes
// (ex. copie d'un relevé bancaire importé) : { type: "Buffer", base64 } ou,
// dans une ancienne sauvegarde, { type: "Buffer", data: [...] } — sans les
// reconvertir, la restauration échouait dès qu'un relevé avait été importé.
function normaliserDates(ligne) {
  const copie = { ...ligne };
  for (const cle of Object.keys(copie)) {
    const valeur = copie[cle];
    if (typeof valeur === "string" && /^\d{4}-\d{2}-\d{2}T/.test(valeur)) {
      copie[cle] = new Date(valeur);
    } else {
      const octets = decoderOctets(valeur);
      if (octets) copie[cle] = octets;
    }
  }
  return copie;
}

// Certaines tables (plan comptable, catégories…) sont re-semées
// automatiquement par le logiciel dès qu'une page les utilise (ex.
// assurerPlanComptable) — si ça arrive entre un effacement et une
// restauration, la table n'est plus vraiment vide : elle contient déjà des
// lignes standards, mais avec de NOUVEAUX identifiants générés à ce
// moment-là. Réécrire par-dessus par id (upsert) essaierait alors de CRÉER
// une ligne dont un autre champ unique (ex. le numéro de compte "1000") est
// déjà pris par cette ligne fantôme. Postgres abandonne toute la
// transaction dès la première erreur de contrainte (impossible de
// "rattraper" après coup et continuer) — donc on désamorce le conflit
// AVANT de créer, en retirant toute ligne fantôme qui bloquerait.
async function upsertAvecResolutionConflit(tx, modele, donneesLigne) {
  const existeDeja = await tx[modele].findUnique({ where: { id: donneesLigne.id } });
  if (!existeDeja) {
    for (const champ of CHAMPS_UNIQUES[modele] || []) {
      const valeur = donneesLigne[champ];
      if (valeur === undefined || valeur === null) continue;
      await tx[modele].deleteMany({ where: { [champ]: valeur, NOT: { id: donneesLigne.id } } });
    }
  }
  await tx[modele].upsert({ where: { id: donneesLigne.id }, update: donneesLigne, create: donneesLigne });
}

// Réimporte une sauvegarde — irréversible pour les modèles qu'elle contient.
// Un modèle ABSENT du fichier (ex. une sauvegarde faite avant qu'un nouveau
// modèle existe dans le logiciel) n'est jamais touché, pour ne jamais
// effacer des données réelles qu'une vieille sauvegarde n'a simplement pas
// capturées.
//
// Fonctionne en deux passes plutôt que "tout vider puis tout recréer" :
// 1) Chaque ligne de la sauvegarde est réécrite par-dessus l'existant
//    (upsert par id), parent avant enfant — jamais de suppression d'une
//    ligne qui va être recréée juste après, donc jamais de violation de
//    contrainte même si une donnée hors sauvegarde (ex. une paie) pointe
//    encore vers elle (ex. un employé) au moment de la restauration.
// 2) Les lignes qui existaient avant la restauration mais qui ne sont plus
//    dans la sauvegarde sont retirées, enfant avant parent.
async function importerDonnees(donnees) {
  if (!donnees || typeof donnees !== "object") throw new Error("Fichier de sauvegarde invalide.");

  const modelesPresents = MODELES_SAUVEGARDES.filter((m) => Array.isArray(donnees[m]));

  await prisma.$transaction(
    async (tx) => {
      for (const modele of modelesPresents) {
        const autoReference = CHAMPS_AUTO_REFERENCE[modele] || [];
        for (const ligne of donnees[modele]) {
          const donneesLigne = normaliserDates(ligne);
          for (const champ of autoReference) if (champ in donneesLigne) donneesLigne[champ] = null;
          await upsertAvecResolutionConflit(tx, modele, donneesLigne);
        }
        for (const ligne of donnees[modele]) {
          const liens = Object.fromEntries(autoReference.filter((c) => ligne[c] != null).map((c) => [c, ligne[c]]));
          if (Object.keys(liens).length > 0) await tx[modele].update({ where: { id: ligne.id }, data: liens });
        }
      }
      for (const modele of [...modelesPresents].reverse()) {
        const idsSauvegarde = donnees[modele].map((l) => l.id);
        await tx[modele].deleteMany({ where: { id: { notIn: idsSauvegarde } } });
      }
    },
    { timeout: 60000 } // gros volume possible — jusqu'à 60 secondes
  );
}

// Efface des données pour repartir à 0 — jamais utilisé dans le cadre d'une
// restauration (voir importerDonnees), plutôt pour réinitialiser une
// installation (ex. avant de revendre le template à un nouveau client).
// `inclureConfiguration: false` garde "user" (comptes employés) et
// "parametre" (nom d'entreprise, taux, taxes, horaire…) intacts — tout le
// reste (bons, factures, clients, paie, journal, fournisseurs…) est vidé.
async function effacerToutesLesDonnees({ inclureConfiguration }) {
  const modelesACibler = inclureConfiguration ? MODELES : MODELES.filter((m) => m !== "user" && m !== "parametre");

  await prisma.$transaction(
    async (tx) => {
      for (const modele of [...modelesACibler].reverse()) {
        await tx[modele].deleteMany();
      }
    },
    { timeout: 60000 }
  );
}

module.exports = { exporterDonnees, importerDonnees, effacerToutesLesDonnees, MODELES, MODELES_PHOTOS };
