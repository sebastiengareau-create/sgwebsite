// Rapport de temps pour la paie, en PDF (/api/feuilles-temps/pdf) : la
// période, son état (approuvée et verrouillée, ou pas encore), les règles de
// calcul, puis un sommaire — une ligne par employé avec ses heures à payer
// (jours fériés compris, comme à l'écran), dont les régulières,
// supplémentaires et de jours fériés, sa prime, et le total de l'équipe —, puis le détail de chaque employé : ses jours travaillés
// (quarts, présence, dîner, pauses, heures payées), ses semaines et son
// total (rapport détaillé ; `detail: false` : le sommaire seul). Lignes de
// signature au bas. Rapport interne : pas de logo. `employe` : la feuille d'une
// seule personne, sans le sommaire, qu'elle signe aussi.
// Retourne un Buffer.
const PDFDocument = require("pdfkit");
const { argentPdf } = require("./format");

const NOIR = "#17150f";
const GRIS = "#666666";
const GRIS_CLAIR = "#999999";
const FOND = "#f2f0ea";
const ROUGE = "#b3261e";
const MARGE = 50;
const LARGEUR_UTILE = 612 - MARGE * 2; // LETTER
const BAS_PAGE = 715;

const LIBELLES_ROLES = { MECANICIEN: "Mécanicien", SECRETAIRE: "Secrétaire", GERANT: "Gérant", NIVEAU4: "Niveau 4" };
const JOURS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

const h2 = (n) => Number(n || 0).toFixed(2).replace(".", ",");
const heures = (n) => `${h2(n)} h`;
const aPayer = (f) => (f.total?.payees || 0) + (f.heuresFeries || 0);
const dateLongue = (s) => { const [a, m, j] = s.split("-").map(Number); return `${j} ${MOIS[m - 1]} ${a}`; };
const jourCourt = (s) => { const d = new Date(`${s}T12:00:00Z`); return `${JOURS[d.getUTCDay()]} ${d.getUTCDate()} ${MOIS[d.getUTCMonth()]}`; };
const heureQc = (d) => new Date(d).toLocaleTimeString("fr-CA", { timeZone: "America/Toronto", hour: "2-digit", minute: "2-digit", hour12: false }).replace(" h ", ":");
const horodatage = (d) => new Date(d).toLocaleString("fr-CA", { timeZone: "America/Toronto", dateStyle: "long", timeStyle: "short" });

function colonnesX(colonnes) {
  let x = MARGE;
  return colonnes.map((c) => { const r = { ...c, x }; x += c.largeur; return r; });
}

const SOMMAIRE = colonnesX([
  { cle: "nom", label: "Employé", largeur: 168, align: "left" },
  { cle: "payees", label: "À payer", largeur: 52, align: "right" },
  { cle: "regulieres", label: "Régulières", largeur: 60, align: "right" },
  { cle: "supp", label: "Suppl.", largeur: 48, align: "right" },
  { cle: "feries", label: "Fériés", largeur: 48, align: "right" },
  { cle: "prime", label: "Prime", largeur: 58, align: "right" },
  { cle: "note", label: "Remarques", largeur: 78, align: "right" },
]);
const DETAIL = colonnesX([
  { cle: "jour", label: "Jour", largeur: 82, align: "left" },
  { cle: "quarts", label: "Quarts (payés)", largeur: 190, align: "left" },
  { cle: "presence", label: "Présence", largeur: 60, align: "right" },
  { cle: "diner", label: "Dîner", largeur: 60, align: "right" },
  { cle: "pauses", label: "Pauses", largeur: 55, align: "right" },
  { cle: "payees", label: "Payées", largeur: 65, align: "right" },
]);

function enTete(doc, colonnes) {
  const y = doc.y;
  doc.fontSize(8).font("Helvetica-Bold").fillColor(GRIS_CLAIR);
  colonnes.forEach((c) => doc.text(c.label.toUpperCase(), c.x, y, { width: c.largeur - 4, align: c.align, lineBreak: false }));
  doc.y = y + 12;
  doc.strokeColor(NOIR).lineWidth(0.75).moveTo(MARGE, doc.y).lineTo(MARGE + LARGEUR_UTILE, doc.y).stroke();
  doc.y += 5;
}

function ligne(doc, colonnes, valeurs, { gras = false, couleur = NOIR, taille = 9, fond = null } = {}) {
  const y = doc.y;
  if (fond) doc.rect(MARGE, y - 3, LARGEUR_UTILE, taille + 7).fill(fond);
  doc.fontSize(taille).font(gras ? "Helvetica-Bold" : "Helvetica").fillColor(couleur);
  colonnes.forEach((c) => {
    if (valeurs[c.cle] == null || valeurs[c.cle] === "") return;
    doc.text(String(valeurs[c.cle]), c.x, y, { width: c.largeur - 4, height: taille + 2, align: c.align, lineBreak: false, ellipsis: true });
  });
  doc.y = y + taille + 6;
}

/**
 * donnees : résultat de chargerFeuillesTemps(debut, fin) —
 * { periode (PeriodeTemps enregistrée ou null), reglages, feuilles } ;
 * options : { debut, fin, nomEntreprise, maintenant, detail, employe (id : sa
 * feuille seule) }
 */
function genererPdfFeuillesTemps({ periode, reglages = {}, feuilles: toutes = [] }, { debut, fin, nomEntreprise = "", maintenant = new Date(), detail = true, employe = null } = {}) {
  const feuilles = employe ? toutes.filter((f) => f.employe.id === employe) : toutes, seul = employe ? feuilles[0]?.employe.nom || "" : null;
  const titre = seul === null ? "Rapport de temps" : `Feuille de temps de ${seul}`;
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "LETTER", margin: MARGE, bufferPages: true, info: { Title: `${titre} — ${debut} au ${fin}` } });
    const morceaux = [];
    doc.on("data", (c) => morceaux.push(c));
    doc.on("end", () => resolve(Buffer.concat(morceaux)));
    doc.on("error", reject);

    // Nouvelle page au besoin, avec l'en-tête du tableau en cours
    let tableau = null;
    const place = (hauteur) => {
      if (doc.y + hauteur <= BAS_PAGE) return;
      doc.addPage();
      if (tableau) { if (tableau.titre) { doc.fontSize(9).font("Helvetica-Oblique").fillColor(GRIS).text(tableau.titre, MARGE, doc.y); doc.y += 4; } enTete(doc, tableau.colonnes); }
    };

    const verrouillee = periode?.statut === "VERROUILLEE";
    const equipe = feuilles.reduce((t, f) => ({
      payees: t.payees + aPayer(f),
      regulieres: t.regulieres + (f.heuresRegulieres || 0),
      supp: t.supp + (f.heuresSupplementaires || 0),
      feries: t.feries + (f.heuresFeries || 0),
      prime: t.prime + (f.prime || 0),
      anomalies: t.anomalies + (f.nbAnomalies || 0),
    }), { payees: 0, regulieres: 0, supp: 0, feries: 0, prime: 0, anomalies: 0 });

    // En-tête du rapport
    doc.fillColor(NOIR).fontSize(18).font("Helvetica-Bold").text(nomEntreprise || "Rapport de temps", MARGE, MARGE);
    doc.fontSize(13).text(seul === null ? `Rapport de temps pour la paie${detail ? "" : " — sommaire"}` : titre, MARGE, doc.y + 4);
    doc.fontSize(10.5).font("Helvetica").text(`Période du ${dateLongue(debut)} au ${dateLongue(fin)}`, MARGE, doc.y + 3);
    doc.fontSize(9).fillColor(verrouillee ? "#2e7d32" : ROUGE).font("Helvetica-Bold")
      .text(verrouillee
        ? `Approuvée et verrouillée${periode.approuvePar ? ` par ${periode.approuvePar}` : ""}${periode.approuveLe ? ` le ${horodatage(periode.approuveLe)}` : ""}`
        : "Période pas encore approuvée — les heures peuvent encore changer", MARGE, doc.y + 3);
    const regles = [
      reglages.arrondiMinutes ? `arrondi aux ${reglages.arrondiMinutes} minutes` : "à la minute près",
      reglages.dinerPaye ? "dîner payé" : reglages.dureeDinerMinutes ? `dîner non payé, ${reglages.dureeDinerMinutes} min déduites par jour de plus de 5 h` : "dîner non payé (seulement le dîner pointé)",
      reglages.calerOuverture ? "arrivée avant l'ouverture comptée dès l'ouverture" : null,
      "heures supplémentaires au-delà de 40 h dans la semaine (dimanche au samedi)",
    ].filter(Boolean).join(" · ");
    doc.fontSize(8.5).font("Helvetica").fillColor(GRIS).text(`Règles de calcul : ${regles}.`, MARGE, doc.y + 3, { width: LARGEUR_UTILE });
    doc.moveDown(1.2);

    // Sommaire de l'équipe
    if (seul === null) {
      doc.fontSize(12).font("Helvetica-Bold").fillColor(NOIR).text("Sommaire de l'équipe", MARGE, doc.y);
      doc.y += 6;
      tableau = { colonnes: SOMMAIRE, titre: "Sommaire de l'équipe (suite)" };
      enTete(doc, SOMMAIRE);
    }
    if (!feuilles.length) {
      doc.font("Helvetica-Oblique").fontSize(10).fillColor(GRIS_CLAIR).text("Aucun quart pointé dans cette période.", MARGE, doc.y);
    }
    for (const f of seul === null ? feuilles : []) {
      place(16);
      const e = f.employe;
      ligne(doc, SOMMAIRE, {
        nom: `${e.nom}${e.numeroEmploye ? ` (n° ${e.numeroEmploye})` : ""}`,
        payees: h2(aPayer(f)),
        regulieres: h2(f.heuresRegulieres),
        supp: f.heuresSupplementaires ? h2(f.heuresSupplementaires) : "—",
        feries: f.heuresFeries ? h2(f.heuresFeries) : "—",
        prime: f.prime ? argentPdf(f.prime) : "—",
        note: f.nbAnomalies ? `${f.nbAnomalies} anomalie${f.nbAnomalies > 1 ? "s" : ""}` : e.typeRemuneration === "SALAIRE" ? "salarié" : "",
      }, { couleur: NOIR });
    }
    if (feuilles.length && seul === null) {
      place(22);
      doc.strokeColor(NOIR).lineWidth(0.75).moveTo(MARGE, doc.y - 2).lineTo(MARGE + LARGEUR_UTILE, doc.y - 2).stroke();
      doc.y += 4;
      ligne(doc, SOMMAIRE, {
        nom: `Total de l'équipe (${feuilles.length} employé${feuilles.length > 1 ? "s" : ""})`,
        payees: h2(equipe.payees), regulieres: h2(equipe.regulieres), supp: h2(equipe.supp), feries: h2(equipe.feries),
        prime: equipe.prime ? argentPdf(equipe.prime) : "—",
        note: equipe.anomalies ? `${equipe.anomalies} anomalie${equipe.anomalies > 1 ? "s" : ""}` : "",
      }, { gras: true, fond: FOND, taille: 9.5 });
      doc.fontSize(7.5).font("Helvetica").fillColor(GRIS_CLAIR)
        .text("À payer : heures de travail payées de la période et indemnités de jours fériés. Régulières et supplémentaires : selon la semaine du dimanche au samedi, une semaine à cheval sur la période suivante se réglant dans celle où elle se termine. Fériés : indemnité en heures.", MARGE, doc.y + 2, { width: LARGEUR_UTILE });
    }
    tableau = null;

    // Détail par employé (rapport détaillé seulement)
    for (const f of detail || seul !== null ? feuilles : []) {
      const e = f.employe;
      const travailles = f.jours.filter((j) => j.quarts.length || j.payees || j.anomalies.length);
      doc.moveDown(1.2);
      place(90);
      doc.fontSize(11.5).font("Helvetica-Bold").fillColor(NOIR)
        .text(`${e.nom}${e.numeroEmploye ? ` — n° ${e.numeroEmploye}` : ""}`, MARGE, doc.y, { continued: false });
      const sousTitre = [
        LIBELLES_ROLES[e.role] || e.role,
        e.typeRemuneration === "SALAIRE" ? "salarié" : f.taux ? `${argentPdf(f.taux)} / h` : null,
        `${travailles.filter((j) => j.payees > 0).length} jour(s) travaillé(s)`,
      ].filter(Boolean).join(" · ");
      doc.fontSize(8.5).font("Helvetica").fillColor(GRIS).text(sousTitre, MARGE, doc.y + 1);
      doc.y += 5;
      tableau = { colonnes: DETAIL, titre: `${e.nom} (suite)` };
      enTete(doc, DETAIL);
      if (!travailles.length) {
        doc.font("Helvetica-Oblique").fontSize(9).fillColor(GRIS_CLAIR).text("Aucun quart pointé.", MARGE, doc.y);
        doc.y += 4;
      }
      for (const j of travailles) {
        place(16);
        const quarts = j.selonTaches ? `poinçons : ${(j.tranchesTaches || []).map((t) => `${heureQc(t.debut)}–${heureQc(t.fin)}`).join(", ")}` : j.quarts.map((q) => (q.debutPaye && q.finPaye
          ? `${heureQc(q.debutPaye)}–${heureQc(q.finPaye)}${q.payeAjuste ? " (ajusté)" : ""}`
          : `${heureQc(q.debut)}–${j.enCours ? "en cours" : "?"}`)).join(", ") || "—";
        const diner = j.diner ? h2(j.diner) : j.dinerDeduit ? `${h2(j.dinerDeduit)} déd.` : "—";
        ligne(doc, DETAIL, {
          jour: jourCourt(j.dateStr),
          quarts,
          presence: h2(j.presence),
          diner,
          pauses: j.pauses ? h2(j.pauses) : "—",
          payees: h2(j.payees),
        });
        for (const a of j.anomalies) {
          place(12);
          // Vérifiée par quelqu'un (« C'est correct ») : dite sans l'alerte
          const texte = a.verifie ? `${a.texte.replace(/\s*À vérifier\.$/, "")} Vérifié par ${a.verifie.par}.` : `! ${a.texte}`;
          doc.fontSize(7.5).font("Helvetica-Oblique").fillColor(a.bloquante ? ROUGE : GRIS)
            .text(texte, DETAIL[1].x, doc.y - 3, { width: LARGEUR_UTILE - DETAIL[0].largeur, lineBreak: false, ellipsis: true });
          doc.y += 7;
        }
      }
      // Semaines et total individuel
      place(18 + f.semaines.length * 12);
      doc.strokeColor(GRIS_CLAIR).lineWidth(0.5).moveTo(MARGE, doc.y - 2).lineTo(MARGE + LARGEUR_UTILE, doc.y - 2).stroke();
      doc.y += 3;
      for (const s of f.semaines) {
        doc.fontSize(8.5).font("Helvetica").fillColor(GRIS)
          .text(`Semaine du ${jourCourt(s.dimanche)} au ${jourCourt(s.samedi)} : ${heures(s.heures)}${s.supplementaires ? ` (dont ${heures(s.supplementaires)} au-delà de 40 h${s.complete ? "" : ", réglées à la période suivante"})` : ""}`, MARGE, doc.y, { width: LARGEUR_UTILE, align: "right" });
      }
      doc.y += 3;
      const morceauxTotal = [
        `Régulières ${heures(f.heuresRegulieres)}`,
        f.heuresSupplementaires ? `suppl. ${heures(f.heuresSupplementaires)}` : null,
        f.heuresFeries ? `fériés ${heures(f.heuresFeries)}${f.feries?.length ? ` (${f.feries.map((x) => x.nom).join(", ")})` : ""}` : null,
        f.prime ? `prime ${argentPdf(f.prime)}` : null,
      ].filter(Boolean).join(" · ");
      ligne(doc, colonnesX([{ cle: "a", largeur: 330, align: "left" }, { cle: "b", largeur: LARGEUR_UTILE - 330, align: "right" }]),
        { a: morceauxTotal, b: `Total à payer : ${heures(aPayer(f))}` }, { gras: true, fond: FOND, taille: 9.5 });
      tableau = null;
    }

    // Signatures
    if (feuilles.length) {
      doc.moveDown(2);
      const signature = (qui, date) => {
        place(60);
        const y = doc.y + 20;
        doc.strokeColor(NOIR).lineWidth(0.5);
        doc.moveTo(MARGE, y).lineTo(MARGE + 230, y).stroke();
        doc.moveTo(MARGE + 282, y).lineTo(MARGE + LARGEUR_UTILE, y).stroke();
        doc.fontSize(8.5).font("Helvetica").fillColor(GRIS);
        doc.text(qui, MARGE, y + 4, { width: 230 });
        doc.text(date, MARGE + 282, y + 4, { width: LARGEUR_UTILE - 282 });
        doc.y = y + 20;
      };
      if (seul !== null) { signature(`Signature de ${seul}`, "Date"); doc.y += 8; }
      signature(verrouillee && periode.approuvePar ? `Approuvé par : ${periode.approuvePar}` : "Approuvé par", verrouillee && periode.approuveLe ? `Date : ${horodatage(periode.approuveLe)}` : "Date");
    }

    // Pied de page : numéros de page
    const pages = doc.bufferedPageRange();
    for (let i = 0; i < pages.count; i++) {
      doc.switchToPage(pages.start + i);
      const bas = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;
      doc.fontSize(7.5).font("Helvetica").fillColor(GRIS_CLAIR)
        .text(`${nomEntreprise ? `${nomEntreprise} — ` : ""}${titre} du ${dateLongue(debut)} au ${dateLongue(fin)} — imprimé le ${horodatage(maintenant)} — page ${i + 1} / ${pages.count}`, MARGE, 760, { width: LARGEUR_UTILE, align: "right", lineBreak: false });
      doc.page.margins.bottom = bas;
    }
    doc.end();
  });
}

module.exports = { genererPdfFeuillesTemps };
