// Mémos internes de l'Immobilier et de la Copropriété, sans base de données
// (utilisables dans le navigateur) : types de mémos et de liens, état d'un
// rappel, tri du fil, filtres de la page Mémos, journal d'un appel, d'un
// texto ou d'un courriel, et rappels pour la liste « À faire ». Les
// lectures et écritures : lib/memos.js. Vérifié par npm run test:memos.

// Types de mémos : icône, libellé et couleur de la tuile
export const TYPES_MEMO = [
  { code: "NOTE", label: "Note", icone: "📝", couleur: "#6b7280" },
  { code: "APPEL", label: "Appel", icone: "📞", couleur: "#2f9e6a" },
  { code: "COURRIEL", label: "Courriel", icone: "✉️", couleur: "#3b74c9" },
  { code: "TEXTO", label: "Texto", icone: "💬", couleur: "#0e9aa7" },
  { code: "VISITE", label: "Visite", icone: "🚪", couleur: "#b7791f" },
  { code: "PLAINTE", label: "Plainte", icone: "⚠️", couleur: "#d64545" },
  { code: "ENTENTE", label: "Entente", icone: "🤝", couleur: "#7c4dcc" },
  { code: "AVIS", label: "Avis à tous", icone: "📣", couleur: "#d9622b" },
];
export const typeMemo = (code) => TYPES_MEMO.find((t) => t.code === code) || TYPES_MEMO[0];

// À quoi un mémo peut se rattacher, par module. personne : quelqu'un à
// joindre (téléphone, courriel) ; lieu : immeuble ou bâtiment (filtre de la
// page Mémos) ; href : sa fiche (null : pas de fiche à part)
export const TYPES_LIEN = {
  IMMO: {
    LOCATAIRE: { label: "Locataire", icone: "🧑", personne: true, href: (id) => `/immobilier/locataires/${id}` },
    LOGEMENT: { label: "Logement", icone: "🚪", href: (id) => `/immobilier/logements/${id}` },
    IMMEUBLE: { label: "Immeuble", icone: "🏘️", lieu: true, href: (id) => `/immobilier/immeubles/${id}` },
    BAIL: { label: "Bail", icone: "📜", href: (id) => `/immobilier/baux/${id}` },
    REPARATION: { label: "Réparation", icone: "🛠️", href: (id) => `/immobilier/reparations/${id}` },
  },
  COPRO: {
    COPROPRIETAIRE: { label: "Copropriétaire", icone: "🧑", personne: true, href: (id) => `/copropriete/coproprietaires/${id}` },
    OCCUPANT: { label: "Occupant", icone: "🧑‍🤝‍🧑", personne: true, href: null },
    UNITE: { label: "Unité", icone: "🏠", href: (id) => `/copropriete/unites/${id}` },
    BATIMENT: { label: "Bâtiment", icone: "🏢", lieu: true, href: (id) => `/copropriete/batiments/${id}` },
    DEMANDE: { label: "Demande", icone: "🛠️", href: (id) => `/copropriete/demandes/${id}` },
  },
};
export const MODULES_MEMO = ["IMMO", "COPRO"];
export const accueilMemos = (module) => (module === "COPRO" ? "/copropriete/memos" : "/immobilier/memos");
export const lienValide = (module, type) => Boolean(TYPES_LIEN[module]?.[type]);
export const hrefLien = (module, l) => TYPES_LIEN[module]?.[l.type]?.href?.(l.cibleId) || null;
export const estPersonne = (module, type) => Boolean(TYPES_LIEN[module]?.[type]?.personne);

// Jour « YYYY-MM-DD » au Québec
export function jourQuebec(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date(date));
}
// Jour d'une date gardée à midi UTC (rappelLe), sans décalage
const jourUTC = (d) => new Date(d).toISOString().slice(0, 10);
const ecartJours = (a, b) => Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86400000);
// « 2026-12-03 » → date gardée en base (midi UTC), ou null
export function dateRappel(texte) {
  if (!texte) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(texte));
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12));
  return Number.isNaN(d.getTime()) ? null : d;
}

const JOUR_COURT = new Intl.DateTimeFormat("fr-CA", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

// État du rappel d'un mémo vu d'aujourd'hui (« YYYY-MM-DD ») :
// null sans rappel, sinon { code, label, jours, couleur, niveau }
//   FAIT — EN_RETARD — AUJOURDHUI — DEMAIN — A_VENIR
export function etatRappel(memo, aujourdhui = jourQuebec()) {
  if (!memo?.rappelLe) return null;
  const jour = jourUTC(memo.rappelLe);
  if (memo.faitLe) return { code: "FAIT", label: "Fait", jours: null, couleur: "var(--success)", niveau: 3 };
  const jours = ecartJours(jour, aujourdhui);
  if (jours < 0) return { code: "EN_RETARD", label: `En retard de ${-jours} jour${jours < -1 ? "s" : ""}`, jours, couleur: "var(--danger)", niveau: 0 };
  if (jours === 0) return { code: "AUJOURDHUI", label: "Aujourd'hui", jours, couleur: "var(--avertissement)", niveau: 1 };
  if (jours === 1) return { code: "DEMAIN", label: "Demain", jours, couleur: "var(--bleu)", niveau: 2 };
  return { code: "A_VENIR", label: JOUR_COURT.format(new Date(`${jour}T12:00:00Z`)), jours, couleur: "var(--bleu)", niveau: 2 };
}
// Rappel dû : aujourd'hui ou en retard, pas encore fait
export const rappelDu = (memo, aujourdhui) => ["EN_RETARD", "AUJOURDHUI"].includes(etatRappel(memo, aujourdhui)?.code);

// Fil d'une fiche : épinglés d'abord, puis les plus récents
export function trierMemos(memos) {
  return [...memos].sort((a, b) => (b.epingle ? 1 : 0) - (a.epingle ? 1 : 0) || Date.parse(b.creeLe) - Date.parse(a.creeLe));
}

// Confidentiel : gérants seulement
export const memosVisibles = (memos, gerant) => memos.filter((m) => gerant || !m.confidentiel);

const sansAccents = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Filtres de la page Mémos. memo.liens : [{ type, cibleId, libelle }] ;
// lieux : { [type:cibleId]: immeubleId | batimentId } pour trouver le lieu
// d'un mémo rattaché à un logement, une unité, un bail…
// filtres : { recherche, type, lieuId, responsableId, mesRappels, rappels, moi }
//   rappels : « A_FAIRE » (pas faits), « DUS » (aujourd'hui ou en retard)
export function filtrerMemos(memos, filtres = {}, { lieux = {}, aujourdhui = jourQuebec() } = {}) {
  const { recherche = "", type = "", lieuId = "", responsableId = "", mesRappels = false, rappels = "", moi = null } = filtres;
  const mots = sansAccents(recherche).split(/\s+/).filter(Boolean);
  return memos.filter((m) => {
    if (type && m.type !== type) return false;
    if (lieuId && !(m.liens || []).some((l) => l.cibleId === lieuId || lieux[`${l.type}:${l.cibleId}`] === lieuId)) return false;
    if (responsableId && m.responsableId !== responsableId && m.auteurId !== responsableId) return false;
    if (mesRappels && !(m.rappelLe && !m.faitLe && m.responsableId === moi)) return false;
    if (rappels === "A_FAIRE" && !(m.rappelLe && !m.faitLe)) return false;
    if (rappels === "DUS" && !rappelDu(m, aujourdhui)) return false;
    if (mots.length) {
      const texte = sansAccents([m.texte, m.sujet, m.auteurNom, m.responsableNom, typeMemo(m.type).label, ...(m.liens || []).map((l) => l.libelle)].filter(Boolean).join(" "));
      if (!mots.every((x) => texte.includes(x))) return false;
    }
    return true;
  });
}

// Rappels à mettre dans « À faire » : dus (aujourd'hui ou en retard), le
// plus en retard d'abord → [{ cle, niveau, quoi, lieu, detail, href }]
export function aFaireMemos(memos, { aujourdhui = jourQuebec(), module = "IMMO" } = {}) {
  return memos
    .map((m) => ({ m, e: etatRappel(m, aujourdhui) }))
    .filter(({ e }) => e && (e.code === "EN_RETARD" || e.code === "AUJOURDHUI"))
    .sort((a, b) => a.e.jours - b.e.jours)
    .map(({ m, e }) => ({
      cle: `memo:${m.id}`,
      niveau: e.code === "EN_RETARD" ? 0 : 1,
      quoi: `${typeMemo(m.type).icone} Rappel : ${resumeMemo(m.texte, 70)}`,
      lieu: (m.liens || []).filter((l) => estPersonne(module, l.type)).map((l) => l.libelle).filter(Boolean).join(", ") || null,
      detail: [e.label, m.responsableNom && `pour ${m.responsableNom}`].filter(Boolean).join(" · "),
      href: `${accueilMemos(module)}?memo=${m.id}`,
    }));
}

// Puces à montrer sur une carte : sans la fiche où l'on est (cible), sans
// l'immeuble ou le bâtiment déjà nommé par un logement ou une unité, ni le
// bail quand son logement est là (liens enrichis : { type, cibleId, lieuId })
export function liensAffiches(module, liens, cible = null) {
  const reste = liens.filter((l) => !(cible && l.type === cible.type && l.cibleId === cible.id));
  const precis = module === "IMMO" ? ["LOGEMENT"] : ["UNITE"];
  // La fiche où l'on est nomme aussi son immeuble ou son bâtiment
  const lieuxNommes = new Set(liens.filter((l) => precis.includes(l.type)).map((l) => l.lieuId).filter(Boolean));
  const avecLogement = liens.some((l) => l.type === "LOGEMENT");
  return reste.filter((l) => {
    if (TYPES_LIEN[module]?.[l.type]?.lieu && lieuxNommes.has(l.cibleId)) return false;
    if (l.type === "BAIL" && avecLogement) return false;
    return true;
  });
}

// Premières lignes d'un mémo, sur une ligne
export function resumeMemo(texte, max = 90) {
  const t = String(texte || "").replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

// Texte du mémo laissé par un appel, un texto ou un courriel (journal)
//   canal : APPEL | TEXTO | COURRIEL ; nom : qui est joint ; coordonnee :
//   numéro ou adresse ; texte : résumé, message ou corps ; sujet : courriel
export function texteJournal({ canal, nom, coordonnee, texte = "", sujet = "" }) {
  const qui = [nom, coordonnee].filter(Boolean).join(" · ");
  const corps = String(texte || "").trim();
  if (canal === "APPEL") return corps ? `Appel à ${qui} — ${corps}` : `Appel à ${qui}`;
  if (canal === "TEXTO") return `Texto à ${qui} :\n${corps}`;
  return `Courriel à ${qui}${sujet ? ` — « ${String(sujet).trim()} »` : ""} :\n${corps}`;
}

// Liens d'un nouveau mémo sans doublon, la personne d'abord
export function fusionnerLiens(...listes) {
  const vus = new Set();
  const out = [];
  for (const l of listes.flat()) {
    if (!l?.type || !l?.cibleId) continue;
    const cle = `${l.type}:${l.cibleId}`;
    if (vus.has(cle)) continue;
    vus.add(cle);
    out.push({ type: l.type, cibleId: l.cibleId, libelle: l.libelle || null });
  }
  return out;
}

// Date et heure d'un mémo : « 29 nov. 2026, 14 h 05 »
const DATE_HEURE = new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Toronto" });
export const dateHeureMemo = (d) => DATE_HEURE.format(new Date(d));

// Résumé du fil d'une fiche : « 4 mémos · 1 rappel aujourd'hui »
export function resumeFil(memos, aujourdhui = jourQuebec()) {
  if (!memos.length) return "Aucun mémo — notes internes, jamais vues par le locataire ou le copropriétaire.";
  const dus = memos.filter((m) => rappelDu(m, aujourdhui)).length;
  const aVenir = memos.filter((m) => m.rappelLe && !m.faitLe && !rappelDu(m, aujourdhui)).length;
  return [
    `${memos.length} mémo${memos.length > 1 ? "s" : ""}`,
    dus && `${dus} rappel${dus > 1 ? "s" : ""} à faire`,
    aVenir && `${aVenir} à venir`,
  ].filter(Boolean).join(" · ");
}

// ---------- Envoi groupé (étape 2) ----------

// Modèles de messages à tous les locataires d'un immeuble ou à tous les
// copropriétaires d'un bâtiment. {prénom} : le prénom de chacun ; [entre
// crochets] : à remplir avant l'envoi. modules : où le modèle est offert.
export const MODELES_AVIS = [
  { code: "EAU", label: "Coupure d'eau", icone: "🚰", modules: ["IMMO", "COPRO"], sujet: "Coupure d'eau le [date]",
    texte: "Bonjour {prénom},\n\nL'eau sera fermée le [date], de [heure] à [heure], pour [raison]. Prévoyez vos besoins en conséquence.\n\nMerci de votre compréhension." },
  { code: "TRAVAUX", label: "Travaux", icone: "🛠️", modules: ["IMMO", "COPRO"], sujet: "Travaux dans l'immeuble",
    texte: "Bonjour {prénom},\n\nDes travaux de [nature des travaux] auront lieu du [date] au [date]. Il pourrait y avoir du bruit et des allées et venues dans les parties communes.\n\nMerci de votre patience." },
  { code: "ACCES", label: "Entrée dans les logements", icone: "🚪", modules: ["IMMO"], sujet: "Avis d'entrée dans votre logement le [date]",
    texte: "Bonjour {prénom},\n\nNous devrons entrer dans votre logement le [date], entre [heure] et [heure], pour [raison]. Si ce moment ne vous convient pas, répondez-nous pour convenir d'un autre.\n\nMerci." },
  { code: "ASSEMBLEE", label: "Assemblée", icone: "🗳️", modules: ["COPRO"], sujet: "Assemblée des copropriétaires le [date]",
    texte: "Bonjour {prénom},\n\nL'assemblée des copropriétaires aura lieu le [date] à [heure], à [lieu]. L'avis de convocation et l'ordre du jour suivront.\n\nMerci de confirmer votre présence." },
  { code: "DENEIGEMENT", label: "Déneigement", icone: "❄️", modules: ["IMMO", "COPRO"], sujet: "Déneigement du stationnement le [date]",
    texte: "Bonjour {prénom},\n\nLe déneigement du stationnement est prévu le [date] à partir de [heure]. Merci de déplacer votre véhicule d'ici là.\n\nMerci de votre collaboration." },
  { code: "GENERAL", label: "Avis général", icone: "📣", modules: ["IMMO", "COPRO"], sujet: "", texte: "Bonjour {prénom},\n\n" },
];
export const modelesDu = (module) => MODELES_AVIS.filter((m) => m.modules.includes(module));

const prenomDe = (nom) => String(nom || "").trim().split(/\s+/)[0] || "";

// Message de chacun : {prénom} et {nom} remplacés ; sans nom (courriel en
// copie cachée du téléphone), le mot et l'espace qui le précède disparaissent
export function personnaliser(texte, nom = null) {
  const t = String(texte || "");
  if (!nom) return t.replace(/[ \t]?\{(pr[ée]nom|nom)\}/gi, "");
  return t.replace(/\{pr[ée]nom\}/gi, prenomDe(nom) || nom).replace(/\{nom\}/gi, nom);
}

// Crochets laissés dans le message : [date], [heure]… à remplir
export const crochetsRestants = (...textes) => [...new Set(textes.join(" ").match(/\[[^\]\n]{1,40}\]/g) || [])];

// Résumé d'un envoi groupé, resultats : [{ courriel, texto }] où chaque
// canal vaut ENVOYE | OUVERT | ECHEC | SANS | null (pas demandé)
export function resumeResultats(resultats = []) {
  const n = (canal, etat) => resultats.filter((r) => r[canal] === etat).length;
  const r = {
    destinataires: resultats.length,
    courriels: n("courriel", "ENVOYE"), ouverts: n("courriel", "OUVERT"), textos: n("texto", "ENVOYE"),
    echecs: n("courriel", "ECHEC") + n("texto", "ECHEC"),
    sans: resultats.filter((x) => ["courriel", "texto"].every((c) => x[c] === null || x[c] === "SANS") && (x.courriel === "SANS" || x.texto === "SANS")).length,
  };
  const pluriel = (k, mot) => `${k} ${mot}${k > 1 ? "s" : ""}`;
  r.texte = [
    pluriel(r.destinataires, "destinataire"),
    r.courriels && `${pluriel(r.courriels, "courriel")} envoyé${r.courriels > 1 ? "s" : ""}`,
    r.ouverts && `${pluriel(r.ouverts, "courriel")} en copie cachée`,
    r.textos && `${pluriel(r.textos, "texto")} envoyé${r.textos > 1 ? "s" : ""}`,
    r.echecs && pluriel(r.echecs, "échec"),
    r.sans && `${r.sans} sans coordonnées`,
  ].filter(Boolean).join(" · ");
  return r;
}

// ---------- Pastilles sur la rue illustrée ----------

const ORDRE_PASTILLE = { RETARD: 0, DU: 1, A_VENIR: 2 };

// Rappels ouverts (pas faits) par logement ou unité :
// { [cibleId]: { code: RETARD | DU | A_VENIR, nombre, texte } } — le plus pressant
export function rappelsParFiche(memos, type, aujourdhui = jourQuebec()) {
  const out = {};
  for (const m of memos) {
    const e = etatRappel(m, aujourdhui);
    if (!e || e.code === "FAIT") continue;
    const code = e.code === "EN_RETARD" ? "RETARD" : e.code === "AUJOURDHUI" ? "DU" : "A_VENIR";
    for (const l of m.liens || []) {
      if (l.type !== type) continue;
      const deja = out[l.cibleId];
      const texte = `Rappel ${e.label.toLowerCase()} : ${resumeMemo(m.texte, 60)}`;
      if (!deja) out[l.cibleId] = { code, nombre: 1, texte };
      else {
        deja.nombre += 1;
        if (ORDRE_PASTILLE[code] < ORDRE_PASTILLE[deja.code]) Object.assign(deja, { code, texte });
      }
    }
  }
  return out;
}

// Infos des fenêtres { [id]: { etat, texte } } avec la pastille du rappel
export function avecRappels(infos, rappels = {}) {
  const out = {};
  for (const [id, info] of Object.entries(infos)) {
    const r = rappels[id];
    out[id] = r ? { ...info, rappel: r.code, texte: `${info.texte} · 🔔 ${r.nombre > 1 ? `${r.nombre} rappels — ` : ""}${r.texte}` } : info;
  }
  return out;
}
export const COULEURS_PASTILLE = { RETARD: "#e5484d", DU: "#f0a020", A_VENIR: "#3b74c9" };
export const LIBELLES_PASTILLE = { RETARD: "en retard", DU: "aujourd'hui", A_VENIR: "à venir" };
