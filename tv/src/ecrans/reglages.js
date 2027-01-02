import { esc, borner, dateLongue, fenetre, accorder } from "../outils.js";
import { stockage } from "../stockage.js";
import { TRIS } from "../classement.js";
import { IC, MARQUE } from "../icones.js";

const FORMATS = { auto: "Automatique (conseillé)", ts: "MPEG-TS", m3u8: "HLS" };
const DEMARRAGES = { guide: "Le guide, à la dernière catégorie", favoris: "Le guide, à mes favoris", chaine: "La dernière chaîne, en plein écran" };
const VISIBLES = 10;

export function ecranReglages(A, racine) {
  let i = 0, deb = 0, pret = false;
  const choix = (titre, c, valeurs, apres) => A.panneau({
    titre, choisi: Object.keys(valeurs).map(String).indexOf(String(A.reglages[c])),
    lignes: Object.keys(valeurs).map((v) => ({ nom: valeurs[v], coche: String(A.reglages[c]) === v, agir() { const x = c === "decalageGuide" ? Number(v) : v; stockage.regler(c, x); A.reglages[c] = x; if (apres) apres(); dessiner(); } })),
  });
  const DECALAGES = {};
  [0, 1, 2, 3, 4, 5, 6, -1, -2, -3, -4, -5, -6].forEach((h) => { DECALAGES["d" + h] = h; });
  function choisirDecalage() {
    A.panneau({ titre: "Décaler l’horaire", sousTitre: "Si les émissions du guide sont en avance ou en retard", lignes: Object.keys(DECALAGES).map((k) => { const h = DECALAGES[k]; return { nom: nomDecalage(h), coche: A.reglages.decalageGuide === h, agir() { stockage.regler("decalageGuide", h); A.reglages.decalageGuide = h; dessiner(); } }; }) });
  }
  const nomDecalage = (h) => (h ? (h > 0 ? "+" : "−") + Math.abs(h) + " h" : "Aucun décalage");
  function categories(choisi) {
    const m = A.perso.masquees;
    A.panneau({
      titre: "Catégories", sousTitre: "Coche celles à montrer dans le guide", choisi,
      lignes: [{ nom: m.length ? "Tout montrer" : "Tout masquer", agir() { A.perso.masquees = m.length ? [] : A.categories.map((c) => c.id); A.sauverListes(); categories(0); } }]
        .concat(A.categories.map((c, n) => ({ nom: c.nom, coche: m.indexOf(c.id) < 0, agir() { const x = m.indexOf(c.id); if (x >= 0) m.splice(x, 1); else m.push(c.id); A.sauverListes(); categories(n + 1); } }))),
      fermer: dessiner,
    });
  }
  const cachees = () => A.chaines.filter(A.estCachee);
  function chainesMasquees(choisi) {
    const l = cachees();
    if (!l.length) return A.avis("Aucune chaîne masquée. Dans le guide, tiens OK sur une chaîne pour la masquer.", "", 6000);
    A.panneau({
      titre: "Chaînes masquées", sousTitre: "OK pour remettre une chaîne dans le guide", choisi: Math.min(choisi, l.length), fermer: dessiner,
      lignes: [{ nom: "Tout remettre", agir() { A.perso.cachees = []; A.sauverListes(); dessiner(); A.avis("Toutes les chaînes sont de retour", IC.coche); } }]
        .concat(l.map((c, n) => ({ nom: c.num + " " + c.nom, detail: A.nomCategorie(c.cat), icone: IC.masquer, agir() { A.cacher(c, false); dessiner(); A.avis(c.nom + " est de retour dans le guide", IC.coche); if (cachees().length) chainesMasquees(n + 1); } }))),
    });
  }
  // Pour toutes les catégories, sauf celles ordonnées à la main et les favoris
  function classement() {
    const l = ["fournisseur", "numero", "nom"];
    A.panneau({
      titre: "Classement des chaînes", sousTitre: "Tes favoris et les catégories où tu as déplacé des chaînes gardent ton ordre.", choisi: l.indexOf(A.perso.tri),
      lignes: l.map((t) => ({ nom: TRIS[t], coche: t === A.perso.tri, agir() {
        const avant = A.perso.tris, apres = {};
        Object.keys(avant).forEach((c) => { if (c === "favoris" || avant[c] === "perso") apres[c] = avant[c]; });
        A.perso.tri = t; A.perso.tris = apres; A.sauverListes(); dessiner();
      } })),
    });
  }
  function etatCompte(c) {
    const f = c.infos || {};
    if (c.demo) return "Chaînes inventées, pour essayer l’appli";
    const e = f.expire ? (f.expire < Date.now() / 1000 ? "Expiré le " : "Jusqu’au ") + dateLongue(f.expire) : "Sans date de fin";
    return e + (f.connexions ? " · " + f.connexions + (f.connexions > 1 ? " appareils à la fois" : " appareil à la fois") : "") + (f.essai ? " · essai" : "");
  }
  function optionsCompte(c) {
    const actif = A.compte && c.id === A.compte.id;
    const l = [];
    if (!actif) l.push({ nom: "Utiliser cet abonnement", icone: IC.lecture, agir: () => ouvrir(c) });
    if (!c.demo) l.push({ nom: "Modifier", icone: IC.reglages, agir: () => A.aller("connexion", { compte: c }) });
    l.push({ nom: "Retirer de cette télé", icone: IC.coche, agir: () => A.panneau({
      titre: "Retirer « " + c.nom + " » ?", sousTitre: "Ses favoris, sa liste et ses reprises seront effacés de cette télé.",
      lignes: [{ nom: "Garder", agir() {} }, { nom: "Retirer", agir() { stockage.retirerCompte(c.id); if (!actif) return dessiner(); A.lecteur.arreter(); A.source = null; A.compte = null; A.perso = null; const reste = stockage.comptes()[0]; if (reste) ouvrir(reste); else A.aller("connexion"); } }],
    }) });
    A.panneau({ titre: c.nom, sousTitre: etatCompte(c), lignes: l });
  }
  const ouvrir = (c) => { A.avis("Ouverture de " + c.nom + "…"); A.ouvrirCompte(c).catch((e) => A.aller("connexion", { compte: c, erreur: e.message })); };

  function chercherVersion() {
    A.avis("Vérification…");
    A.maj.verifier().then((m) => { dessiner(); if (m) A.maj.proposer(); else A.avis("Tu as la dernière version", IC.coche); }, () => A.avis("kontrolshop.com ne répond pas. Réessaie plus tard."));
  }
  function lignes() {
    const v = A.categoriesVues().length;
    return [{ section: "Abonnements" }]
      .concat(stockage.comptes().map((c) => ({ nom: c.nom, valeur: etatCompte(c), coche: A.compte && c.id === A.compte.id, agir: () => optionsCompte(c) })))
      .concat([
        { nom: "Ajouter un abonnement", icone: IC.plus, agir: () => A.aller("connexion") },
        { section: "Guide" },
        { nom: "Catégories", valeur: v + " sur " + A.categories.length + " affichées", agir: () => categories(0) },
        { nom: "Chaînes masquées", valeur: String(cachees().length || "Aucune"), agir: () => chainesMasquees(1) },
        { nom: "Classement des chaînes", valeur: TRIS[A.perso.tri], agir: classement },
        { nom: "Décaler l’horaire", valeur: nomDecalage(A.reglages.decalageGuide), agir: choisirDecalage },
        { nom: "Mettre à jour les chaînes et l’horaire", agir() { A.avis("Mise à jour…"); A.guide.vider(); A.actualiser().then(() => A.avis("Chaînes à jour", IC.coche), () => A.avis("Le fournisseur ne répond pas")); } },
        { section: "Lecture" },
        { nom: "À l’ouverture", valeur: DEMARRAGES[A.reglages.demarrage], agir: () => choix("À l’ouverture", "demarrage", DEMARRAGES) },
        { nom: "Format des chaînes", valeur: FORMATS[A.reglages.format], agir: () => choix("Format des chaînes", "format", FORMATS) },
      ])
      .concat(A.maj.offerte ? [{ section: "Application" }, A.maj.prete
        ? { nom: "Installer la version " + A.maj.prete.version, valeur: "Tu as la " + A.maj.version, icone: IC.etoile, agir: A.maj.proposer }
        : { nom: "Chercher une nouvelle version", valeur: "Tu as la " + A.maj.version, agir: chercherVersion }] : []);
  }
  function dessiner() {
    if (!pret) return;
    const l = lignes();
    i = borner(i, 1, l.length - 1);
    if (l[i].section) i++;
    deb = fenetre(i, VISIBLES, l.length, deb);
    if (deb === 1) deb = 0;
    accorder(racine.querySelector(".s-lignes"), l.slice(deb, deb + VISIBLES + 1).map((x, n) => ({
      cle: deb + n, data: x.section ? "" : "l:" + (deb + n), classe: x.section ? "p-section" : "p-ligne" + (deb + n === i && !A.dansMenu ? " vise" : ""),
      html: x.section || (x.icone || "") + "<span><b>" + esc(x.nom) + "</b>" + (x.valeur ? "<small>" + esc(x.valeur) + "</small>" : "") + "</span>" + (x.coche ? IC.coche : ""),
    })));
  }
  return {
    dessiner,
    ouvrir() {
      if (A.lecteur.media) A.lecteur.arreter();
      deb = 0;
      racine.innerHTML = '<div class="s-gauche"><h1>Réglages</h1><div class="s-lignes"></div></div><div class="s-droite">' + MARQUE + "<p>Version " + (window.KT_VERSION || "de travail") + "</p><p>kontrolshop tv lit l’abonnement que tu as déjà. Il ne fournit ni chaîne, ni film, ni série.</p><p>Soutien : info@kontrolshop.com</p></div>";
      pret = true;
      dessiner();
    },
    fermer() { pret = false; },
    listesRecues: () => dessiner(),
    touche(t) {
      if (t === "haut" || t === "bas") { const l = lignes(), pas = t === "haut" ? -1 : 1; let n = i + pas; if (l[n] && l[n].section) n += pas; if (l[n]) i = n; else if (t === "haut") deb = 0; }
      else if (t === "ok") { lignes()[i].agir(); return true; }
      else return t === "chiffre" || t === "lettre" || t === "options";
      dessiner();
      return true;
    },
    clic(a) { if (a) { i = Number(a.split(":")[1]); dessiner(); lignes()[i].agir(); } },
  };
}
